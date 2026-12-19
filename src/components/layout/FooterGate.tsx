"use client";

import { usePathname } from "next/navigation";

/**
 * FooterGate — decides which footer variant to render:
 *   - /learning, /learning/* → nothing (immersive reading; no chrome at all)
 *   - Every other route     → full footer passed as `children`
 *
 * Pages that previously hid the footer entirely now get the slim FooterBar
 * instead (injected directly in the layout alongside this gate).
 */
export function FooterGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  if (pathname === "/learning" || pathname.startsWith("/learning/")) {
    return null;
  }

  // These pages show only the slim bar — full footer hidden
  const barOnly =
    pathname === "/about" ||
    pathname === "/experience" ||
    pathname.startsWith("/experience/") ||
    pathname === "/projects" ||
    pathname.startsWith("/projects/") ||
    pathname === "/research" ||
    pathname.startsWith("/research/");

  if (barOnly) return null;

  return <>{children}</>;
}

/**
 * FooterBarGate — renders its children (the slim FooterBar) only on the
 * pages that suppress the full footer. Learning routes get nothing at all.
 */
export function FooterBarGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // Learning: no footer whatsoever
  if (pathname === "/learning" || pathname.startsWith("/learning/")) {
    return null;
  }

  // These pages show only the bar, not the full footer
  const barOnly =
    pathname === "/about" ||
    pathname === "/experience" ||
    pathname.startsWith("/experience/") ||
    pathname === "/projects" ||
    pathname.startsWith("/projects/") ||
    pathname === "/research" ||
    pathname.startsWith("/research/");

  if (barOnly) return <>{children}</>;
  return null;
}
