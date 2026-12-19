"use client";

import { Check, Copy, Link2 } from "lucide-react";
import { useState } from "react";

/**
 * CodeBlock — tinted code block with copy button (v2 §7.7). Plain
 * monospace rendering; syntax highlighting arrives with real posts (Phase
 * 4 CMS content) so no extra dependency is added in Phase 2.
 */
export function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <figure className="overflow-hidden rounded-none border border-border bg-bg-subtle">
      <figcaption className="flex items-center justify-between border-b border-border bg-card px-4 py-2">
        <span className="font-mono text-xs uppercase tracking-[0.1em] text-ink-faint">{language}</span>
        <button
          type="button"
          onClick={copy}
          aria-label={copied ? "Code copied to clipboard" : "Copy code to clipboard"}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-none px-2 font-mono text-xs font-medium uppercase tracking-[0.08em] text-ink-muted outline-none transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {copied ? (
            <>
              <Check className="size-3.5 text-success" aria-hidden="true" />
              Copied
            </>
          ) : (
            <>
              <Copy className="size-3.5" aria-hidden="true" />
              Copy
            </>
          )}
        </button>
      </figcaption>
      <pre className="branded-scrollbar overflow-x-auto px-4 py-3 font-mono text-sm leading-relaxed">
        <code>{code}</code>
      </pre>
    </figure>
  );
}

/**
 * CopyLinkButton — copies the article URL (share row helper).
 */
export function CopyLinkButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
        } catch {
          setCopied(false);
        }
      }}
      className="inline-flex min-h-11 items-center gap-1.5 rounded-none border border-border bg-card px-4 font-mono text-xs font-medium uppercase tracking-[0.1em] text-ink-muted outline-none transition-colors hover:border-foreground hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      {copied ? (
        <>
          <Check className="size-4 text-success" aria-hidden="true" />
          Link copied
        </>
      ) : (
        <>
          <Link2 className="size-4" aria-hidden="true" />
          Copy link
        </>
      )}
    </button>
  );
}
