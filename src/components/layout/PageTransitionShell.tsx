"use client";

import { motion, useReducedMotion } from "framer-motion";
import { usePathname } from "next/navigation";
import { useState } from "react";

const SECTOR_ORDER = [
  "/",
  "/about",
  "/projects",
  "/research",
  "/experience",
  "/learning",
  "/contact",
] as const;

function sectorIndex(pathname: string): number {
  if (pathname === "/") return 0;
  for (let i = 1; i < SECTOR_ORDER.length; i++) {
    const base = SECTOR_ORDER[i]!;
    if (pathname === base || pathname.startsWith(`${base}/`)) {
      return i;
    }
  }
  return -1;
}

/**
 * Directional spatial page transition shell:
 * - Moving left/right between navbar sectors (via Drone edge-crossing, Autopilot, or Nav clicks)
 *   glides the incoming page cleanly in from the matching side like a continuous camera pan.
 * - Sub-route transitions use a subtle vertical fade-glide.
 * - Settles cleanly to `x: 0, y: 0` so `position: sticky` rails stay 100% functional.
 */
export function PageTransitionShell({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();
  const prefersReducedMotion = useReducedMotion();

  const [navState, setNavState] = useState<{ path: string; dir: -1 | 0 | 1 }>({
    path: pathname,
    dir: 0,
  });

  if (navState.path !== pathname) {
    const prevIdx = sectorIndex(navState.path);
    const nextIdx = sectorIndex(pathname);
    const nextDir: -1 | 0 | 1 =
      prevIdx !== -1 && nextIdx !== -1 && prevIdx !== nextIdx
        ? nextIdx > prevIdx
          ? 1
          : -1
        : 0;
    setNavState({ path: pathname, dir: nextDir });
  }

  const direction = navState.dir;
  const initialX = prefersReducedMotion ? 0 : direction === 1 ? 64 : direction === -1 ? -64 : 0;
  const initialY = prefersReducedMotion ? 0 : direction === 0 ? 12 : 0;

  return (
    <div className="relative overflow-x-clip">
      {/* Crisp aerospace telemetry sweep bar across top edge on every route switch */}
      {!prefersReducedMotion ? (
        <motion.div
          key={`sweep-${pathname}`}
          aria-hidden="true"
          initial={{
            scaleX: 0,
            opacity: 0.9,
            transformOrigin: direction === -1 ? "100% 50%" : "0% 50%",
          }}
          animate={{ scaleX: [0, 1, 1], opacity: [0.9, 0.9, 0] }}
          transition={{ duration: 0.42, times: [0, 0.65, 1], ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none fixed left-0 right-0 top-0 z-[98] h-[2px] bg-success"
        />
      ) : null}

      <motion.div
        key={pathname}
        initial={{ opacity: 0, x: initialX, y: initialY }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={
          prefersReducedMotion
            ? { duration: 0.1 }
            : { duration: 0.34, ease: [0.22, 1, 0.36, 1] }
        }
        style={{ willChange: "transform, opacity" }}
      >
        {children}
      </motion.div>
    </div>
  );
}
