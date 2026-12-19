"use client";

import { useCallback, useRef, useState } from "react";

/**
 * Shared chat state machine for BOTH assistant surfaces (floating widget +
 * full page — authorization §13: "both interfaces using the same backend").
 *
 * Consumes the SSE endpoint via fetch + ReadableStream reader (POST bodies +
 * AbortController cancellation). Handles: meta/status/delta/result/error/done
 * events, optimistic user bubbles, typing indicator, citation chips, feedback
 * submission and safe error surfacing.
 */

export type Citation = { marker: number; title: string; sourceType: string; url: string };
export type ActionLink = { label: string; href: string };

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  streaming?: boolean;
  failed?: boolean;
  kind?: "answer" | "insufficient-evidence";
  citations?: Citation[];
  actionLinks?: ActionLink[];
  followUps?: string[];
  feedback?: "up" | "down" | "submitted";
};

const WELCOME_FALLBACK =
  "Hi! I'm Shraddha's AI assistant. Ask me about his experience, projects and skills.";

type SseState = {
  conversationId: string | null;
};

function parseSseBuffer(buffer: string): { events: { event: string; data: unknown }[]; rest: string } {
  const events: { event: string; data: unknown }[] = [];
  const parts = buffer.split("\n\n");
  const rest = parts.pop() ?? "";
  for (const part of parts) {
    let event = "message";
    let data = "";
    for (const line of part.split("\n")) {
      if (line.startsWith("event: ")) event = line.slice(7).trim();
      else if (line.startsWith("data: ")) data += line.slice(6);
    }
    if (data) {
      try {
        events.push({ event, data: JSON.parse(data) });
      } catch {
        /* malformed frame skipped */
      }
    }
  }
  return { events, rest };
}

export function useChat(options: { welcomeMessage?: string | null }) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: "welcome", role: "assistant", content: options.welcomeMessage || WELCOME_FALLBACK },
  ]);
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const sseStateRef = useRef<SseState>({ conversationId: null });

  const stop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
    setStage(null);
    setMessages((current) =>
      current.map((m) => (m.streaming ? { ...m, streaming: false, failed: m.content.length === 0 } : m))
    );
  }, []);

  const send = useCallback(
    async (question: string) => {
      const trimmed = question.trim().slice(0, 2000);
      if (!trimmed || loading) return;
      setError(null);
      setLoading(true);
      setStage("retrieving");

      const assistantId = `assistant-${Date.now()}`;
      setMessages((current) => [
        ...current,
        { id: `user-${Date.now()}`, role: "user", content: trimmed },
        { id: assistantId, role: "assistant", content: "", streaming: true },
      ]);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const response = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question: trimmed, conversationId }),
          signal: controller.signal,
        });

        if (!response.ok) {
          const payload = (await response.json().catch(() => ({}))) as { error?: string };
          const message =
            payload.error ??
            (response.status === 429
              ? "Too many messages — please wait a few minutes."
              : "The assistant is unavailable right now.");
          setMessages((current) =>
            current.map((m) =>
              m.id === assistantId ? { ...m, content: message, streaming: false, failed: true } : m
            )
          );
          setError(message);
          return;
        }

        const reader = response.body?.getReader();
        if (!reader) throw new Error("no stream body");
        const decoder = new TextDecoder();
        let buffer = "";

        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const { events, rest } = parseSseBuffer(buffer);
          buffer = rest;
          for (const { event, data } of events) {
            const payload = data as {
              conversationId?: string;
              stage?: string;
              text?: string;
              kind?: "answer" | "insufficient-evidence";
              assistantMessageId?: string;
              citations?: Citation[];
              actionLinks?: ActionLink[];
              followUps?: string[];
              message?: string;
            };
            if (event === "meta" && payload.conversationId) {
              sseStateRef.current.conversationId = payload.conversationId;
              setConversationId(payload.conversationId);
            } else if (event === "status" && payload.stage) {
              setStage(payload.stage);
            } else if (event === "delta" && payload.text) {
              setMessages((current) =>
                current.map((m) => (m.id === assistantId ? { ...m, content: m.content + payload.text } : m))
              );
            } else if (event === "replace" && payload.text) {
              // Deterministic safety replacement (server-side leak post-check) —
              // the streamed content is swapped wholesale.
              setMessages((current) =>
                current.map((m) => (m.id === assistantId ? { ...m, content: payload.text!, failed: false } : m))
              );
            } else if (event === "result") {
              setMessages((current) =>
                current.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        id: payload.assistantMessageId ?? m.id,
                        streaming: false,
                        kind: payload.kind,
                        citations: payload.citations ?? [],
                        actionLinks: payload.actionLinks ?? [],
                        followUps: payload.followUps ?? [],
                      }
                    : m
                )
              );
              setStage(null);
            } else if (event === "error") {
              const message = payload.message ?? "The assistant hit an unexpected problem.";
              setMessages((current) =>
                current.map((m) =>
                  m.id === assistantId
                    ? { ...m, content: m.content || message, streaming: false, failed: !m.content }
                    : m
                )
              );
              setError(message);
            }
          }
        }
        // Finalize any message still marked streaming (defensive).
        setMessages((current) =>
          current.map((m) => (m.streaming ? { ...m, streaming: false } : m))
        );
      } catch (err) {
        if ((err as Error).name === "AbortError") return; // user-initiated stop
        const message = "Connection to the assistant was interrupted. Please try again.";
        setMessages((current) =>
          current.map((m) =>
            m.id === assistantId ? { ...m, content: m.content || message, streaming: false, failed: !m.content } : m
          )
        );
        setError(message);
      } finally {
        setLoading(false);
        setStage(null);
        abortRef.current = null;
      }
    },
    [conversationId, loading]
  );

  const loadHistory = useCallback(async () => {
    try {
      const response = await fetch("/api/ai/history");
      if (!response.ok) return;
      const payload = (await response.json()) as {
        conversationId: string | null;
        messages: { id: string; role: string; content: string }[];
      };
      if (payload.conversationId && payload.messages.length > 0) {
        setConversationId(payload.conversationId);
        setMessages([
          { id: "welcome", role: "assistant", content: options.welcomeMessage || WELCOME_FALLBACK },
          ...payload.messages.map((m) => ({
            id: m.id,
            role: m.role === "user" ? ("user" as const) : ("assistant" as const),
            content: m.content,
          })),
        ]);
      }
    } catch {
      /* history is a convenience — failures keep the fresh-chat state */
    }
  }, [options.welcomeMessage]);

  const clearConversation = useCallback(() => {
    stop();
    setConversationId(null);
    sseStateRef.current.conversationId = null;
    setError(null);
    setMessages([{ id: "welcome", role: "assistant", content: options.welcomeMessage || WELCOME_FALLBACK }]);
  }, [options.welcomeMessage, stop]);

  const sendFeedback = useCallback(async (messageId: string, rating: "up" | "down") => {
    setMessages((current) =>
      current.map((m) => (m.id === messageId ? { ...m, feedback: rating } : m))
    );
    try {
      const response = await fetch("/api/ai/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId, rating }),
      });
      if (response.ok) {
        setMessages((current) =>
          current.map((m) => (m.id === messageId ? { ...m, feedback: "submitted" } : m))
        );
      } else {
        setMessages((current) =>
          current.map((m) => (m.id === messageId ? { ...m, feedback: undefined } : m))
        );
      }
    } catch {
      setMessages((current) =>
        current.map((m) => (m.id === messageId ? { ...m, feedback: undefined } : m))
      );
    }
  }, []);

  return { messages, loading, stage, error, conversationId, send, stop, loadHistory, clearConversation, sendFeedback };
}
