"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BookOpen, Briefcase, FolderKanban, Home, Mail } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/store/ui-store";

const MOBILE_TABS = [
  { label: "Home", href: "/", icon: Home, featured: false },
  { label: "Projects", href: "/projects", icon: FolderKanban, featured: false },
  { label: "Learn", href: "/learning", icon: BookOpen, featured: true },
  { label: "Experience", href: "/experience", icon: Briefcase, featured: false },
  { label: "Contact", href: "/contact", icon: Mail, featured: false },
] as const;

/**
 * MobileBottomNav — native app-style bottom tab bar for small devices (< md).
 *  - 5 thumb-reachable primary destinations with spring-animated active pill.
 *  - Respects iOS/Android safe-area-inset-bottom.
 *  - Automatically slides out of the way while the Recon Drone is airborne
 *    so it never collides with the split-thumb mobile game controller.
 */
export function MobileBottomNav() {
  const pathname = usePathname();
  const prefersReducedMotion = useReducedMotion();
  const droneAirborne = useUiStore((s) => s.droneAirborne);

  return (
    <AnimatePresence>
      {!droneAirborne ? (
        <motion.nav
          key="mobile-bottom-nav"
          aria-label="Mobile bottom navigation"
          initial={prefersReducedMotion ? { opacity: 1 } : { y: 72, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { y: 72, opacity: 0 }}
          transition={
            prefersReducedMotion
              ? { duration: 0.08 }
              : { type: "spring", stiffness: 380, damping: 34 }
          }
          className="fixed inset-x-0 bottom-0 z-40 border-t border-border/80 bg-background/88 backdrop-blur-xl shadow-[0_-8px_28px_rgba(0,0,0,0.14)] dark:shadow-[0_-10px_32px_rgba(0,0,0,0.45)] md:hidden print:hidden"
          style={{
            paddingBottom: "env(safe-area-inset-bottom, 0px)",
          }}
        >
          <ul className="mx-auto grid max-w-md grid-cols-5 items-center px-1.5 py-1.5">
            {MOBILE_TABS.map((tab) => {
              const Icon = tab.icon;
              const active =
                tab.href === "/"
                  ? pathname === "/"
                  : pathname === tab.href || pathname.startsWith(`${tab.href}/`);

              return (
                <li key={tab.href} className="min-w-0">
                  <Link
                    href={tab.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 transition-transform duration-150 active:scale-95 outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active
                        ? "text-brand-700 dark:text-brand-300"
                        : "text-ink-muted hover:text-foreground"
                    )}
                  >
                    {active ? (
                      <motion.span
                        layoutId="mobile-bottom-tab-pill"
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-1.5 inset-y-1 rounded-xl bg-foreground/[0.08]"
                        transition={
                          prefersReducedMotion
                            ? { duration: 0 }
                            : { type: "spring", stiffness: 420, damping: 34 }
                        }
                      />
                    ) : null}
                    {tab.featured ? (
                      <span
                        className={cn(
                          "relative z-10 flex size-7 items-center justify-center rounded-full transition-all duration-150",
                          active
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "bg-foreground/[0.1] text-foreground"
                        )}
                      >
                        <Icon
                          className="size-[15px] shrink-0"
                          strokeWidth={active ? 2.2 : 1.9}
                          aria-hidden="true"
                        />
                      </span>
                    ) : (
                      <span className="relative z-10 flex size-7 items-center justify-center">
                        <Icon
                          className={cn(
                            "size-[19px] shrink-0 transition-transform duration-150",
                            active ? "scale-105" : ""
                          )}
                          strokeWidth={active ? 2.2 : 1.8}
                          aria-hidden="true"
                        />
                      </span>
                    )}
                    <span className="relative z-10 truncate text-[10px] font-medium leading-none tracking-[0.01em]">
                      {tab.label}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </motion.nav>
      ) : null}
    </AnimatePresence>
  );
}
