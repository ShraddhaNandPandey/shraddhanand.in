"use client";

import { BookOpen, Mail, Moon, Search, Sun } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { useMounted } from "@/hooks/use-mounted";
import { NAV_ITEMS, SITE } from "@/lib/site";
import { useUiStore } from "@/store/ui-store";

/**
 * CommandPalette — stark high-contrast Ctrl/⌘K global palette.
 * Fuzzy page search + actions (theme toggle, copy email, open AI assistant).
 * ARIA combobox semantics come from cmdk; Esc closes, Enter opens,
 * arrow keys navigate.
 */

type PageEntry = {
  label: string;
  href: string;
  type: "Page" | "Project" | "Research";
};

const PAGES_FALLBACK: PageEntry[] = [
  ...NAV_ITEMS.map((item) => ({
    label: item.label,
    href: item.href,
    type: "Page" as const,
  })),
  { label: "Services", href: "/services", type: "Page" },
  { label: "Resume", href: "/resume", type: "Page" },
  { label: "Privacy Policy", href: "/privacy-policy", type: "Page" },
  { label: "Terms and Conditions", href: "/terms", type: "Page" },
  {
    label: "Enterprise Document QA / RAG System",
    href: "/projects/enterprise-document-qa-rag",
    type: "Project",
  },
  {
    label: "Vrundora — Jewellery E-commerce Platform",
    href: "/projects/vrundora",
    type: "Project",
  },
  {
    label: "Pattern Recognition-Based Approach for Spectral Matching",
    href: "/research/spectral-matching",
    type: "Research",
  },
];

export function CommandPalette({
  entries,
  email,
}: {
  entries?: PageEntry[];
  email?: string;
}) {
  const PAGES: PageEntry[] = entries ?? PAGES_FALLBACK;
  const contactEmail = email ?? SITE.email;
  const router = useRouter();
  const { setTheme, resolvedTheme } = useTheme();
  const mounted = useMounted();
  const [copied, setCopied] = useState(false);
  const paletteOpen = useUiStore((s) => s.paletteOpen);
  const setPaletteOpen = useUiStore((s) => s.setPaletteOpen);

  // Global Ctrl/⌘K listener — opens the palette from any public page.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen(!useUiStore.getState().paletteOpen);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [setPaletteOpen]);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const openPage = (href: string) => {
    setPaletteOpen(false);
    router.push(href);
  };

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(contactEmail);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <CommandDialog
      open={paletteOpen}
      onOpenChange={setPaletteOpen}
      title="Command palette"
      description="Search pages and actions. Arrow keys navigate, Enter opens, Esc closes."
      className="rounded-[2px] border border-border-strong bg-background"
    >
      <CommandInput placeholder="Search pages or commands…" />
      <CommandList className="branded-scrollbar">
        <CommandEmpty>
          <div className="flex flex-col items-center gap-2.5 py-6 text-center">
            <p className="font-mono text-xs uppercase tracking-[0.12em] text-ink-muted">
              No results found
            </p>
            <button
              type="button"
              onClick={() => openPage("/learning")}
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-border px-3 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-foreground transition-colors hover:border-foreground hover:bg-foreground hover:text-background outline-none focus-visible:ring-[2px] focus-visible:ring-ring/60"
            >
              <BookOpen className="size-3.5" aria-hidden="true" />
              Browse Daily Learning
            </button>
          </div>
        </CommandEmpty>
        <CommandGroup heading="Pages">
          {PAGES.map((page) => (
            <CommandItem
              key={page.href}
              value={`${page.label} ${page.href}`}
              onSelect={() => openPage(page.href)}
              className="rounded-[2px]"
            >
              <Search className="size-4 text-ink-muted" aria-hidden="true" />
              <span className="truncate">{page.label}</span>
              <span className="ml-auto shrink-0 rounded-[2px] border border-border bg-bg-subtle px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-ink-muted">
                {page.type}
              </span>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Actions">
          <CommandItem
            value="toggle theme"
            onSelect={() => {
              setPaletteOpen(false);
              setTheme(mounted && resolvedTheme === "dark" ? "light" : "dark");
            }}
            className="rounded-[2px]"
          >
            {mounted && resolvedTheme === "dark" ? (
              <Sun className="size-4 text-ink-muted" aria-hidden="true" />
            ) : (
              <Moon className="size-4 text-ink-muted" aria-hidden="true" />
            )}
            <span>Toggle light / dark theme</span>
            <kbd className="ml-auto rounded-[2px] border border-border bg-bg-subtle px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-ink-muted">
              {mounted && resolvedTheme === "dark" ? "Dark" : "Light"}
            </kbd>
          </CommandItem>
          <CommandItem
            value="copy email address"
            onSelect={copyEmail}
            className="rounded-[2px]"
          >
            <Mail className="size-4 text-ink-muted" aria-hidden="true" />
            <span className="truncate">
              {copied
                ? "Email address copied"
                : `Copy email address (${contactEmail})`}
            </span>
            {copied ? (
              <span className="ml-auto rounded-[2px] border border-success/40 bg-success-tint px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-success">
                Copied
              </span>
            ) : null}
          </CommandItem>
        </CommandGroup>
      </CommandList>
      <div
        aria-hidden="true"
        className="hidden items-center justify-between border-t border-border bg-bg-subtle px-3 py-2 font-mono text-[10px] uppercase tracking-[0.1em] text-ink-muted sm:flex"
      >
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <kbd className="rounded-[2px] border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] font-medium text-foreground">
              ↑↓
            </kbd>
            Navigate
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="rounded-[2px] border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] font-medium text-foreground">
              ↵
            </kbd>
            Open
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5">
          <kbd className="rounded-[2px] border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] font-medium text-foreground">
            Esc
          </kbd>
          Close
        </span>
      </div>
    </CommandDialog>
  );
}
