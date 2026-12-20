"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { EmptyState } from "@/components/public/EmptyState";
import { ProjectCard } from "@/components/public/ProjectCard";
import type { Project } from "@/lib/content/types";
import { cn } from "@/lib/utils";

/**
 * ProjectsExplorer — compact, side-by-side engineering card grid.
 * Automatically adapts between a balanced 2-column grid (1–2 projects)
 * and a 3-column grid (3+ projects) with zero clutter.
 */
export function ProjectsExplorer({
  projects,
  initialCategory,
  initialQuery,
}: {
  projects: Project[];
  initialCategory: string | null;
  initialQuery: string;
}) {
  const router = useRouter();
  const [category, setCategory] = useState<string | null>(initialCategory);
  const [query, setQuery] = useState(initialQuery);
  const [, startTransition] = useTransition();

  const clearAll = () => {
    setCategory(null);
    setQuery("");
    startTransition(() => {
      router.replace("/projects", { scroll: false });
    });
  };

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return projects.filter((project) => {
      if (category && project.category !== category) return false;
      if (!needle) return true;
      const haystack = [
        project.title,
        project.summary,
        project.category,
        ...project.technologies,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [projects, category, query]);

  const hasFilters = category !== null || query.trim() !== "";

  const propKey = `${initialCategory ?? ""}|${initialQuery}`;
  const [prevPropKey, setPrevPropKey] = useState(propKey);
  if (propKey !== prevPropKey) {
    setPrevPropKey(propKey);
    setCategory(initialCategory);
    setQuery(initialQuery);
  }

  useEffect(() => {
    const onPop = () => {
      const params = new URLSearchParams(window.location.search);
      setCategory(params.get("category"));
      setQuery(params.get("q") ?? "");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  return (
    <div className="flex flex-col gap-6">
      {hasFilters ? (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border pb-3 font-mono text-[11px] uppercase tracking-[0.12em]">
          <p className="min-w-0 break-words text-ink-muted" role="status">
            Filtered: {[category, query.trim()].filter(Boolean).join(" · ")} ({String(filtered.length).padStart(2, "0")})
          </p>
          <button
            type="button"
            onClick={clearAll}
            className="shrink-0 whitespace-nowrap text-foreground underline underline-offset-4 transition-opacity hover:opacity-75"
          >
            Show all
          </button>
        </div>
      ) : null}

      {filtered.length > 0 ? (
        <div
          className={cn(
            "grid grid-cols-1 gap-6 md:grid-cols-2",
            filtered.length >= 3 && "lg:grid-cols-3"
          )}
        >
          {filtered.map((project, idx) => (
            <ProjectCard key={project.slug} project={project} index={idx} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Search}
          title="No matching projects"
          explanation="No project matches the active filter."
          action={hasFilters ? { label: "Show all projects", href: "/projects" } : undefined}
        />
      )}
    </div>
  );
}
