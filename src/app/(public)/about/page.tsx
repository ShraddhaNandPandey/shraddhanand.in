import { ArrowRight, Compass, Download, GraduationCap, Layers, Mail } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AvailabilityBadge } from "@/components/brand/AvailabilityBadge";
import { BrandMark } from "@/components/brand/BrandMark";
import { EducationCards } from "@/components/public/Timeline";
import { Button } from "@/components/ui/button";
import { getEducationEntries, getSiteIdentity, getSkillGroups } from "@/lib/content-db";
import { ACTIVITIES } from "@/lib/content/experience";
import { buildMetadata, JsonLd, personJsonLd } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "About",
  description:
    "Shraddha Nand Pandey — AI Engineer focused on AI, automation and full-stack development. Background, capabilities, education and career objectives.",
  path: "/about",
});

/**
 * Consolidates 1-item skill groups (e.g., Database -> Backend, Design -> Frontend)
 * into balanced cards for clean HR/recruiter scanning without dropping any skill.
 */
function consolidateSkillGroups(
  groups: { name: string; skills: string[] }[]
): { name: string; skills: string[] }[] {
  const map = new Map<string, string[]>();
  const targetFor = (name: string) => {
    const lower = name.toLowerCase();
    if (lower === "database") return "Backend & Deployment";
    if (lower === "design") return "Frontend";
    return name;
  };

  for (const group of groups) {
    const key = targetFor(group.name);
    const existing = map.get(key) ?? [];
    for (const skill of group.skills) {
      if (!existing.includes(skill)) existing.push(skill);
    }
    map.set(key, existing);
  }

  return Array.from(map.entries()).map(([name, skills]) => ({ name, skills }));
}

export default async function AboutPage() {
  const [EDUCATION, rawSkillGroups, identity] = await Promise.all([
    getEducationEntries(),
    getSkillGroups(),
    getSiteIdentity(),
  ]);
  const SKILL_GROUPS = consolidateSkillGroups(rawSkillGroups);

  return (
    <>
      <JsonLd data={personJsonLd()} />

      {/* Section 1: Introduction + HR-Ready Identity Dossier */}
      <section aria-labelledby="introduction" className="fb-glow-hero relative overflow-hidden bg-background">
        <div className="mx-auto grid max-w-[1200px] grid-cols-[minmax(0,1fr)] items-start gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1.35fr)_340px] lg:gap-12 lg:py-16">
          <div className="flex flex-col gap-4">
            <p className="inline-flex w-fit items-center gap-2 rounded-full bg-foreground/[0.06] px-3 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
              About
            </p>
            <h1
              id="introduction"
              className="font-heading text-h1 font-semibold tracking-[-0.025em] text-foreground"
            >
              Engineering approach
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-ink-muted">
              Focused on AI engineering, intelligent automation, and full-stack software
              development — currently building a secure, air-gapped enterprise RAG platform at
              Mazagon Dock Shipbuilders Ltd. alongside production Python and Next.js systems.
            </p>

            <p className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-brand-700 dark:text-brand-300">
              I explore, I engineer, I build.
            </p>

            <div className="mt-2 flex flex-wrap items-center gap-2.5 border-t border-border pt-5">
              <Button
                asChild
                className="h-10 rounded-full px-5 text-xs font-semibold"
              >
                <Link href="/resume">
                  <Download className="size-3.5" aria-hidden="true" />
                  Resume
                </Link>
              </Button>
              <Button
                variant="outline"
                asChild
                className="h-10 rounded-full px-5 text-xs font-semibold"
              >
                <Link href="/experience">
                  Experience
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </Button>
              <Button
                variant="ghost"
                asChild
                className="h-10 rounded-full border border-border px-5 text-xs font-semibold text-ink-muted hover:border-brand-400/60 hover:bg-card hover:text-foreground"
              >
                <Link href="/contact?type=career">Contact</Link>
              </Button>
            </div>
          </div>

          {/* Right: Structured Technical Identity Card */}
          <aside className="fb-card relative min-w-0 overflow-hidden">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-brand-300 via-brand-500 to-brand-600/40"
            />
            <div className="flex items-center justify-between border-b border-border bg-bg-subtle/70 px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
              <span>IDENTITY // 01</span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success-tint px-2 py-0.5 text-success">
                <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
                OPEN TO ROLES
              </span>
            </div>

            <div className="flex items-center gap-4 border-b border-border p-5">
              <BrandMark variant="mark" size={46} />
              <div className="min-w-0">
                <p className="truncate font-heading text-sm font-semibold tracking-[-0.01em] text-foreground">
                  {identity.legalName}
                </p>
                <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-ink-muted">
                  AI &amp; Full-Stack Engineer
                </p>
              </div>
            </div>

            <dl className="divide-y divide-border font-mono text-xs">
              <div
                data-drone-nfz="MAZAGON DOCK · NAVAL NO-FLY ZONE"
                className="px-4 py-2.5"
              >
                <dt className="text-[9px] uppercase tracking-[0.14em] text-ink-faint">Current Role</dt>
                <dd className="mt-0.5 text-foreground">Mazagon Dock Shipbuilders Ltd.</dd>
              </div>
              <div className="px-4 py-2.5">
                <dt className="text-[9px] uppercase tracking-[0.14em] text-ink-faint">Core Focus</dt>
                <dd className="mt-0.5 text-foreground">AI · Automation · Development</dd>
              </div>
              <div className="px-4 py-2.5">
                <dt className="text-[9px] uppercase tracking-[0.14em] text-ink-faint">Location &amp; Education</dt>
                <dd className="mt-0.5 text-foreground">Mumbai, India · B.Tech IT (MAKAUT)</dd>
              </div>
              <div className="px-4 py-2.5">
                <dt className="text-[9px] uppercase tracking-[0.14em] text-ink-faint">Direct Email</dt>
                <dd className="mt-0.5 min-w-0">
                  <a
                    href={`mailto:${identity.email}`}
                    className="inline-flex max-w-full min-w-0 items-center gap-1.5 text-foreground underline-offset-4 hover:underline"
                  >
                    <Mail className="size-3 shrink-0 text-ink-muted" aria-hidden="true" />
                    <span className="min-w-0 truncate">{identity.email}</span>
                  </a>
                </dd>
              </div>
            </dl>
          </aside>
        </div>
      </section>

      {/* Section 2: Career Objectives */}
      <section aria-labelledby="objectives" className="border-y border-border bg-bg-subtle/60">
        <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 lg:py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="inline-flex w-fit items-center gap-2 rounded-full bg-foreground/[0.06] px-3 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                <span className="size-1.5 rounded-full bg-foreground/60" aria-hidden="true" />
                Direction
              </p>
              <h2
                id="objectives"
                className="mt-3 font-heading text-h2 font-semibold tracking-[-0.02em] text-foreground"
              >
                Career objectives
              </h2>
            </div>
            <p className="max-w-xl font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
              AI/ML · Generative AI · RAG · Python Backend · Full-Stack · AI R&amp;D
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
            <article className="fb-card flex min-w-0 flex-col p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-heading text-lg font-semibold tracking-[-0.015em] text-foreground">
                  Employment
                </h3>
                <span className="rounded-full bg-foreground/[0.06] px-2.5 py-0.5 font-mono text-[10.5px] font-semibold tabular-nums text-ink-muted">
                  01
                </span>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-ink-muted">
                Full-time roles building and operating practical AI systems — from enterprise RAG
                platforms to LLM-powered applications.
              </p>
              <div className="mt-auto pt-4">
                <AvailabilityBadge label="Actively Seeking Job Opportunities" tone="success" />
              </div>
            </article>

            <article className="fb-card flex min-w-0 flex-col p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-heading text-lg font-semibold tracking-[-0.015em] text-foreground">
                  Freelance
                </h3>
                <span className="rounded-full bg-foreground/[0.06] px-2.5 py-0.5 font-mono text-[10.5px] font-semibold tabular-nums text-ink-muted">
                  02
                </span>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-ink-muted">
                Selected engagements: AI applications, RAG systems, document intelligence, AI
                automation, custom web and e-commerce platforms, backend systems, and prototypes.
              </p>
              <div className="mt-auto pt-4">
                <AvailabilityBadge label="Available for Freelance Projects" tone="brand" />
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Section 3: Balanced Skills & Capabilities Matrix */}
      <section id="skills" aria-labelledby="skills-heading" className="bg-background">
        <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 lg:py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-foreground/[0.06] text-foreground">
                <Layers className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-brand-700 dark:text-brand-300">
                  Capability Matrix
                </p>
                <h2
                  id="skills-heading"
                  className="font-heading text-h2 font-semibold tracking-[-0.02em] text-foreground"
                >
                  Skills &amp; capabilities
                </h2>
              </div>
            </div>
            <Link
              href="/flight"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border bg-card px-4 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:border-brand-400/60 hover:text-foreground"
            >
              <Compass className="size-3.5" aria-hidden="true" />
              <span>Interactive Simulation</span>
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {SKILL_GROUPS.map((group, idx) => {
              const isLast = idx === SKILL_GROUPS.length - 1;
              const mdSpan = isLast && SKILL_GROUPS.length % 2 === 1 ? "md:col-span-2" : "";
              const lgSpan = isLast
                ? SKILL_GROUPS.length % 3 === 1
                  ? "lg:col-span-3"
                  : SKILL_GROUPS.length % 3 === 2
                    ? "lg:col-span-2"
                    : "lg:col-span-1"
                : "";
              return (
                <article key={group.name} className={`fb-card flex min-w-0 flex-col p-5 sm:p-6 ${mdSpan} ${lgSpan}`}>
                  <div className="flex items-center justify-between gap-2 border-b border-border/80 pb-3">
                    <h3 className="font-heading text-sm font-semibold tracking-[-0.01em] text-foreground">
                      {group.name}
                    </h3>
                    <span className="shrink-0 font-mono text-[10.5px] tabular-nums text-ink-faint">
                      {String(idx + 1).padStart(2, "0")} · {String(group.skills.length).padStart(2, "0")}
                    </span>
                  </div>
                  <ul className="mt-3.5 flex flex-wrap gap-1.5">
                    {group.skills.map((skill) => (
                      <li
                        key={skill}
                        className="inline-flex items-center rounded-full bg-foreground/[0.06] px-2.5 py-1 font-mono text-[10.5px] font-medium tracking-[0.03em] text-foreground"
                      >
                        {skill}
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 4: Education & Activities */}
      <section id="education" aria-labelledby="education-heading" className="border-t border-border bg-bg-subtle/60">
        <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 lg:py-16">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-foreground/[0.06] text-foreground">
              <GraduationCap className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-brand-700 dark:text-brand-300">
                Credentials
              </p>
              <h2
                id="education-heading"
                className="font-heading text-h2 font-semibold tracking-[-0.02em] text-foreground"
              >
                Education &amp; training
              </h2>
            </div>
          </div>

          <div className="mt-6">
            <EducationCards education={EDUCATION} />
          </div>

          <div className="mt-10">
            <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
              Activities &amp; leadership
            </h3>
            <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-3">
              {ACTIVITIES.map((activity, idx) => (
                <article key={activity.name} className="fb-card p-5 sm:p-6">
                  <p className="font-mono text-[10.5px] font-semibold tabular-nums text-brand-700 dark:text-brand-300">
                    {String(idx + 1).padStart(2, "0")}
                  </p>
                  <h4 className="mt-1.5 font-heading text-base font-semibold tracking-[-0.01em] text-foreground">
                    {activity.name}
                  </h4>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{activity.role}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
