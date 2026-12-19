import { Briefcase, GraduationCap, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EducationCards, Timeline } from "@/components/public/Timeline";
import { Button } from "@/components/ui/button";
import { getEducationEntries, getRoles } from "@/lib/content-db";
import { ACTIVITIES } from "@/lib/content/experience";
import { breadcrumbJsonLd, buildMetadata, JsonLd } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Experience",
  description:
    "Professional experience timeline of Shraddha Nand Pandey — AI engineering at Mazagon Dock Shipbuilders Ltd., plus prior roles in support, project coordination and web development.",
  path: "/experience",
});

/**
 * Experience page (Phase 2 §8): full timeline of all four Fact Freeze
 * roles, education history, technical training and activities — dates and
 * organisation names verbatim, nothing added.
 */
export default async function ExperiencePage() {
  const ROLES = await getRoles();
  const EDUCATION = await getEducationEntries();
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Experience", path: "/experience" },
        ])}
      />

      {/* Experience timeline (v2 §7.5) — print-friendly */}
      <section id="timeline" aria-labelledby="timeline-heading" className="bg-background">
        <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 sm:py-12 lg:py-16">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-none border border-border-strong bg-bg-subtle text-foreground">
              <Briefcase className="size-4" aria-hidden="true" />
            </span>
            <h1 id="timeline-heading" className="min-w-0 break-words text-h2 font-semibold uppercase tracking-[0.04em] text-foreground">
              Experience timeline
            </h1>
          </div>
          <div className="mt-8">
            <Timeline roles={ROLES} />
          </div>
        </div>
      </section>

      {/* Education history */}
      <section id="education" aria-labelledby="education-heading" className="border-y border-border bg-bg-subtle">
        <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 sm:py-12 lg:py-16">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-none border border-border-strong bg-card text-foreground">
              <GraduationCap className="size-4" aria-hidden="true" />
            </span>
            <h2 id="education-heading" className="min-w-0 break-words text-h2 font-semibold uppercase tracking-[0.04em] text-foreground">
              Education history
            </h2>
          </div>
          <div className="mt-10">
            <EducationCards education={EDUCATION} />
          </div>
        </div>
      </section>

      {/* Technical training and activities */}
      <section id="activities" aria-labelledby="activities-heading" className="bg-background">
        <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 sm:py-12 lg:py-16">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-none border border-border-strong bg-bg-subtle text-foreground">
              <Users className="size-4" aria-hidden="true" />
            </span>
            <h2 id="activities-heading" className="min-w-0 break-words text-h2 font-semibold uppercase tracking-[0.04em] text-foreground">
              Training &amp; activities
            </h2>
          </div>
          <div className="mt-8 grid grid-cols-1 gap-px border border-border bg-border md:grid-cols-3">
            {ACTIVITIES.map((activity) => (
              <article
                key={activity.name}
                className="flex min-w-0 flex-col gap-2 bg-card p-4 sm:p-6"
              >
                <h3 className="font-heading text-base font-semibold tracking-[-0.01em] text-foreground">
                  {activity.name}
                </h3>
                <p className="text-sm leading-relaxed text-ink-muted">{activity.role}</p>
              </article>
            ))}
          </div>
          <div className="mt-12 flex flex-wrap gap-3">
            <Button asChild className="h-11 rounded-none px-5 font-mono text-xs uppercase tracking-[0.12em]">
              <Link href="/resume">View resume</Link>
            </Button>
            <Button variant="outline" asChild className="h-11 rounded-none px-5 font-mono text-xs uppercase tracking-[0.12em]">
              <Link href="/contact?type=career">Get in touch</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
