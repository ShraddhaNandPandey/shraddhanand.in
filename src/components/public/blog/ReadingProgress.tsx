"use client";

import { useEffect, useState } from "react";

/**
 * ReadingProgress — thin branded scroll-progress bar under the sticky nav
 * (v2 §7.7). Linear timing per the motion rules (§4.6); reduced motion is
 * handled globally in globals.css.
 */
export function ReadingProgress() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const scrollTop = window.scrollY;
      const height = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(height > 0 ? Math.min(1, scrollTop / height) : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div
      aria-hidden="true"
      className="sticky top-16 z-30 h-0.5 w-full bg-border print:hidden"
    >
      <div
        className="h-full bg-foreground transition-[width] duration-150 ease-linear"
        style={{ width: `${Math.round(progress * 100)}%` }}
      />
    </div>
  );
}
