"use client";

import { Bot, Clock3, MessageSquarePlus, Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChatComposer, MessageList, sourceTypeLabel } from "@/components/public/chat/ChatParts";
import { useChat } from "@/hooks/use-chat";
import { cn } from "@/lib/utils";

/**
 * Full-page assistant (v2 §7.11/§8.2, authorization §13B) — premium chat
 * layout sharing the SAME backend and the SAME presentation parts as the
 * floating widget. Adds conversation history restore, clear conversation,
 * a citation panel and per-answer follow-up questions.
 */

export function AssistantShell({
  initialQuestion,
  suggestedQuestions,
  assistantEnabled,
  welcomeMessage,
}: {
  initialQuestion?: string;
  suggestedQuestions?: string[];
  assistantEnabled: boolean;
  welcomeMessage: string | null;
}) {
  const chat = useChat({ welcomeMessage });
  const [input, setInput] = useState(initialQuestion ?? "");
  const logRef = useRef<HTMLDivElement>(null);
  const autoSentRef = useRef(false);

  // Restore the visitor's latest conversation once on mount, then honor a
  // deep-linked ?q=… question (single effect, no cascading setState).
  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      await chat.loadHistory();
      if (cancelled || autoSentRef.current) return;
      const question = initialQuestion?.trim();
      if (question) {
        autoSentRef.current = true;
        void chat.send(question);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
     
  }, []);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" });
  }, [chat.messages, chat.stage]);

  const questions = suggestedQuestions && suggestedQuestions.length > 0 ? suggestedQuestions : [];

  const lastAssistantCitations = [...chat.messages].reverse().find((m) => m.role === "assistant" && m.citations && m.citations.length > 0);
  const latestResult = lastAssistantCitations;

  const submit = () => {
    const question = input;
    setInput("");
    void chat.send(question);
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
      {/* Chat column */}
      <div className="flex h-[min(640px,calc(100dvh-10rem))] min-h-[420px] flex-col overflow-hidden rounded-none border border-border bg-card">
        <div className="flex flex-col gap-3 border-b border-border bg-bg-subtle px-4 py-3.5 sm:flex-row sm:items-center sm:px-5 sm:py-4">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-none border border-border-strong bg-background text-foreground">
              <Sparkles className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="font-heading text-sm font-semibold uppercase tracking-[0.06em] text-foreground">
                  Ask Shraddhanand
                </p>
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-2 shrink-0 rounded-full",
                    assistantEnabled ? "bg-success" : "bg-ink-faint"
                  )}
                />
              </div>
              <p className="flex items-center gap-1.5 font-mono text-[11px] text-ink-faint">
                <Clock3 className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="min-w-0 break-words">
                  {assistantEnabled
                    ? "Grounded in published portfolio content, with citations"
                    : "The assistant is currently unavailable"}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={chat.clearConversation}
            disabled={chat.loading}
            className="inline-flex min-h-9 w-fit shrink-0 items-center gap-1.5 rounded-none border border-border bg-card px-3 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-ink-muted outline-none transition-colors hover:border-foreground hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-45"
          >
            <MessageSquarePlus className="size-3.5 shrink-0" aria-hidden="true" />
            New conversation
          </button>
        </div>

        {!assistantEnabled ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 py-16 text-center">
            <span className="flex size-12 items-center justify-center rounded-none border border-border bg-bg-subtle text-ink-muted">
              <Bot className="size-6" aria-hidden="true" />
            </span>
            <p className="font-heading text-h4 font-semibold uppercase tracking-[0.04em] text-foreground">
              The assistant is currently disabled.
            </p>
            <p className="max-w-md text-sm leading-relaxed text-ink-muted">
              Please check back soon — or reach out directly through the contact page.
            </p>
            <Link
              href="/contact"
              className="mt-2 inline-flex min-h-11 items-center rounded-none bg-foreground px-5 font-mono text-xs font-medium uppercase tracking-[0.12em] text-background outline-none transition-colors hover:bg-foreground/90 focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              Go to the contact page
            </Link>
          </div>
        ) : (
          <>
            <div
              ref={logRef}
              role="log"
              aria-live="polite"
              aria-label="Conversation"
              className="branded-scrollbar flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-5 sm:px-5 sm:py-6"
            >
              <MessageList messages={chat.messages} stage={chat.stage} onFeedback={chat.sendFeedback} />
            </div>

            {followUpsOrSuggestions(chat.messages, questions, chat.loading, (q) => void chat.send(q))}
          </>
        )}

        {assistantEnabled ? (
          <ChatComposer
            idPrefix="assistant"
            value={input}
            onChange={setInput}
            onSubmit={submit}
            loading={chat.loading}
            onStop={chat.stop}
          />
        ) : null}
      </div>

      {/* Sidebar */}
      <aside className="flex flex-col gap-6" aria-label="Assistant sidebar">
        {latestResult && latestResult.citations && latestResult.citations.length > 0 ? (
          <div className="rounded-none border border-border bg-card p-5">
            <h2 className="font-heading text-sm font-semibold uppercase tracking-[0.08em] text-foreground">
              Citations
            </h2>
            <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.06em] text-ink-faint">
              Sources behind the latest answer
            </p>
            <ul className="mt-3 flex flex-col gap-2">
              {latestResult.citations.map((citation) => (
                <li key={`${citation.marker}-${citation.url}`}>
                  <Link
                    href={citation.url}
                    className="flex items-start gap-2 rounded-none border border-border bg-bg-subtle px-3 py-2.5 text-sm leading-snug text-ink-muted outline-none transition-colors hover:border-foreground/60 hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-none border border-border-strong bg-background font-mono text-[11px] font-semibold text-foreground">
                      {citation.marker}
                    </span>
                    <span>
                      <span className="block font-medium text-ink">{citation.title}</span>
                      <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-ink-faint">
                        {sourceTypeLabel(citation.sourceType)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="rounded-none border border-border bg-card p-5">
          <h2 className="font-heading text-sm font-semibold uppercase tracking-[0.08em] text-foreground">
            Suggested questions
          </h2>
          <ul className="mt-3 flex flex-col gap-2">
            {questions.map((question) => (
              <li key={question}>
                <button
                  type="button"
                  onClick={() => void chat.send(question)}
                  disabled={chat.loading}
                  className="w-full rounded-none border border-border bg-bg-subtle px-3 py-2.5 text-left text-sm leading-snug text-ink-muted outline-none transition-all duration-150 hover:border-foreground/60 hover:bg-card hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-45 motion-reduce:transition-none"
                >
                  {question}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className={cn("rounded-none border border-border bg-bg-subtle p-4")}>
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-ink-faint">
            Scope
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
            Answers are grounded strictly in published site content. Confidential employer data is excluded.
          </p>
        </div>
      </aside>
    </div>
  );
}

/** Follow-up chips after an answer; suggested questions before the first one. */
function followUpsOrSuggestions(
  messages: ReturnType<typeof useChat>["messages"],
  questions: string[],
  loading: boolean,
  send: (question: string) => void
) {
  const answered = messages.some((m) => m.role === "assistant" && m.id !== "welcome" && !m.streaming);
  if (!answered) {
    if (questions.length === 0) return null;
    return (
      <div className="flex flex-wrap gap-2 border-t border-border bg-bg-subtle/60 px-5 py-3">
        {questions.slice(0, 4).map((question) => (
          <button
            key={question}
            type="button"
            onClick={() => send(question)}
            disabled={loading}
            className="max-w-full truncate rounded-none border border-border bg-card px-3 py-1.5 text-xs font-medium text-ink-muted outline-none transition-all duration-150 hover:border-foreground hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-45 motion-reduce:transition-none"
            title={question}
          >
            {question}
          </button>
        ))}
      </div>
    );
  }
  // Follow-ups: the latest result carries deterministic follow-up questions
  // derived from the citations — they ride on the assistant message.
  const last = [...messages].reverse().find((m) => m.role === "assistant" && m.id !== "welcome");
  const followUps = last?.followUps ?? [];
  if (followUps.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2 border-t border-border bg-bg-subtle/60 px-5 py-3" aria-label="Follow-up questions">
      {followUps.map((question) => (
        <button
          key={question}
          type="button"
          onClick={() => send(question)}
          disabled={loading}
          className="max-w-full truncate rounded-none border border-border-strong bg-card px-3 py-1.5 text-xs font-medium text-foreground outline-none transition-all duration-150 hover:border-foreground hover:bg-foreground hover:text-background focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-45 motion-reduce:transition-none"
          title={question}
        >
          {question}
        </button>
      ))}
    </div>
  );
}
