import { BookOpen, LayoutGrid, User } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { BrandMark } from "@/components/brand/BrandMark";
import { Button } from "@/components/ui/button";

/** 404s are transient views — never indexed (Phase 6 SEO pass). */
export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

/**
 * Root 404 (v2 §7.13) — branded, with search hint (command palette) and
 * popular links. Phase 2: every public route now exists, so this only
 * triggers for genuinely unknown URLs. Rendered with minimal chrome
 * because it sits above the (public) layout.
 */
export default function NotFound() {
  const popularLinks = [
    { icon: LayoutGrid, label: "Projects", href: "/projects" },
    { icon: User, label: "About", href: "/about" },
    { icon: BookOpen, label: "Daily Learning", href: "/learning" },
  ];

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg-tint px-6 py-16 max-[380px]:px-4">
      <div className="w-full max-w-lg rounded-xl border border-border bg-card p-10 text-center shadow-e1">
        <div className="mx-auto flex w-fit flex-col items-center gap-4">
          <BrandMark variant="lockup" size={36} />
        </div>
        <p className="mt-8 eyebrow">404 — Page not found</p>
        <h1 className="mt-2 text-h2 text-foreground">This page doesn&apos;t exist.</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-muted">
          The link you followed points to a page that was moved, renamed or never published.
          Nothing here is broken — try the command palette (Ctrl or ⌘ + K) or one of the
          destinations below.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild className="h-11 px-5">
            <Link href="/">Back to homepage</Link>
          </Button>
          <Button variant="outline" asChild className="h-11 px-5">
            <Link href="/learning">Explore Daily Learning</Link>
          </Button>
        </div>
        <nav aria-label="Popular destinations" className="mt-8">
          <ul className="flex flex-wrap justify-center gap-2">
            {popularLinks.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-card px-4 text-sm text-ink-muted outline-none transition-colors hover:border-border-strong hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <item.icon className="size-3.5 text-brand-600" aria-hidden="true" />
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}
