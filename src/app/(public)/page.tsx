import {
  ArrowRight,
  ArrowUpRight,
  Download,
  Flame,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/brand/Chip";
import { SectionHeader } from "@/components/brand/SectionHeader";
import { CompanyLogo } from "@/components/public/CompanyLogo";
import { ProjectCard } from "@/components/public/ProjectCard";
import { StatusBadge } from "@/components/public/StatusBadge";
import { Button } from "@/components/ui/button";
import {
  getExpertiseAreas,
  getHomeSections,
  getPublishedPosts,
  getPublishedProjects,
  getPublishedResearch,
  getRoles,
  getServices,
  getSiteIdentity,
  type HomeSectionState,
} from "@/lib/content-db";
import { getPublishedLearningFeed } from "@/lib/learning-db";
import type { PublicLearningEntry } from "@/lib/learning-types";
import type { BlogPost, Project, ResearchEntry, Role, Service } from "@/lib/content/types";
import { JsonLd, personJsonLd, routeMetadata, websiteJsonLd } from "@/lib/seo";

/**
 * Homepage — Firebase-inspired dark obsidian & warm amber brand showcase.
 * Fully CMS-driven section order (falls back to Hero -> Recent Experience -> Contact).
 */

export async function generateMetadata(): Promise<Metadata> {
  const identity = await getSiteIdentity();
  return routeMetadata({
    title: {
      absolute: `${identity.legalName} (${identity.brandName}) — ${identity.identityLine}`,
    },
    description: identity.intro,
    path: "/",
  });
}

/* --------------------------- A. Hero --------------------------- */

function OrbitalBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {/* Subtle coordinate grid */}
      <svg
        className="absolute inset-0 size-full text-foreground/[0.025]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="aerospace-grid"
            width="72"
            height="72"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 72 0 L 0 0 0 72"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#aerospace-grid)" />
      </svg>

      {/* Orbital Earth-horizon arc + electric pulse animation */}
      <svg
        viewBox="0 0 1440 760"
        fill="none"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-x-0 bottom-0 h-[340px] w-full text-foreground sm:h-[520px] lg:h-full"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <radialGradient
            id="horizon-glow"
            cx="50%"
            cy="100%"
            r="68%"
            fx="50%"
            fy="100%"
          >
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.09" />
            <stop offset="55%" stopColor="currentColor" stopOpacity="0.03" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </radialGradient>

          {/* Soft electric glow blur for the pulse dots */}
          <filter
            id="pulse-glow"
            filterUnits="userSpaceOnUse"
            x="-24"
            y="520"
            width="1488"
            height="260"
          >
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Background fills */}
        <ellipse cx="720" cy="1120" rx="1120" ry="610" fill="url(#horizon-glow)" />

        {/* Primary visible horizon arc (strokeOpacity kept subtle) */}
        <ellipse
          cx="720"
          cy="1120"
          rx="1080"
          ry="560"
          stroke="currentColor"
          strokeOpacity="0.14"
          strokeWidth="1"
        />
        {/* Outer dashed ring */}
        <ellipse
          cx="720"
          cy="1120"
          rx="1160"
          ry="630"
          stroke="currentColor"
          strokeOpacity="0.07"
          strokeWidth="1"
          strokeDasharray="4 8"
        />
        {/* Horizon cross-hair line */}
        <line x1="0" y1="560" x2="1440" y2="560" stroke="currentColor" strokeOpacity="0.05" strokeWidth="1" />
        <circle cx="720" cy="560" r="2.5" fill="currentColor" fillOpacity="0.22" />
        <circle cx="1180" cy="614" r="2" fill="currentColor" fillOpacity="0.16" />
        <circle cx="260" cy="614" r="2" fill="currentColor" fillOpacity="0.16" />

        {/*
          ── ELECTRIC PULSE DOTS ──
          Negative begin offsets ensure every pulse starts already moving along
          the visible horizon arc (cx=720, cy=1120, rx=1080, ry=560) instead of sitting at (0,0).
        */}
        <g filter="url(#pulse-glow)" className="motion-reduce:hidden">
          {/* Pulse 1 — bright head, slow (8s) */}
          <g>
            <animateMotion
              path="M 0 702.6 A 1080 560 0 0 1 1440 702.6"
              dur="8s"
              repeatCount="indefinite"
            />
            <circle r="5" fill="currentColor" fillOpacity="0.18" />
            <circle r="2.5" fill="currentColor" fillOpacity="0.85" />
            <circle r="1.1" fill="white" fillOpacity="0.95" />
          </g>
          {/* Pulse 2 — offset half cycle, slightly smaller */}
          <g>
            <animateMotion
              path="M 0 702.6 A 1080 560 0 0 1 1440 702.6"
              dur="8s"
              begin="-4s"
              repeatCount="indefinite"
            />
            <circle r="4" fill="currentColor" fillOpacity="0.14" />
            <circle r="2" fill="currentColor" fillOpacity="0.70" />
            <circle r="0.9" fill="white" fillOpacity="0.85" />
          </g>
          {/* Pulse 3 — faster micro-spark (5s) */}
          <g>
            <animateMotion
              path="M 0 702.6 A 1080 560 0 0 1 1440 702.6"
              dur="5s"
              begin="-1.8s"
              repeatCount="indefinite"
            />
            <circle r="3" fill="currentColor" fillOpacity="0.12" />
            <circle r="1.5" fill="currentColor" fillOpacity="0.60" />
          </g>
        </g>
      </svg>
    </div>
  );
}

function HeroSection({
  tagline,
  identityLine,
  intro,
  latestLearning,
  learningStreak,
}: {
  tagline: string;
  identityLine: string;
  intro: string;
  latestLearning: PublicLearningEntry | null;
  learningStreak: number;
}) {
  return (
    <section
      data-drone-stop="hero"
      className="fb-glow-hero relative flex min-h-0 items-center overflow-hidden bg-background lg:min-h-[min(78svh,740px)]"
      aria-labelledby="hero-heading"
    >
      <OrbitalBackdrop />

      <div className="relative mx-auto w-full max-w-[1200px] px-4 py-8 sm:px-6 sm:py-14 lg:py-22">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:gap-14">
          {/* Left — clean display headline, open editorial role line, intro & pill CTAs */}
          <div className="relative flex min-w-0 flex-col items-start">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
              <span className="size-1.5 shrink-0 rounded-full bg-success" aria-hidden="true" />
              {identityLine
                .split("|")
                .map((part) => part.trim())
                .filter(Boolean)
                .map((role, idx) => (
                  <span key={role} className="inline-flex items-center gap-2 whitespace-nowrap">
                    {idx > 0 ? (
                      <span aria-hidden="true" className="text-ink-faint/60">
                        ·
                      </span>
                    ) : null}
                    <span className={idx === 0 ? "font-semibold text-foreground" : undefined}>
                      {role}
                    </span>
                  </span>
                ))}
            </div>

            <h1
              id="hero-heading"
              className="mt-5 max-w-3xl break-words font-heading text-display font-semibold leading-[1.06] tracking-[-0.03em] text-foreground"
            >
              {tagline}
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-muted sm:text-lg">
              {intro}
            </p>

            <div className="mt-7 flex w-full flex-wrap items-end justify-between gap-6 sm:mt-8">
              <div className="grid w-full grid-cols-2 gap-3 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
                <Button
                  asChild
                  size="lg"
                  className="group h-12 rounded-full px-5 text-xs font-semibold active:scale-95 sm:px-7"
                >
                  <Link href="/projects">
                    View work
                    <ArrowRight
                      className="size-4 transition-transform duration-150 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                </Button>
                <Button
                  variant="outline"
                  asChild
                  size="lg"
                  className="h-12 rounded-full px-4 text-xs font-semibold active:scale-95 sm:px-6"
                >
                  <Link href="/resume">
                    <Download className="size-3.5" aria-hidden="true" />
                    Resume
                  </Link>
                </Button>
              </div>

              {/* Autonomous Drone 2-Coil Wireless Charging Station Mount (Portal target) */}
              <div
                id="drone-charging-station"
                className="mx-auto min-h-[100px] min-w-[132px] shrink-0 sm:mx-0 sm:min-h-[116px] sm:min-w-[164px]"
              />
            </div>
          </div>

          {/* Right — Live Daily Learning Product Showcase Card */}
          <div
            data-drone-stop="learning-card"
            className="fb-card relative flex min-w-0 flex-col overflow-hidden bg-card/90 backdrop-blur-md"
          >
            {/* Top Live Signal & Streak Strip */}
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 bg-foreground/[0.03] px-4 py-3 font-mono text-[10.5px] uppercase tracking-[0.12em] sm:px-5">
              <span className="inline-flex items-center gap-2 font-semibold text-foreground">
                <span className="size-2 rounded-full bg-success" aria-hidden="true" />
                DAILY LEARNING
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-foreground/[0.07] px-2.5 py-0.5 font-semibold tabular-nums text-foreground">
                <Flame className="size-3" aria-hidden="true" />
                {String(learningStreak).padStart(2, "0")} DAY STREAK
              </span>
            </div>

            {/* Concept Spotlight */}
            <div className="flex flex-1 flex-col p-5 sm:p-6">
              {latestLearning ? (
                <>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-brand-700 dark:text-brand-300">
                    DAY {String(latestLearning.dayNumber).padStart(2, "0")} · {latestLearning.topic}
                  </p>
                  <h2 className="mt-2 font-heading text-lg font-semibold leading-snug tracking-[-0.015em] text-foreground">
                    <Link
                      href={`/learning/${latestLearning.slug}`}
                      className="rounded-sm outline-none transition-colors hover:text-brand-700 focus-visible:ring-2 focus-visible:ring-ring dark:hover:text-brand-300"
                    >
                      {latestLearning.title}
                    </Link>
                  </h2>
                  <p className="mt-3 border-l-2 border-brand-500/70 pl-3.5 text-sm leading-relaxed text-ink-muted">
                    {latestLearning.summary}
                  </p>
                  <Link
                    href={`/learning/${latestLearning.slug}`}
                    className="group mt-3 inline-flex min-h-11 w-fit items-center gap-1.5 rounded-md text-xs font-semibold text-brand-700 outline-none transition-colors hover:text-brand-600 focus-visible:ring-2 focus-visible:ring-ring dark:text-brand-300 dark:hover:text-brand-200"
                  >
                    <span>Read today&apos;s note</span>
                    <ArrowUpRight
                      className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                </>
              ) : (
                <>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-brand-700 dark:text-brand-300">
                    ONE CONCEPT A DAY · PLAIN ENGLISH
                  </p>
                  <h2 className="mt-2 font-heading text-lg font-semibold leading-snug tracking-[-0.015em] text-foreground">
                    AI, Automation &amp; Engineering Explained Simply
                  </h2>
                  <p className="mt-3 border-l-2 border-brand-500/70 pl-3.5 text-sm leading-relaxed text-ink-muted">
                    Daily bite-sized engineering breakdowns anyone can understand in 2 minutes.
                  </p>
                </>
              )}
            </div>

            {/* Bottom Subtle Explore Link (keeps primary visual focus on Hero View Work CTA) */}
            <Link
              href="/learning"
              className="group flex min-h-11 items-center justify-between bg-foreground/[0.04] px-5 py-3 text-xs font-semibold text-foreground outline-none transition-colors hover:bg-foreground/[0.08] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <span>Explore Daily Learning</span>
              <ArrowRight
                className="size-4 text-brand-600 transition-transform duration-150 group-hover:translate-x-1 dark:text-brand-300"
                aria-hidden="true"
              />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/* --------------------------- B. Professional snapshot --------------------------- */

const SNAPSHOT_TILES = [
  {
    label: "Current role",
    primary: "Computer Engineer Apprentice",
    secondary: "Mazagon Dock Shipbuilders Ltd.",
    href: "/experience",
  },
  {
    label: "Education",
    primary: "B.Tech in Information Technology",
    secondary: "MAKAUT · 2022–2025 · 8.36 CGPA",
    href: "/experience#education",
  },
  {
    label: "Focus",
    primary: "LLMs, RAG & Document AI",
    secondary: "Offline enterprise intelligence",
    href: "/about#skills",
  },
  {
    label: "Core stack",
    primary: "Python · FastAPI · Docker",
    secondary: "Next.js · TypeScript · Prisma",
    href: "/about#skills",
  },
] as const;

function SnapshotSection() {
  return (
    <section
      data-drone-stop="snapshot"
      aria-label="Professional snapshot"
      className="bg-bg-subtle/50"
    >
      <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 sm:py-10">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SNAPSHOT_TILES.map((tile) => (
            <Link
              key={tile.label}
              href={tile.href}
              data-drone-nfz={
                /mazag?o?a?n|mazgaon/i.test(tile.secondary)
                  ? "MAZAGON DOCK · NAVAL NO-FLY ZONE"
                  : undefined
              }
              className="fb-card focus-ring group flex min-w-0 flex-col justify-between gap-2 p-5 hover:-translate-y-0.5 sm:p-6"
            >
              <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-brand-600 dark:text-brand-300">
                {tile.label}
              </span>
              <p className="font-heading text-base font-semibold tracking-[-0.015em] text-foreground">
                {tile.primary}
              </p>
              <p className="font-mono text-xs text-ink-muted">{tile.secondary}</p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------ C. Featured projects ---------------------------- */

function FeaturedProjectsSection({
  projects,
  title,
}: {
  projects: Project[];
  title: string;
}) {
  const featured = projects.filter((project) => project.featured).slice(0, 4);
  if (featured.length === 0) return null;
  return (
    <section
      data-drone-stop="projects"
      aria-labelledby="projects-heading"
      className="bg-background"
    >
      <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 sm:py-16 lg:py-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeader eyebrow="Selected work" title={title} headingId="projects-heading" />
          <Link
            href="/projects"
            className="focus-ring group inline-flex min-h-11 items-center gap-2 rounded-full bg-foreground/[0.06] px-4 text-xs font-semibold text-foreground transition-all hover:bg-foreground/[0.11]"
          >
            All projects
            <ArrowRight
              className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>
        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
          {featured.map((project) => (
            <ProjectCard key={project.slug} project={project} />
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------ D. Technical expertise --------------------------- */

function ExpertiseSection({ title }: { title: string }) {
  const areas = getExpertiseAreas();
  return (
    <section
      data-drone-stop="expertise"
      aria-labelledby="expertise-heading"
      className="bg-bg-subtle"
    >
      <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 sm:py-16 lg:py-24">
        <SectionHeader eyebrow="Capabilities" title={title} headingId="expertise-heading" />
        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2">
          {areas.map((area, index) => (
            <article key={area.name} className="fb-card flex min-w-0 flex-col gap-4 p-5 sm:p-7 lg:p-8">
              <div className="flex items-center justify-between gap-4">
                <h3 className="font-heading text-h4 tracking-[-0.015em] text-foreground">
                  {area.name}
                </h3>
                <span className="rounded-full bg-foreground/[0.06] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-ink-muted">
                  {String(index + 1).padStart(2, "0")}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-ink-muted">{area.description}</p>
              <div className="mt-auto flex flex-wrap gap-1.5 pt-2">
                {area.tools.map((tool) => (
                  <Chip key={tool} label={tool} />
                ))}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------------------- E. Experience highlights --------------------------- */

function ExperienceHighlightsSection({
  roles,
  title,
}: {
  roles: Role[];
  count?: number;
  title: string;
}) {
  const currentRole = roles.find((r) => r.current) ?? roles[0];
  if (!currentRole) return null;
  const earlierCount = Math.max(0, roles.length - 1);

  return (
    <section
      data-drone-stop="experience"
      aria-labelledby="experience-heading"
      className="bg-background"
    >
      <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 sm:py-16 lg:py-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeader eyebrow="Current Role" title={title} headingId="experience-heading" />
          <Link
            href="/experience"
            className="focus-ring group inline-flex min-h-11 items-center gap-2 rounded-full bg-foreground/[0.06] px-4 text-xs font-semibold text-foreground transition-all hover:bg-foreground/[0.11]"
          >
            <span>
              {earlierCount > 0 ? `Full timeline (+${earlierCount} more)` : "Full timeline"}
            </span>
            <ArrowRight
              className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>

        <article
          data-drone-nfz={
            /mazag?o?a?n|mazgaon/i.test(currentRole.organization)
              ? "MAZAGON DOCK · NAVAL NO-FLY ZONE"
              : undefined
          }
          className="fb-card mt-8 grid grid-cols-1 gap-6 p-6 sm:p-8 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-10"
        >
          {/* Left: Company Identity, Live Status & Tech Stack */}
          <div className="flex min-w-0 flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CompanyLogo organization={currentRole.organization} size="md" />
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-success-tint px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-success">
                <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
                Currently Working
              </span>
            </div>

            <div className="mt-5">
              <h3 className="font-heading text-2xl font-semibold tracking-[-0.02em] text-foreground">
                {currentRole.title}
              </h3>
              <p className="mt-1.5 text-sm font-medium text-ink-muted">
                {currentRole.organization}
              </p>
              <p className="mt-1 font-mono text-xs text-ink-faint">
                {currentRole.period}
                {currentRole.location ? ` · ${currentRole.location}` : ""}
              </p>
            </div>

            {currentRole.tags.length > 0 ? (
              <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-6">
                {currentRole.tags.slice(0, 6).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-foreground/[0.06] px-2.5 py-1 font-mono text-[10px] tracking-[0.04em] text-ink-muted"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            ) : null}
          </div>

          {/* Right: Crisp Scannable Engineering Highlights */}
          <div className="flex min-w-0 flex-col justify-center rounded-2xl bg-foreground/[0.03] p-5 sm:p-6">
            <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
              Key Focus
            </p>
            <ul className="mt-4 flex flex-col gap-3.5">
              {(/mazag?o?a?n|mazgaon/i.test(currentRole.organization)
                ? [
                    {
                      title: "Air-Gapped Enterprise RAG",
                      detail: "Secure offline document Q&A system",
                    },
                    {
                      title: "End-to-End Retrieval Pipeline",
                      detail: "Ingestion, chunking, embeddings & local LLMs",
                    },
                    {
                      title: "Hybrid Search Architecture",
                      detail: "Docling OCR, ChromaDB & BM25 ranking",
                    },
                  ]
                : currentRole.responsibilities.slice(0, 3).map((item) => ({
                    title: item.replace(/\.$/, ""),
                    detail: null,
                  }))
              ).map((point) => (
                <li key={point.title} className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="mt-2 size-1.5 shrink-0 rounded-full bg-success"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold leading-snug text-foreground">
                      {point.title}
                    </p>
                    {point.detail ? (
                      <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
                        {point.detail}
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </article>
      </div>
    </section>
  );
}

/* ------------------------------ F. Research highlights --------------------------- */

function ResearchHighlightsSection({
  entry,
  title,
}: {
  entry: ResearchEntry | undefined;
  title: string;
}) {
  if (!entry) return null;
  return (
    <section
      data-drone-stop="research"
      aria-labelledby="research-heading"
      className="bg-bg-subtle"
    >
      <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 sm:py-16 lg:py-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeader eyebrow="Research" title={title} headingId="research-heading" />
          <Link
            href="/research"
            className="focus-ring group inline-flex min-h-11 items-center gap-2 rounded-full bg-foreground/[0.06] px-4 text-xs font-semibold text-foreground transition-all hover:bg-foreground/[0.11]"
          >
            All research
            <ArrowRight
              className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>

        <Link
          href={`/research/${entry.slug}`}
          className="fb-card focus-ring group mt-8 flex flex-col justify-between gap-6 p-6 hover:-translate-y-0.5 sm:p-8 lg:flex-row lg:items-center"
        >
          <div className="min-w-0 max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge label={entry.publicationLabel} tone="muted" />
              {entry.categories.map((category) => (
                <StatusBadge key={category} label={category} tone="neutral" />
              ))}
            </div>
            <h3 className="font-heading text-h3 tracking-[-0.015em] text-foreground">
              {entry.title}
            </h3>
            <p className="text-sm leading-relaxed text-ink-muted">{entry.summary}</p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-brand-700 dark:text-brand-300">
            Read overview
            <ArrowUpRight
              className="size-4 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </Link>
      </div>
    </section>
  );
}

/* ------------------------------ H. Freelance services ---------------------------- */

function ServicesSection({
  services,
  count,
  title,
}: {
  services: Service[];
  count: number;
  title: string;
}) {
  const shown = services.slice(0, Math.max(1, count));
  if (shown.length === 0) return null;
  return (
    <section
      data-drone-stop="services"
      aria-labelledby="services-heading"
      className="bg-bg-subtle"
    >
      <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 sm:py-16 lg:py-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeader eyebrow="Services" title={title} headingId="services-heading" />
          <Link
            href="/services"
            className="focus-ring group inline-flex min-h-11 items-center gap-2 rounded-full bg-foreground/[0.06] px-4 text-xs font-semibold text-foreground transition-all hover:bg-foreground/[0.11]"
          >
            All services
            <ArrowRight
              className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-3">
          {shown.map((service, index) => (
            <article
              key={service.slug}
              className="fb-card flex min-w-0 flex-col gap-3 p-6 lg:p-7"
            >
              <span className="w-fit rounded-full bg-foreground/[0.06] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-ink-muted">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="font-heading text-h4 tracking-[-0.015em] text-foreground">
                {service.name}
              </h3>
              <p className="text-sm leading-relaxed text-ink-muted">{service.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------- I. Latest writing -------------------------------------- */

function WritingSection({ posts, title }: { posts: BlogPost[]; title: string }) {
  if (posts.length === 0) return null;
  return (
    <section
      data-drone-stop="writing"
      aria-labelledby="writing-heading"
      className="bg-background"
    >
      <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 sm:py-16 lg:py-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeader eyebrow="Writing" title={title} headingId="writing-heading" />
          <Link
            href="/blog"
            className="focus-ring group inline-flex min-h-11 items-center gap-2 rounded-full bg-foreground/[0.06] px-4 text-xs font-semibold text-foreground transition-all hover:bg-foreground/[0.11]"
          >
            All articles
            <ArrowRight
              className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>
        <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-3">
          {posts.slice(0, 3).map((post) => (
            <Link
              key={post.slug}
              href={`/blog/${post.slug}`}
              className="fb-card focus-ring group flex min-w-0 flex-col gap-3 p-6 hover:-translate-y-0.5 lg:p-7"
            >
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-brand-600 dark:text-brand-300">
                {post.category}
              </span>
              <h3 className="font-heading text-h4 tracking-[-0.015em] text-foreground transition-colors group-hover:text-brand-600 dark:group-hover:text-brand-300">
                {post.title}
              </h3>
              <p className="line-clamp-2 text-sm leading-relaxed text-ink-muted">
                {post.excerpt}
              </p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------------------- J. Contact CTA -------------------------------------- */

const CTA_DOORS = [
  {
    index: "01",
    title: "Career opportunities",
    description: "AI, ML & full-stack engineering roles.",
    href: "/contact?type=career",
  },
  {
    index: "02",
    title: "Freelance projects",
    description: "AI systems, backends & web platforms.",
    href: "/contact?type=freelance",
  },
  {
    index: "03",
    title: "Research collaboration",
    description: "Applied AI & academic experimentation.",
    href: "/contact?type=research",
  },
] as const;

function ContactCTASection({ title }: { title: string }) {
  return (
    <section data-drone-stop="cta" aria-labelledby="cta-heading" className="bg-background">
      <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 sm:py-16 lg:py-24">
        <div className="max-w-xl">
          <SectionHeader eyebrow="Contact" title={title} headingId="cta-heading" />
        </div>
        <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-3">
          {CTA_DOORS.map((door) => (
            <Link
              key={door.title}
              href={door.href}
              className="fb-card focus-ring group flex min-w-0 flex-col justify-between gap-8 p-6 hover:-translate-y-1 sm:gap-10 lg:p-7"
            >
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-foreground/[0.06] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-ink-muted">
                  {door.index}
                </span>
                <span className="flex size-9 items-center justify-center rounded-full bg-foreground/[0.06] text-ink-muted transition-all duration-150 group-hover:bg-primary group-hover:text-primary-foreground">
                  <ArrowUpRight
                    className="size-4 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </div>
              <div>
                <h3 className="font-heading text-lg font-semibold tracking-[-0.015em] text-foreground transition-colors group-hover:text-brand-600 dark:group-hover:text-brand-300">
                  {door.title}
                </h3>
                <p className="mt-2 text-sm text-ink-muted">
                  {door.description}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

/* --------------------------------- Page ------------------------------------------- */

const DEFAULT_SECTIONS: Record<string, { title: string; lede: string }> = {
  snapshot: { title: "At a glance", lede: "" },
  projects: { title: "Featured projects", lede: "" },
  expertise: { title: "Technical expertise", lede: "" },
  experience: { title: "Recent experience", lede: "" },
  research: { title: "Independent research", lede: "" },
  ai: { title: "Ask about my work", lede: "" },
  services: { title: "AI & software solutions", lede: "" },
  writing: { title: "Latest writing", lede: "" },
  cta: { title: "Let's build something meaningful.", lede: "" },
};

const FALLBACK_ORDER: HomeSectionState[] = [
  "experience",
  "cta",
].map((key, index) => ({
  key,
  title: DEFAULT_SECTIONS[key]!.title,
  description: DEFAULT_SECTIONS[key]!.lede,
  isEnabled: true,
  order: index,
  config: key === "experience" ? { count: 2 } : {},
}));

export default async function HomePage() {
  const [identity, sectionRows, projects, research, roles, services, posts, learningFeed] =
    await Promise.all([
      getSiteIdentity(),
      getHomeSections(),
      getPublishedProjects(),
      getPublishedResearch(),
      getRoles(),
      getServices(),
      getPublishedPosts(),
      getPublishedLearningFeed(),
    ]);

  const effectiveSections =
    sectionRows.length > 0
      ? sectionRows.filter((section) => section.isEnabled)
      : FALLBACK_ORDER;

  const titleFor = (section: HomeSectionState) =>
    section.title || DEFAULT_SECTIONS[section.key]?.title || "";

  const renderSection = (section: HomeSectionState) => {
    const title = titleFor(section);
    switch (section.key) {
      case "snapshot":
        return <SnapshotSection key={section.key} />;
      case "projects":
        return <FeaturedProjectsSection key={section.key} projects={projects} title={title} />;
      case "expertise":
        return <ExpertiseSection key={section.key} title={title} />;
      case "experience":
        return (
          <ExperienceHighlightsSection
            key={section.key}
            roles={roles}
            count={Number(section.config.count ?? 2)}
            title={title}
          />
        );
      case "research":
        return <ResearchHighlightsSection key={section.key} entry={research[0]} title={title} />;
      case "ai":
        return null;
      case "services":
        return (
          <ServicesSection
            key={section.key}
            services={services}
            count={Number(section.config.count ?? 3)}
            title={title}
          />
        );
      case "writing":
        return <WritingSection key={section.key} posts={posts} title={title} />;
      case "cta":
        return <ContactCTASection key={section.key} title={title} />;
      default:
        return null;
    }
  };

  return (
    <>
      <JsonLd data={personJsonLd()} />
      <JsonLd data={websiteJsonLd()} />
      <HeroSection
        tagline={identity.tagline}
        identityLine={identity.identityLine}
        intro={identity.intro}
        latestLearning={learningFeed.entries[0] ?? null}
        learningStreak={learningFeed.stats.currentStreak}
      />
      {effectiveSections
        .filter((section) => section.key !== "hero")
        .map((section) => renderSection(section))}
    </>
  );
}
