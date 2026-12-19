"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useMounted } from "@/hooks/use-mounted";
import { cn } from "@/lib/utils";

/**
 * ThemeToggle — stark monochrome Light / Dark / System selector.
 * Lives in the footer, desktop/mobile nav, and command palette.
 */
export function ThemeToggle() {
  const { setTheme, theme, resolvedTheme } = useTheme();
  const mounted = useMounted();
  const isDark = mounted && resolvedTheme === "dark";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Toggle color theme"
          className="size-10 rounded-[2px] border border-transparent text-ink-muted transition-colors hover:border-border hover:bg-accent hover:text-foreground sm:size-9"
        >
          <span className="relative flex size-4 items-center justify-center">
            <Sun
              aria-hidden="true"
              className={cn(
                "size-4 transition-all duration-200 motion-reduce:transition-none",
                isDark
                  ? "scale-0 -rotate-90 opacity-0"
                  : "scale-100 rotate-0 opacity-100"
              )}
            />
            <Moon
              aria-hidden="true"
              className={cn(
                "absolute size-4 transition-all duration-200 motion-reduce:transition-none",
                isDark
                  ? "scale-100 rotate-0 opacity-100"
                  : "scale-0 rotate-90 opacity-0"
              )}
            />
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="min-w-40 rounded-[2px] border-border bg-popover p-1"
      >
        <DropdownMenuItem
          onClick={() => setTheme("light")}
          className="rounded-[2px] font-mono text-[11px] uppercase tracking-[0.12em]"
        >
          <Sun className="size-3.5" aria-hidden="true" />
          Light
          {mounted && theme === "light" ? (
            <span
              aria-hidden="true"
              className="ml-auto size-1.5 bg-foreground"
            />
          ) : null}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => setTheme("dark")}
          className="rounded-[2px] font-mono text-[11px] uppercase tracking-[0.12em]"
        >
          <Moon className="size-3.5" aria-hidden="true" />
          Dark
          {mounted && theme === "dark" ? (
            <span
              aria-hidden="true"
              className="ml-auto size-1.5 bg-foreground"
            />
          ) : null}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => setTheme("system")}
          className="rounded-[2px] font-mono text-[11px] uppercase tracking-[0.12em]"
        >
          <Monitor className="size-3.5" aria-hidden="true" />
          System
          {mounted && theme === "system" ? (
            <span
              aria-hidden="true"
              className="ml-auto size-1.5 bg-foreground"
            />
          ) : null}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
