"use client";

import { Bot, Expand, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MessageList, ChatComposer } from "@/components/public/chat/ChatParts";
import { useChat } from "@/hooks/use-chat";

/**
 * Floating "Ask Shraddhanand" widget (v2 §8.1/§8.2, authorization §13A) —
 * live on public pages when the assistant is enabled in the admin AI module.
 * Open/close preference is remembered in localStorage (UI preference only —
 * no content is ever stored client-side per the v2 data rules).
 */

export function ChatWidget({
  welcomeMessage,
  suggestedQuestions,
  onClose,
}: {
  welcomeMessage: string | null;
  suggestedQuestions: string[];
  onClose: () => void;
}) {
  const chat = useChat({ welcomeMessage });
  const [input, setInput] = useState("");
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" });
  }, [chat.messages, chat.stage]);

  const submit = () => {
    const question = input;
    setInput("");
    void chat.send(question);
  };

  return (
    <div
      role="dialog"
      aria-label="Ask Shraddhanand AI assistant"
      className="absolute bottom-16 right-0 flex max-h-[min(600px,calc(100dvh-5.5rem))] w-[min(380px,calc(100vw-2rem))] flex-col overflow-hidden rounded-none border border-border-strong bg-card sm:bottom-18 sm:max-h-[min(600px,calc(100dvh-7rem))] sm:w-[min(380px,calc(100vw-3rem))]"
    >
      <div className="flex items-center gap-2.5 border-b border-border bg-bg-subtle px-4 py-3">
        <span className="flex size-8 items-center justify-center rounded-none border border-border-strong bg-background text-foreground">
          <Bot className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-heading text-xs font-semibold uppercase tracking-[0.08em] text-foreground">
            Ask Shraddhanand
          </p>
          <p className="truncate font-mono text-[10px] text-ink-faint">
            Grounded in published portfolio content
          </p>
        </div>
        <Link
          href="/ai-assistant"
          aria-label="Open the full AI assistant page"
          className="rounded-none p-1.5 text-ink-faint outline-none transition-colors hover:bg-card hover:text-ink focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Expand className="size-4" aria-hidden="true" />
        </Link>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close AI assistant"
          className="rounded-none p-1.5 text-ink-faint outline-none transition-colors hover:bg-card hover:text-ink focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      <div
        ref={logRef}
        role="log"
        aria-live="polite"
        aria-label="Conversation"
        className="branded-scrollbar flex min-h-56 flex-1 flex-col gap-3 overflow-y-auto px-4 py-4"
      >
        <MessageList messages={chat.messages} stage={chat.stage} onFeedback={chat.sendFeedback} compact />
      </div>

      {chat.messages.length <= 1 ? (
        <div className="flex flex-wrap gap-1.5 px-4 pb-2">
          {suggestedQuestions.slice(0, 3).map((question) => (
            <button
              key={question}
              type="button"
              onClick={() => void chat.send(question)}
              className="max-w-full truncate rounded-none border border-border bg-bg-subtle px-2.5 py-1.5 text-xs text-ink-muted outline-none transition-colors hover:border-foreground hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
              title={question}
            >
              {question}
            </button>
          ))}
        </div>
      ) : null}

      <ChatComposer
        idPrefix="widget"
        value={input}
        onChange={setInput}
        onSubmit={submit}
        loading={chat.loading}
        onStop={chat.stop}
        placeholder="Ask about experience, projects, skills…"
      />
    </div>
  );
}
