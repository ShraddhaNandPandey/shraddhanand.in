"use client";

import { ArrowUp, Check, Copy, Mail } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/**
 * LiveClock — hydration-safe tabular IST / UTC telemetry readout.
 */
export function LiveClock() {
  const [times, setTimes] = useState<{ ist: string; utc: string } | null>(null);

  useEffect(() => {
    const update = () => {
      const now = new Date();
      const ist = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).format(now);
      const utc = new Intl.DateTimeFormat("en-GB", {
        timeZone: "UTC",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).format(now);
      setTimes({ ist, utc });
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <span
      className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint tabular-nums"
      aria-label="Current India Standard Time and UTC"
    >
      IST {times ? times.ist : "--:--:--"}
      <span className="mx-2 text-border-strong" aria-hidden="true">
        |
      </span>
      UTC {times ? times.utc : "--:--:--"}
    </span>
  );
}

/**
 * CopyEmailBar — direct mailto link paired with a one-click clipboard copy button.
 */
export function CopyEmailBar({ email }: { email: string }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        setCopied(false);
        timerRef.current = null;
      }, 1800);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <div className="inline-flex w-full items-stretch overflow-hidden rounded-full border border-border bg-card shadow-e1 sm:max-w-xs">
      <a
        href={`mailto:${email}`}
        className="flex min-h-10 min-w-0 flex-1 items-center gap-2 px-3.5 font-mono text-xs tracking-[0.02em] text-ink-muted transition-colors hover:bg-bg-subtle hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <Mail className="size-3.5 shrink-0 text-brand-600 dark:text-brand-300" aria-hidden="true" />
        <span className="truncate">{email}</span>
      </a>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? "Email copied to clipboard" : "Copy email address"}
        className="inline-flex min-h-10 shrink-0 items-center gap-1.5 border-l border-border bg-bg-subtle px-3.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-muted transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        {copied ? (
          <>
            <Check className="size-3 text-success" aria-hidden="true" />
            <span>Copied</span>
          </>
        ) : (
          <>
            <Copy className="size-3" aria-hidden="true" />
            <span>Copy</span>
          </>
        )}
      </button>
    </div>
  );
}

/**
 * BackToTopButton — precision return-to-top control respecting reduced motion.
 */
export function BackToTopButton() {
  const scrollToTop = () => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  };

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="Scroll back to top"
      className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border bg-card px-3 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-muted transition-colors hover:border-brand-400/60 hover:bg-brand-400/10 hover:text-brand-600 focus-visible:outline-none focus-visible:ring-[2px] focus-visible:ring-ring/60 dark:hover:text-brand-300 sm:min-h-8"
    >
      <ArrowUp className="size-3" aria-hidden="true" />
      Top
    </button>
  );
}
