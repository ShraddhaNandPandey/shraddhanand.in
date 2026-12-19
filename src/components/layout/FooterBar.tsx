import Link from "next/link";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { getSiteIdentity } from "@/lib/content-db";

/**
 * FooterBar — the slim bottom legal/nav strip only.
 * Shown on all pages where the full footer is suppressed so the page
 * always has copyright, keyboard-shortcut hint, legal links and theme toggle.
 *
 *   © 2026 Shraddha Nand Pandey    ⌘K SEARCH  PRIVACY  TERMS  🌙  ● READY TO FLY
 */
export async function FooterBar() {
  const identity = await getSiteIdentity();

  return (
    <div className="mt-auto border-t border-border bg-bg-subtle/50 print:hidden">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-4 pt-4 pb-16 sm:px-6 sm:pr-44 sm:pb-4 2xl:pr-6">
        <p className="font-mono text-[11px] tracking-[0.06em] text-ink-faint">
          {identity.copyright}
        </p>

        <div className="flex flex-wrap items-center gap-4">
          <span className="hidden items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint sm:inline-flex">
            <kbd className="rounded-[2px] border border-border bg-card px-1.5 py-0.5 text-[10px] text-ink-muted">
              ⌘K
            </kbd>
            <span>Search</span>
          </span>
          <Link
            href="/privacy-policy"
            className="inline-flex min-h-11 items-center font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-[2px] focus-visible:ring-ring/60 sm:min-h-9"
          >
            Privacy
          </Link>
          <Link
            href="/terms"
            className="inline-flex min-h-11 items-center font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-[2px] focus-visible:ring-ring/60 sm:min-h-9"
          >
            Terms
          </Link>
          <ThemeToggle />
        </div>
      </div>
    </div>
  );
}
