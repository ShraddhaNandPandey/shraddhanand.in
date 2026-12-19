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
    <footer className="mt-auto border-t border-border bg-bg-subtle/50 print:hidden">
      <div className="mx-auto flex max-w-[1200px] flex-col items-start gap-2.5 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6 sm:py-4">
        <p className="font-mono text-[11px] tracking-[0.06em] text-ink-faint">
          {identity.copyright}
        </p>

        <div className="flex w-full items-center justify-between gap-4 sm:w-auto sm:justify-end">
          <div className="flex items-center gap-2 sm:gap-4">
            <span className="hidden items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-ink-faint sm:inline-flex">
              <kbd className="rounded-full border border-border bg-card px-2 py-0.5 text-[10px] text-ink-muted">
                ⌘K
              </kbd>
              <span>Search</span>
            </span>
            <Link
              href="/privacy-policy"
              className="inline-flex min-h-11 items-center rounded-md px-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-ink-muted transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-9 sm:px-1"
            >
              Privacy
            </Link>
            <Link
              href="/terms"
              className="inline-flex min-h-11 items-center rounded-md px-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-ink-muted transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-9 sm:px-1"
            >
              Terms
            </Link>
          </div>
          <ThemeToggle />
        </div>
      </div>
    </footer>
  );
}
