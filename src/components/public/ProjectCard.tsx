import { ArrowUpRight, Globe, Lock } from "lucide-react";
import Link from "next/link";
import type { Project } from "@/lib/content/types";

/**
 * ProjectCard — compact, image-free aerospace engineering specification card.
 * Images and live previews remain on the individual case study page (/projects/[slug]).
 */
export function ProjectCard({
  project,
  index = 0,
}: {
  project: Project;
  index?: number;
}) {
  const idxLabel = String(index + 1).padStart(2, "0");
  const liveHref =
    project.liveEmbedUrl ??
    project.caseStudy.links?.find((link) => link.external)?.href;
  const visibleTech = project.technologies.slice(0, 5);
  const overflowCount = project.technologies.length - visibleTech.length;
  const overflowTitle =
    overflowCount > 0 ? project.technologies.slice(5).join(", ") : undefined;

  return (
    <article className="group relative flex min-w-0 flex-col overflow-hidden border border-border bg-card transition-all duration-200 hover:-translate-y-0.5 hover:border-foreground/50 hover:shadow-e2 motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      {/* Top Telemetry Strip */}
      <div className="flex items-center justify-between gap-2 border-b border-border bg-bg-subtle/40 px-4 py-2.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em]">
          <span className="shrink-0 font-semibold tabular-nums text-foreground">
            {idxLabel}
          </span>
          <span className="shrink-0 text-border-strong" aria-hidden="true">
            /
          </span>
          <span className="truncate text-ink-faint" title={project.category}>
            {project.category}
          </span>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-ink-muted">
          {project.confidential ? (
            <>
              <Lock className="size-2.5 shrink-0 text-warning" aria-hidden="true" />
              <span>Confidential</span>
            </>
          ) : liveHref ? (
            <>
              <span className="size-1.5 shrink-0 rounded-full bg-success" aria-hidden="true" />
              <span className="text-foreground">Live</span>
            </>
          ) : project.status ? (
            <span>{project.status}</span>
          ) : (
            <span>Case Study</span>
          )}
        </span>
      </div>

      {/* Content Body */}
      <div className="flex flex-1 flex-col p-5">
        <h2 className="font-heading text-lg font-semibold uppercase leading-snug tracking-[0.02em] text-foreground">
          <Link
            href={`/projects/${project.slug}`}
            className="outline-none transition-colors hover:text-brand-600 focus-visible:underline dark:hover:text-brand-300"
          >
            {project.title}
          </Link>
        </h2>

        <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-ink-muted">
          {project.summary}
        </p>

        {/* Compact Monospace Stack Row */}
        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-5">
          {visibleTech.map((tech) => (
            <span
              key={tech}
              className="border border-border bg-bg-subtle px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-ink-muted"
            >
              {tech}
            </span>
          ))}
          {overflowCount > 0 ? (
            <span
              title={overflowTitle}
              className="border border-border bg-bg-subtle px-2 py-0.5 font-mono text-[10px] text-ink-faint"
            >
              +{overflowCount}
            </span>
          ) : null}
        </div>
      </div>

      {/* Unified Action Footer Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-bg-subtle/40 px-4 py-3 sm:px-5">
        <Link
          href={`/projects/${project.slug}`}
          className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground outline-none transition-colors hover:text-brand-600 focus-visible:underline dark:hover:text-brand-300"
        >
          <span>Inspect Case Study</span>
          <ArrowUpRight
            className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none"
            aria-hidden="true"
          />
        </Link>

        {liveHref && !project.confidential ? (
          <a
            href={liveHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-ink-muted outline-none transition-colors hover:text-foreground focus-visible:underline"
          >
            <Globe className="size-3" aria-hidden="true" />
            <span>Visit</span>
          </a>
        ) : project.confidential ? (
          <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
            <Lock className="size-3" aria-hidden="true" />
            <span>Offline</span>
          </span>
        ) : null}
      </div>
    </article>
  );
}
