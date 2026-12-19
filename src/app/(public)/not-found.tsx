import { BookOpen, FlaskConical, LayoutGrid } from "lucide-react";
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
 * 404 boundary for routes inside the public shell (v2 §7.13): branded,
 * with search hint (command palette) and popular links. Renders inside
 * (public)/layout.tsx so navigation and footer stay present.
 */
export default function PublicNotFound() {
  const popularLinks = [
    { icon: LayoutGrid, label: "Projects", href: "/projects" },
    { icon: BookOpen, label: "Experience", href: "/experience" },
    { icon: FlaskConical, label: "Research", href: "/research" },
  ];

  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-bg-subtle px-6 py-16 max-[380px]:px-4">
      <div className="w-full max-w-lg rounded-none border border-border bg-card p-10 text-center">
        <div className="mx-auto flex w-fit flex-col items-center gap-4">
          <BrandMark variant="lockup" size={36} />
        </div>
        <p className="mt-8 font-mono text-xs uppercase tracking-[0.16em] text-ink-muted">
          404 // Page not found
        </p>
        <h1 className="mt-2 text-h2 font-semibold uppercase tracking-[0.04em] text-foreground">
          This page doesn&apos;t exist.
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-muted">
          The link you followed points to a page that was moved, renamed or never published.
          Nothing here is broken — try the command palette (Ctrl or ⌘ + K) or one of the
          destinations below.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild className="h-11 rounded-none px-5 font-mono text-xs uppercase tracking-[0.12em]">
            <Link href="/">Back to homepage</Link>
          </Button>
          <Button variant="outline" asChild className="h-11 rounded-none px-5 font-mono text-xs uppercase tracking-[0.12em]">
            <Link href="/learning">Explore Daily Learning</Link>
          </Button>
        </div>
        <nav aria-label="Popular destinations" className="mt-8">
          <ul className="flex flex-wrap justify-center gap-2">
            {popularLinks.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-none border border-border bg-bg-subtle px-4 font-mono text-xs uppercase tracking-[0.08em] text-ink-muted outline-none transition-colors hover:border-foreground hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <item.icon className="size-3.5 text-foreground" aria-hidden="true" />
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
