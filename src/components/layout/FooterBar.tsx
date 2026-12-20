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
    <footer className="mt-auto border-t border-border bg-bg-subtle/40 print:hidden">
      <div className="mx-auto flex max-w-[1200px] flex-col items-center gap-1 px-4 py-4 text-center sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6 sm:text-left">
        <p className="text-xs text-ink-faint">
          {identity.copyright}
        </p>

        <div className="flex items-center justify-center gap-4 sm:justify-end">
          <div className="flex items-center gap-2.5 sm:gap-4">
            <span className="hidden items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint sm:inline-flex">
              <kbd className="rounded-full border border-border bg-card px-2 py-0.5 text-[10px] text-ink-muted">
                ⌘K
              </kbd>
              <span>Search</span>
            </span>
            <Link
              href="/privacy-policy"
              className="inline-flex min-h-11 items-center rounded-md px-1.5 text-xs text-ink-muted transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-9 sm:px-1"
            >
              Privacy
            </Link>
            <span className="text-ink-faint/50 sm:hidden" aria-hidden="true">
              ·
            </span>
            <Link
              href="/terms"
              className="inline-flex min-h-11 items-center rounded-md px-1.5 text-xs text-ink-muted transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-9 sm:px-1"
            >
              Terms
            </Link>
          </div>
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>
        </div>
      </div>
    </footer>
  );
}
