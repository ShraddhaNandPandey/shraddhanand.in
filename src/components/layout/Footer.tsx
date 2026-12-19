import { ArrowUpRight, Linkedin, Mail } from "lucide-react";
import Link from "next/link";
import { BrandMark } from "@/components/brand/BrandMark";
import {
  BackToTopButton,
  CopyEmailBar,
  LiveClock,
} from "@/components/layout/FooterUtilities";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { LearningPaywallGate } from "@/components/public/LearningPaywallGate";
import { getFooterColumns, getSiteIdentity } from "@/lib/content-db";
import { FOOTER_COLUMNS } from "@/lib/site";

/**
 * Footer — professional aerospace engineering footer:
 *  - Top telemetry strip (status, live IST/UTC clock, return-to-top).
 *  - Clean open column grid with zero harsh divider lines, CMS-managed
 *    navigation columns (with static fallback when empty), and copyable email.
 *  - Bottom legal, keyboard shortcut hint, and theme control bar.
 */
export async function Footer() {
  const [cmsColumns, identity] = await Promise.all([
    getFooterColumns(),
    getSiteIdentity(),
  ]);
  const email = identity.email;
  const linkedin = identity.linkedin;

  const columns = cmsColumns.map((column) => {
    const rawLinks =
      column.links.length > 0
        ? column.links
        : (
            FOOTER_COLUMNS.find(
              (item) => item.heading.toLowerCase() === column.heading.toLowerCase()
            )?.links ?? []
          ).map((link) => ({
            label: link.label,
            href: link.href,
            isExternal: false,
          }));

    const links = rawLinks.filter(
      (link) => link.href !== "/blog" && link.href !== "/ai-assistant"
    );
    if (
      column.heading.toLowerCase() === "explore" &&
      !links.some((link) => link.href === "/learning")
    ) {
      links.push({ label: "Daily Learning", href: "/learning", isExternal: false });
    }
    if (
      column.heading.toLowerCase() === "explore" &&
      !links.some((link) => link.href === "/flight")
    ) {
      links.push({ label: "Flight Simulator", href: "/flight", isExternal: false });
    }

    return {
      heading: column.heading,
      links,
    };
  });

  return (
    <footer className="relative mt-auto border-t border-border bg-background print:hidden">
      {/* Top System Telemetry Strip */}
      <div className="border-b border-border bg-bg-subtle">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-6 py-2.5 max-[380px]:px-4">
          <div className="flex items-center gap-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
            <span className="relative flex size-1.5" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success/70 motion-reduce:hidden" />
              <span className="relative inline-flex size-1.5 rounded-full bg-success" />
            </span>
            <span className="text-foreground">SHRADDHANAND.</span>
            <span className="text-border-strong" aria-hidden="true">
              /
            </span>
            <span className="text-ink-faint">ONLINE</span>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:block">
              <LiveClock />
            </div>
            <BackToTopButton />
          </div>
        </div>
      </div>

      {/* Main Navigation Grid — clean open layout without column divider lines */}
      <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 md:py-16">
        <div className="grid gap-10 sm:grid-cols-3 lg:grid-cols-[1.6fr_repeat(3,1fr)] lg:gap-12">
          {/* Identity & Direct Channel */}
          <div className="flex min-w-0 flex-col gap-5 sm:col-span-3 lg:col-span-1">
            <BrandMark size={26} />
            <p className="max-w-sm text-sm leading-relaxed text-ink-muted">
              {identity.bioTwoLine}
            </p>

            <CopyEmailBar email={email} />

            <div className="inline-flex w-fit gap-px border border-border bg-border">
              {linkedin ? (
                <a
                  href={linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="LinkedIn profile (opens in a new tab)"
                  className="inline-flex size-10 items-center justify-center bg-card text-ink-muted transition-colors duration-150 hover:bg-foreground hover:text-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring motion-reduce:transition-none"
                >
                  <Linkedin className="size-4" aria-hidden="true" />
                </a>
              ) : null}
              <a
                href={`mailto:${email}`}
                aria-label={`Email ${identity.legalName}`}
                className="inline-flex size-10 items-center justify-center bg-card text-ink-muted transition-colors duration-150 hover:bg-foreground hover:text-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring motion-reduce:transition-none"
              >
                <Mail className="size-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* CMS Navigation Columns */}
          {columns.map((column) => (
            <nav key={column.heading} aria-label={column.heading} className="min-w-0">
              <h3 className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-foreground">
                {column.heading}
              </h3>
              <ul className="mt-4 flex flex-col gap-0.5">
                {column.links.map((link) => (
                  <li key={`${column.heading}-${link.href}`}>
                    <Link
                      href={link.href}
                      {...(link.isExternal
                        ? { target: "_blank", rel: "noopener noreferrer" }
                        : {})}
                      className="group -mx-1.5 flex min-h-11 items-center justify-between gap-2 px-1.5 text-sm text-ink-muted transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-[2px] focus-visible:ring-ring/60 sm:min-h-9"
                    >
                      <span>{link.label}</span>
                      <ArrowUpRight
                        className="size-3.5 shrink-0 opacity-0 transition-all duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100 motion-reduce:transition-none"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>

      {/* Daily Learning Subscribe Strip */}
      <div className="border-t border-border bg-bg-subtle">
        <div className="mx-auto max-w-[1200px] px-6 py-5 max-[380px]:px-4">
          <LearningPaywallGate mode="banner" />
        </div>
      </div>

      {/* Bottom Legal & Controls Bar */}
      <div className="border-t border-border bg-bg-subtle/50">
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
    </footer>
  );
}
