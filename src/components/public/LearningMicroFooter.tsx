import Link from "next/link";

/**
 * LearningMicroFooter — distraction-free 1-line compliance footer on `/learning*`.
 * Satisfies Razorpay KYC / merchant policy visibility (Terms, Privacy, Support)
 * without re-introducing the full portfolio footer.
 */
export function LearningMicroFooter() {
  return (
    <footer className="border-t border-border/70 bg-background">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-6 py-4 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint max-[380px]:px-4">
        <span>SHRADDHANAND. // DAILY LEARNING</span>
        <nav aria-label="Learning policies" className="flex flex-wrap items-center gap-4">
          <Link href="/terms" className="transition-colors hover:text-foreground">
            Terms &amp; Refunds
          </Link>
          <Link href="/privacy-policy" className="transition-colors hover:text-foreground">
            Privacy Policy
          </Link>
          <Link href="/contact" className="transition-colors hover:text-foreground">
            Support
          </Link>
        </nav>
      </div>
    </footer>
  );
}
