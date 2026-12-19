"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

export function LearningCodeBlock({
  code,
  language,
}: {
  code: string;
  language?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div className="my-4 border border-border bg-bg-subtle">
      <div className="flex items-center justify-between border-b border-border px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
        <span>{language || "code"}</span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={copied ? "Code copied" : "Copy code snippet"}
          className="inline-flex items-center gap-1 text-ink-muted transition-colors hover:text-foreground"
        >
          {copied ? (
            <>
              <Check className="size-3 text-success" aria-hidden="true" />
              <span className="text-success">Copied</span>
            </>
          ) : (
            <>
              <Copy className="size-3" aria-hidden="true" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-foreground">
        <code>{code}</code>
      </pre>
    </div>
  );
}
