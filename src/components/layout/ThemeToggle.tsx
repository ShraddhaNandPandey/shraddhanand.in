"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";

/**
 * ThemeToggle — instant 1-tap Dark ↔ Light mode toggle.
 * Uses CSS `dark:` variants for the Sun/Moon icon so there is zero
 * hydration flash and zero dropdown scroll-lock jump in the sticky navbar.
 */
export function ThemeToggle() {
  const { setTheme, resolvedTheme, theme } = useTheme();

  const handleToggle = () => {
    const active = resolvedTheme ?? theme;
    setTheme(active === "dark" ? "light" : "dark");
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={handleToggle}
      aria-label="Toggle dark and light theme"
      title="Toggle dark and light theme"
      className="size-11 rounded-full text-ink-muted transition-colors hover:bg-foreground/[0.08] hover:text-foreground active:scale-95 sm:size-9"
    >
      <span className="relative flex size-4 items-center justify-center">
        <Sun
          aria-hidden="true"
          className="size-4 scale-100 rotate-0 opacity-100 transition-all duration-200 dark:scale-0 dark:-rotate-90 dark:opacity-0 motion-reduce:transition-none"
        />
        <Moon
          aria-hidden="true"
          className="absolute size-4 scale-0 rotate-90 opacity-0 transition-all duration-200 dark:scale-100 dark:rotate-0 dark:opacity-100 motion-reduce:transition-none"
        />
      </span>
    </Button>
  );
}
