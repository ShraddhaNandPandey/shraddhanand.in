"use client";

import { CircleAlert, Copy, SendHorizontal, Square, ThumbsDown, ThumbsUp, Bot, User } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/utils";
import type { ChatMessage } from "@/hooks/use-chat";

/**
 * Shared chat presentation parts (v2 §8.2) used by BOTH the floating widget
 * and the full-page assistant — one design system, no divergent chat styles.
 * Citation [n] markers are stripped from displayed text and rendered as
 * numbered source chips below the answer (§11: cite only retrieved sources).
 */

const SOURCE_TYPE_LABELS: Record<string, string> = {
  profile: "Profile",
  project: "Project",
  research: "Research",
  experience: "Experience",
  education: "Education",
  skills: "Skills",
  blog: "Article",
  service: "Service",
  faq: "FAQ",
  availability: "Availability",
  resume: "Resume",
};

export function stripCitationMarkers(text: string): string {
  return text.replace(/\s*\[(\d{1,2})\]/g, "");
}

export function sourceTypeLabel(sourceType: string): string {
  return SOURCE_TYPE_LABELS[sourceType] ?? sourceType;
}

function TypingIndicator({ stage }: { stage: string | null }) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-none border border-border-strong bg-bg-subtle text-foreground">
        <Bot className="size-3.5" aria-hidden="true" />
      </span>
      <div
        className="flex items-center gap-1.5 rounded-none border border-border bg-bg-subtle px-3.5 py-3"
        role="status"
        aria-label={stage === "generating" ? "Assistant is writing" : "Assistant is searching the portfolio"}
      >
        <span className="size-1.5 animate-pulse rounded-none bg-foreground [animation-delay:0ms] motion-reduce:animate-none" />
        <span className="size-1.5 animate-pulse rounded-none bg-foreground [animation-delay:150ms] motion-reduce:animate-none" />
        <span className="size-1.5 animate-pulse rounded-none bg-foreground [animation-delay:300ms] motion-reduce:animate-none" />
        <span className="sr-only">{stage === "generating" ? "Assistant is writing…" : "Searching the portfolio…"}</span>
      </div>
    </div>
  );
}

function AssistantAvatar({ failed }: { failed: boolean }) {
  return (
    <span
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-none border",
        failed
          ? "border-error/40 bg-error-tint text-error"
          : "border-border-strong bg-bg-subtle text-foreground"
      )}
    >
      {failed ? <CircleAlert className="size-3.5" aria-hidden="true" /> : <Bot className="size-3.5" aria-hidden="true" />}
    </span>
  );
}

function FeedbackButtons({
  message,
  onFeedback,
}: {
  message: ChatMessage;
  onFeedback: (messageId: string, rating: "up" | "down") => void;
}) {
  if (message.feedback === "submitted") {
    return <p className="font-mono text-[11px] text-ink-faint">Feedback recorded — thank you.</p>;
  }
  return (
    <div className="flex items-center gap-1" aria-label="Rate this answer">
      <button
        type="button"
        aria-label="Helpful answer"
        aria-pressed={message.feedback === "up"}
        onClick={() => onFeedback(message.id, "up")}
        className={cn(
          "rounded-none p-1.5 text-ink-faint outline-none transition-colors hover:bg-bg-subtle hover:text-success focus-visible:ring-[3px] focus-visible:ring-ring/50",
          message.feedback === "up" && "text-success"
        )}
      >
        <ThumbsUp className="size-3.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label="Not helpful"
        aria-pressed={message.feedback === "down"}
        onClick={() => onFeedback(message.id, "down")}
        className={cn(
          "rounded-none p-1.5 text-ink-faint outline-none transition-colors hover:bg-bg-subtle hover:text-error focus-visible:ring-[3px] focus-visible:ring-ring/50",
          message.feedback === "down" && "text-error"
        )}
      >
        <ThumbsDown className="size-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

export function MessageList({
  messages,
  stage,
  onFeedback,
  compact = false,
}: {
  messages: ChatMessage[];
  stage: string | null;
  onFeedback: (messageId: string, rating: "up" | "down") => void;
  compact?: boolean;
}) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copy = async (message: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(stripCitationMarkers(message.content));
      setCopiedId(message.id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {messages.map((message) =>
        message.role === "user" ? (
          <div key={message.id} className="flex items-start justify-end gap-2.5">
            <div
              className={cn(
                "min-w-0 max-w-[85%] rounded-none border border-foreground bg-foreground px-4 py-2.5 text-sm leading-relaxed break-words [overflow-wrap:anywhere] text-background",
                compact && "px-3 py-2"
              )}
            >
              {message.content}
            </div>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-none border border-border bg-bg-subtle text-ink-muted">
              <User className="size-3.5" aria-hidden="true" />
            </span>
          </div>
        ) : (
          <div key={message.id} className="flex items-start gap-2.5">
            <AssistantAvatar failed={Boolean(message.failed)} />
            <div className="min-w-0 max-w-[88%]">
              {message.content ? (
                <div
                  className={cn(
                    "min-w-0 whitespace-pre-wrap rounded-none px-4 py-2.5 text-sm leading-relaxed break-words [overflow-wrap:anywhere]",
                    message.failed
                      ? "border border-error/40 bg-error-tint text-ink"
                      : message.id === "welcome"
                        ? "border border-border bg-bg-subtle text-ink-muted"
                        : "border border-border bg-card text-ink",
                    compact && "px-3 py-2"
                  )}
                >
                  {stripCitationMarkers(message.content)}
                </div>
              ) : null}

              {message.citations && message.citations.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Sources used for this answer">
                  {message.citations.map((citation) => (
                    <Link
                      key={`${message.id}-${citation.marker}`}
                      href={citation.url}
                      className={cn(
                        "inline-flex max-w-full min-w-0 items-center gap-1 rounded-[2px] border border-border-strong bg-bg-subtle px-2.5 py-1 font-mono text-[11px] font-medium text-foreground outline-none transition-colors hover:border-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50",
                        compact && "px-2 py-0.5 text-[10px]"
                      )}
                    >
                      <span className="shrink-0" aria-hidden="true">{citation.marker}</span>
                      <span className="shrink-0 uppercase opacity-70">{sourceTypeLabel(citation.sourceType)}</span>
                      <span className="min-w-0 truncate" title={citation.title}>
                        {citation.title}
                      </span>
                    </Link>
                  ))}
                </div>
              ) : null}

              {message.actionLinks && message.actionLinks.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {message.actionLinks.map((link) => (
                    <Link
                      key={`${message.id}-${link.href}`}
                      href={link.href}
                      className="inline-flex items-center rounded-none border border-border bg-bg-subtle px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-foreground outline-none transition-colors hover:border-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      {link.label} →
                    </Link>
                  ))}
                </div>
              ) : null}

              {!message.streaming && message.content && message.id !== "welcome" ? (
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => copy(message)}
                    aria-label="Copy answer"
                    className="flex items-center gap-1 rounded-none p-1.5 font-mono text-[11px] text-ink-faint outline-none transition-colors hover:bg-bg-subtle hover:text-ink focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <Copy className="size-3" aria-hidden="true" />
                    {copiedId === message.id ? "Copied" : "Copy"}
                  </button>
                  <FeedbackButtons message={message} onFeedback={onFeedback} />
                </div>
              ) : null}
            </div>
          </div>
        )
      )}
      {stage ? <TypingIndicator stage={stage} /> : null}
    </div>
  );
}

export function ChatComposer({
  value,
  onChange,
  onSubmit,
  loading,
  onStop,
  maxChars = 2000,
  placeholder = "Ask about experience, projects, research or skills…",
  idPrefix,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  loading: boolean;
  onStop: () => void;
  maxChars?: number;
  placeholder?: string;
  idPrefix: string;
}) {
  const overLimit = value.length > maxChars;
  const nearLimit = value.length > maxChars * 0.8;
  return (
    <form
      className="flex shrink-0 items-end gap-2 border-t border-border bg-bg-subtle/60 px-4 py-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!overLimit) onSubmit();
      }}
    >
      <div className="min-w-0 flex-1">
        <label htmlFor={`${idPrefix}-input`} className="sr-only">
          Ask a question about Shraddha&apos;s experience, projects or skills
        </label>
        <textarea
          id={`${idPrefix}-input`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              if (!overLimit) onSubmit();
            }
          }}
          rows={1}
          maxLength={maxChars + 200}
          placeholder={placeholder}
          aria-invalid={overLimit}
          className={cn(
            "branded-scrollbar max-h-32 min-h-10 w-full resize-y rounded-none border bg-card px-3.5 py-2.5 text-sm text-foreground outline-none transition-[border-color,box-shadow] placeholder:text-ink-faint focus-visible:border-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50",
            overLimit ? "border-error" : "border-input"
          )}
        />
        {overLimit ? (
          <p className="mt-1 text-xs text-error" role="alert">
            {`Questions are limited to ${maxChars} characters.`}
          </p>
        ) : nearLimit ? (
          <p className="mt-1 font-mono text-xs tabular-nums text-ink-faint">
            {value.length} / {maxChars}
          </p>
        ) : null}
      </div>
      {loading ? (
        <button
          type="button"
          onClick={onStop}
          aria-label="Stop generating"
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-none border border-border bg-card text-ink-muted outline-none transition-colors hover:border-foreground hover:text-ink focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Square className="size-3.5" aria-hidden="true" />
        </button>
      ) : (
        <button
          type="submit"
          disabled={value.trim() === "" || overLimit}
          aria-label="Send question"
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-none bg-foreground text-background outline-none transition-all hover:bg-foreground/90 focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-40"
        >
          <SendHorizontal className="size-4" aria-hidden="true" />
        </button>
      )}
    </form>
  );
}
