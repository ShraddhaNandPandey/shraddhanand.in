"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowUpRight,
  KeyRound,
  Lock,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { BrandMark } from "@/components/brand/BrandMark";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { LearningMemberAuthModal } from "@/components/public/LearningMemberAuthModal";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useMounted } from "@/hooks/use-mounted";
import type { NavItem } from "@/lib/content-db";
import type { LearningViewer } from "@/lib/learning-access";
import { NAV_ITEMS, SITE } from "@/lib/site";
import { cn } from "@/lib/utils";
import { useUiStore, type LearningTierFilter } from "@/store/ui-store";

/**
 * PublicNav — precision aerospace engineering navigation bar:
 *  - Standard portfolio routes: full sticky nav, Command Palette, Theme, Ask AI, Resume.
 *  - `/learning` & `/learning/[slug]`: automatically switches into a distraction-free
 *    3-zone Learning Product Header (Back + Brand | Live Concept Search | Member OTP / Pro + Theme).
 */
export type LearningNavSearchItem = {
  slug: string;
  title: string;
  topic: string;
  dayNumber: number;
  accessTier: "free" | "subscriber";
  tags: string[];
  isBookmarked?: boolean;
};

export function PublicNav({
  items,
  learningViewer,
  learningItems = [],
}: {
  items?: NavItem[];
  learningViewer?: LearningViewer;
  learningItems?: LearningNavSearchItem[];
}) {
  const navItems: NavItem[] =
    items ??
    NAV_ITEMS.map((item) => ({
      label: item.label,
      href: item.href,
      isExternal: false,
    }));
  const pathname = usePathname();
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const [scrolled, setScrolled] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const desktopSearchRef = useRef<HTMLDivElement>(null);
  const mobileSearchRef = useRef<HTMLDivElement>(null);

  const setPaletteOpen = useUiStore((s) => s.setPaletteOpen);
  const learningQuery = useUiStore((s) => s.learningQuery);
  const setLearningQuery = useUiStore((s) => s.setLearningQuery);
  const learningTopic = useUiStore((s) => s.learningTopic);
  const setLearningTopic = useUiStore((s) => s.setLearningTopic);
  const learningTierFilter = useUiStore((s) => s.learningTierFilter);
  const setLearningTierFilter = useUiStore((s) => s.setLearningTierFilter);
  const learningAuthOpen = useUiStore((s) => s.learningAuthOpen);
  const setLearningAuthOpen = useUiStore((s) => s.setLearningAuthOpen);

  const topicSuggestions = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of learningItems) {
      map.set(item.topic, (map.get(item.topic) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [learningItems]);

  const conceptSuggestions = useMemo(() => {
    const needle = learningQuery.trim().toLowerCase();
    return learningItems
      .filter((item) => {
        if (learningTopic && item.topic !== learningTopic) return false;
        if (learningTierFilter === "free" && item.accessTier !== "free") return false;
        if (learningTierFilter === "subscriber" && item.accessTier !== "subscriber") return false;
        if (learningTierFilter === "bookmarked" && !item.isBookmarked) return false;
        if (!needle) return true;
        return [item.title, item.topic, ...item.tags]
          .join(" ")
          .toLowerCase()
          .includes(needle);
      })
      .slice(0, 5);
  }, [learningItems, learningQuery, learningTopic, learningTierFilter]);

  const mounted = useMounted();
  const isApple =
    mounted &&
    typeof navigator !== "undefined" &&
    /Mac|iPod|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);
  const shortcutLabel = isApple ? "⌘K" : "Ctrl K";

  const isLearningRoute =
    pathname === "/learning" || pathname.startsWith("/learning/");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!searchFocused) return;
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      const inDesktop = desktopSearchRef.current?.contains(target) ?? false;
      const inMobile = mobileSearchRef.current?.contains(target) ?? false;
      if (!inDesktop && !inMobile) setSearchFocused(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSearchFocused(false);
    };
    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [searchFocused]);

  const handleLearningSignOut = async () => {
    setSigningOut(true);
    try {
      await fetch("/api/learning/auth/logout", { method: "POST" });
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  const handleLearningSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchFocused(false);
    if (pathname !== "/learning") {
      router.push("/learning");
    }
  };

  const selectLearningTopic = (nextTopic: string | null) => {
    setLearningTopic(nextTopic);
    setSearchFocused(false);
    if (pathname !== "/learning") {
      router.push("/learning");
    }
  };

  const selectTierFilter = (nextTier: LearningTierFilter) => {
    setLearningTierFilter(nextTier);
    setSearchFocused(false);
    if (pathname !== "/learning") {
      router.push("/learning");
    }
  };

  const renderSearchSuggestions = (isDesktop = false) => {
    if (!searchFocused) return null;
    const canFilterSaved = Boolean(learningViewer?.subscriberId && !learningViewer?.isAdmin);
    const tierOptions: { id: LearningTierFilter; label: string }[] = [
      { id: "all", label: "All" },
      { id: "free", label: "Free" },
      { id: "subscriber", label: "Pro" },
      ...(canFilterSaved ? [{ id: "bookmarked" as const, label: "Saved" }] : []),
    ];

    return (
      <div
        role="listbox"
        aria-label="Topic and concept suggestions"
        className={cn(
          "branded-scrollbar absolute left-0 right-0 top-full z-50 mt-1 max-h-[min(70dvh,calc(100dvh-8.5rem))] overflow-y-auto border border-border-strong bg-card shadow-e2",
          isDesktop && "md:min-w-[min(360px,calc(100vw-2rem))]"
        )}
      >
        {/* Suggested Topics + Access Tier Strip */}
        {learningItems.length > 0 ? (
          <div className="border-b border-border bg-bg-subtle/60 p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
                Filter by Topic
              </p>
              <div className="inline-flex flex-wrap items-center gap-1">
                {tierOptions.map((opt) => {
                  const active = learningTierFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => selectTierFilter(opt.id)}
                      className={cn(
                        "h-8 border px-2 font-mono text-[9px] font-semibold uppercase tracking-[0.1em] transition-colors sm:h-6",
                        active
                          ? "border-foreground bg-foreground text-background"
                          : "border-border bg-card text-ink-muted hover:border-foreground/50 hover:text-foreground"
                      )}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => selectLearningTopic(null)}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 border px-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.1em] transition-colors sm:h-7",
                  learningTopic === null
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-card text-ink-muted hover:border-foreground/50 hover:text-foreground"
                )}
              >
                <span>All Notes</span>
                <span
                  className={
                    learningTopic === null ? "text-background/70" : "text-ink-faint"
                  }
                >
                  {String(learningItems.length).padStart(2, "0")}
                </span>
              </button>
              {topicSuggestions.map(([t, count]) => {
                const active = learningTopic === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => selectLearningTopic(active ? null : t)}
                    className={cn(
                      "inline-flex h-9 items-center gap-1.5 border px-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.1em] transition-colors sm:h-7",
                      active
                        ? "border-foreground bg-foreground text-background"
                        : "border-border bg-card text-ink-muted hover:border-foreground/50 hover:text-foreground"
                    )}
                  >
                    <span>{t}</span>
                    <span className={active ? "text-background/70" : "text-ink-faint"}>
                      {String(count).padStart(2, "0")}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* Matching Concepts Quick-Jump List */}
        {conceptSuggestions.length > 0 ? (
          <div className="p-2">
            <p className="px-2 py-1 font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
              {learningQuery.trim() ? "Matching Concepts" : "Recent Concepts"}
            </p>
            <ul className="mt-0.5 flex flex-col">
              {conceptSuggestions.map((item) => (
                <li key={item.slug}>
                  <Link
                    href={`/learning/${item.slug}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setSearchFocused(false)}
                    className="group flex items-center justify-between gap-3 px-2 py-2 text-left transition-colors hover:bg-bg-subtle"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-foreground">
                        {item.title}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">
                        <span>DAY {String(item.dayNumber).padStart(2, "0")}</span>
                        <span>/</span>
                        <span>{item.topic}</span>
                        {item.accessTier === "subscriber" ? (
                          <span className="inline-flex items-center gap-0.5 text-warning">
                            <Lock className="size-2.5" aria-hidden="true" />
                            PRO
                          </span>
                        ) : null}
                      </p>
                    </div>
                    <ArrowUpRight
                      className="size-3.5 shrink-0 text-ink-faint transition-colors group-hover:text-foreground"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="px-3 py-4 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
            No matching concepts found
          </p>
        )}
      </div>
    );
  };

  /* -------------------- FOCUSED DAILY LEARNING PRODUCT HEADER -------------------- */
  if (isLearningRoute) {
    const isActiveMember = Boolean(learningViewer?.isActiveSubscriber);
    const isAdminViewer = Boolean(learningViewer?.isAdmin);
    const memberLabel = isAdminViewer
      ? "Admin"
      : learningViewer?.subscriberEmail ?? "Pro Member";
    const emailHandle = learningViewer?.subscriberEmail
      ? `@${learningViewer.subscriberEmail.split("@")[0]}`
      : null;
    const subUsername = isActiveMember
      ? learningViewer?.subscriberName?.trim() || emailHandle || "SHRADDHANAND."
      : "SHRADDHANAND.";

    return (
      <>
        <header
          className={cn(
            "sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur-md transition-[background-color,border-color] duration-200 motion-reduce:transition-none print:hidden",
            scrolled ? "border-border-strong" : "border-border"
          )}
        >
          <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6">
            {/* Left: Subtle Back to Portfolio + Dedicated Learning Product Mark */}
            <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
              <Link
                href="/"
                title="Back to Portfolio"
                aria-label="Back to Portfolio"
                className="inline-flex size-10 shrink-0 items-center justify-center border border-border bg-bg-subtle/60 text-ink-muted transition-colors hover:border-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 sm:size-9"
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href="/learning"
                onClick={() => {
                  if (pathname === "/learning") {
                    setLearningQuery("");
                    setLearningTopic(null);
                    setLearningTierFilter("all");
                  }
                }}
                className="inline-flex min-w-0 items-center gap-2 py-1 transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 sm:gap-2.5"
              >
                <BrandMark size={24} variant="mark" />
                <span className="flex min-w-0 flex-col leading-none">
                  <span className="truncate font-heading text-xs font-semibold uppercase tracking-[0.1em] text-foreground sm:tracking-[0.14em]">
                    Daily Learning
                  </span>
                  <span className="mt-0.5 max-w-[120px] truncate font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint sm:max-w-[180px]">
                    {subUsername}
                  </span>
                </span>
              </Link>
            </div>

            {/* Center: Live Concept Search + Topic Suggestions Dropdown (Desktop md+) */}
            <div ref={desktopSearchRef} className="relative hidden min-w-0 max-w-xl flex-1 md:block">
              <form
                onSubmit={handleLearningSearchSubmit}
                className={cn(
                  "flex h-9 w-full items-center border bg-card transition-colors",
                  searchFocused
                    ? "border-foreground ring-2 ring-ring/30"
                    : "border-border hover:border-foreground/50"
                )}
              >
                <Search
                  className="ml-3 size-3.5 shrink-0 text-ink-faint"
                  aria-hidden="true"
                />
                {learningTopic ? (
                  <button
                    type="button"
                    onClick={() => setLearningTopic(null)}
                    aria-label={`Remove ${learningTopic} topic filter`}
                    className="ml-2 inline-flex h-6 shrink-0 items-center gap-1 border border-foreground bg-foreground px-1.5 font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-background transition-opacity hover:opacity-80"
                  >
                    <span className="max-w-[110px] truncate">{learningTopic}</span>
                    <X className="size-2.5 shrink-0" aria-hidden="true" />
                  </button>
                ) : null}
                <input
                  type="search"
                  value={learningQuery}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => {
                    setLearningQuery(e.target.value);
                    if (!searchFocused) setSearchFocused(true);
                  }}
                  placeholder={
                    learningTopic
                      ? `Search inside ${learningTopic}…`
                      : "Search daily concepts, tools, or filter by topic…"
                  }
                  aria-label="Search daily learning concepts"
                  className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-xs text-foreground outline-none placeholder:text-ink-faint"
                />
                {learningQuery ? (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setLearningQuery("")}
                    className="mr-1.5 flex size-8 shrink-0 items-center justify-center text-ink-muted hover:text-foreground sm:size-6"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </form>
              {renderSearchSuggestions(true)}
            </div>

            {/* Right: Member Status / OTP Sign-In + Theme Toggle ONLY */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {isActiveMember ? (
                <div className="flex h-10 items-center gap-1.5 border border-success/40 bg-success-tint px-2 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] sm:h-9 sm:gap-2 sm:px-2.5">
                  <span className="inline-flex items-center gap-1.5 text-success">
                    <ShieldCheck className="size-3.5 shrink-0" aria-hidden="true" />
                    <span className="hidden max-w-[72px] truncate sm:inline sm:max-w-[175px]">
                      {memberLabel}
                    </span>
                    <span className="sm:hidden">Pro</span>
                  </span>
                  {!isAdminViewer ? (
                    <button
                      type="button"
                      onClick={handleLearningSignOut}
                      disabled={signingOut}
                      aria-label="Sign out of Pro membership"
                      className="inline-flex h-8 min-w-8 items-center justify-center gap-1 border-l border-success/30 pl-1.5 text-ink-muted transition-colors hover:text-foreground disabled:opacity-50 sm:h-auto sm:min-w-0 sm:pl-2"
                    >
                      <LogOut className="size-3.5 sm:size-3" aria-hidden="true" />
                      <span className="hidden sm:inline">Out</span>
                    </button>
                  ) : null}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setLearningAuthOpen(true)}
                  className="inline-flex h-10 items-center gap-1.5 border border-border-strong bg-card px-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-foreground transition-colors hover:border-foreground hover:bg-foreground hover:text-background sm:h-9 sm:px-3 sm:tracking-[0.12em]"
                >
                  <KeyRound className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">Member Sign In</span>
                  <span className="sm:hidden">Sign In</span>
                </button>
              )}

              <div className="inline-flex h-10 items-center border border-border bg-bg-subtle/60 px-0.5 sm:h-9">
                <ThemeToggle />
              </div>
            </div>
          </div>

          {/* Mobile Search Bar (cleanly tucked into the same sticky learning header) */}
          <div ref={mobileSearchRef} className="relative border-t border-border/70 px-4 py-2 sm:px-6 md:hidden">
            <form
              onSubmit={handleLearningSearchSubmit}
              className={cn(
                "flex h-10 w-full items-center border bg-card transition-colors sm:h-9",
                searchFocused ? "border-foreground" : "border-border"
              )}
            >
              <Search
                className="ml-3 size-3.5 shrink-0 text-ink-faint"
                aria-hidden="true"
              />
              {learningTopic ? (
                <button
                  type="button"
                  onClick={() => setLearningTopic(null)}
                  aria-label={`Remove ${learningTopic} topic filter`}
                  className="ml-2 inline-flex h-6 shrink-0 items-center gap-1 border border-foreground bg-foreground px-1.5 font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-background"
                >
                  <span className="max-w-[110px] truncate">{learningTopic}</span>
                  <X className="size-2.5 shrink-0" aria-hidden="true" />
                </button>
              ) : null}
              <input
                type="search"
                value={learningQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setLearningQuery(e.target.value);
                  if (!searchFocused) setSearchFocused(true);
                }}
                placeholder={learningTopic ? `Search ${learningTopic}…` : "Search concepts or topics…"}
                aria-label="Search daily learning concepts"
                className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-base text-foreground outline-none placeholder:text-ink-faint sm:text-xs"
              />
              {learningQuery ? (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setLearningQuery("")}
                  className="mr-1 flex size-8 shrink-0 items-center justify-center text-ink-muted hover:text-foreground"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </form>
            <div className="relative">{renderSearchSuggestions()}</div>
          </div>
        </header>

        <LearningMemberAuthModal
          open={learningAuthOpen}
          onClose={() => setLearningAuthOpen(false)}
        />
      </>
    );
  }

  /* -------------------- STANDARD PORTFOLIO HEADER -------------------- */
  return (
    <header
      className={cn(
        "sticky top-0 z-50 w-full border-b bg-background/92 backdrop-blur-md transition-[background-color,border-color] duration-200 motion-reduce:transition-none print:hidden",
        scrolled ? "border-border-strong" : "border-border"
      )}
    >
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
        {/* Brand lockup */}
        <Link
          href="/"
          aria-label={`${SITE.brandName} — home`}
          className="group shrink-0 rounded-[2px] py-1 transition-opacity hover:opacity-80 focus-visible:ring-[2px] focus-visible:ring-ring/60 outline-none"
        >
          <BrandMark size={26} />
        </Link>

        {/* Desktop nav — xl (1280px) and up */}
        <nav aria-label="Primary" className="hidden h-full xl:block">
          <ul className="flex h-full items-center gap-0.5">
            {navItems.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <li key={item.href} className="relative flex h-full items-center">
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative flex h-full items-center px-3 font-mono text-[11px] font-medium uppercase tracking-[0.14em] transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/60",
                      active
                        ? "text-foreground"
                        : "text-ink-muted hover:text-foreground"
                    )}
                  >
                    {item.label}
                    {active ? (
                      <motion.span
                        layoutId="nav-active-rail"
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-3 bottom-0 h-[2px] bg-foreground"
                        transition={
                          prefersReducedMotion
                            ? { duration: 0 }
                            : { type: "spring", stiffness: 420, damping: 34 }
                        }
                      />
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Desktop engineering utility & action cluster */}
        <div className="hidden items-center gap-2.5 xl:flex">
          <div className="inline-flex items-center gap-1 border border-border bg-bg-subtle/60 p-0.5">
            <button
              type="button"
              aria-label="Open command palette (Ctrl or Cmd + K)"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex h-8 items-center gap-2 px-2 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-ink-muted transition-colors hover:bg-card hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
            >
              <Search className="size-3.5 shrink-0" aria-hidden="true" />
              <kbd className="border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] leading-none text-foreground">
                {shortcutLabel}
              </kbd>
            </button>
            <span className="h-4 w-px bg-border" aria-hidden="true" />
            <ThemeToggle />
          </div>

          <span className="h-4 w-px bg-border" aria-hidden="true" />

          <div className="flex items-center gap-1.5">
            <Button
              asChild
              className="h-9 rounded-none px-4 font-mono text-[11px] font-semibold uppercase tracking-[0.14em]"
            >
              <Link href="/resume">Resume</Link>
            </Button>
          </div>
        </div>

        {/* Mobile / tablet controls */}
        <div className="flex items-center gap-1 xl:hidden">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Open command palette (Ctrl or Cmd + K)"
            className="size-10 rounded-none border border-transparent text-ink-muted hover:border-border hover:bg-bg-subtle hover:text-foreground"
            onClick={() => setPaletteOpen(true)}
          >
            <Search className="size-4.5" />
          </Button>
          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Open menu"
                className="size-10 rounded-none border border-border bg-bg-subtle/60 text-foreground hover:border-foreground hover:bg-foreground hover:text-background"
              >
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="right"
              className="w-[min(20rem,88vw)] gap-0 rounded-none border-l border-border bg-background p-0"
            >
              <SheetHeader className="shrink-0 border-b border-border bg-bg-subtle py-4 pr-12 pl-5">
                <SheetTitle asChild>
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <BrandMark size={22} />
                    <span className="truncate font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
                      {pathname === "/" ? "/home" : pathname}
                    </span>
                    <span className="sr-only">Navigation menu</span>
                  </div>
                </SheetTitle>
                <SheetDescription className="sr-only">
                  Site navigation, actions and theme controls
                </SheetDescription>
              </SheetHeader>

              <nav
                aria-label="Mobile"
                className="flex flex-1 flex-col overflow-y-auto px-5 pt-4 pb-8"
              >
                <ul className="flex flex-col divide-y divide-border border-y border-border">
                  {navItems.map((item, idx) => {
                    const active =
                      item.href === "/"
                        ? pathname === "/"
                        : pathname.startsWith(item.href);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          aria-current={active ? "page" : undefined}
                          onClick={() => setSheetOpen(false)}
                          className={cn(
                            "flex min-h-12 items-center justify-between border-l-2 px-3 font-mono text-xs font-medium uppercase tracking-[0.14em] transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/60",
                            active
                              ? "border-foreground bg-bg-subtle text-foreground"
                              : "border-transparent text-ink-muted hover:bg-bg-subtle/60 hover:text-foreground"
                          )}
                        >
                          <span className="flex items-center gap-3">
                            <span className="text-[10px] text-ink-faint tabular-nums">
                              {String(idx + 1).padStart(2, "0")}
                            </span>
                            <span>{item.label}</span>
                          </span>
                          {active ? (
                            <span
                              aria-hidden="true"
                              className="size-1.5 bg-foreground"
                            />
                          ) : null}
                        </Link>
                      </li>
                    );
                  })}
                </ul>

                <div className="mt-6 flex flex-col gap-2.5">
                  <Button
                    asChild
                    className="min-h-11 rounded-none font-mono text-xs font-semibold uppercase tracking-[0.14em]"
                  >
                    <Link href="/resume" onClick={() => setSheetOpen(false)}>
                      Resume
                    </Link>
                  </Button>
                  <div className="mt-1 flex min-h-11 items-center justify-between border border-border bg-bg-subtle px-3.5 py-1">
                    <span className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-ink-faint">
                      Theme
                    </span>
                    <ThemeToggle />
                  </div>
                </div>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
