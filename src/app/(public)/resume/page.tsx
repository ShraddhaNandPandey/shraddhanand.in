import { FileWarning, Linkedin, Mail } from "lucide-react";
import type { Metadata } from "next";
import { PrintButton } from "@/components/public/PrintButton";
import { buildMetadata, JsonLd, personJsonLd } from "@/lib/seo";
import { getActiveResumeVersion, getEducationEntries, getRoles } from "@/lib/content-db";
import { ACTIVITIES } from "@/lib/content/experience";
import { getPublishedProjects } from "@/lib/content-db";
import { getSkillGroups } from "@/lib/content-db";
import { SITE } from "@/lib/site";

export const metadata: Metadata = buildMetadata({
  title: "Resume",
  description:
    "Resume of Shraddha Nand Pandey — AI Engineer | Researcher | Software Developer. Education, experience, skills and projects from the verified Fact Freeze, print-first.",
  path: "/resume",
});

/**
 * Resume (v2 §7.8) — print-first page using the legal name. The PDF
 * actions stay disabled until the owner uploads the active resume PDF
 * (PH-02); no PDF is generated or claimed. Achievements are omitted —
 * none are verified in the Fact Freeze.
 */

const LAST_UPDATED = "November 21, 2026";

export default async function ResumePage() {
  const ROLES = await getRoles();
  const EDUCATION = await getEducationEntries();
  const SKILL_GROUPS = await getSkillGroups();
  const PROJECTS = await getPublishedProjects();
  const activeResume = await getActiveResumeVersion();
  return (
    <>
      <JsonLd data={personJsonLd()} />

      {/* Action bar — hidden in print (v2 §7.8) */}
      <section className="border-b border-border bg-bg-subtle print:hidden" aria-label="Resume actions">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-6 py-6 max-[380px]:px-4">
          <div className="flex flex-wrap items-center gap-3">
            <PrintButton />
            {activeResume ? (
              <a
                href={activeResume.downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-none border border-border bg-card px-4 font-mono text-xs font-medium uppercase tracking-[0.1em] text-ink outline-none transition-colors hover:border-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                View / download PDF
              </a>
            ) : (
              <span
                className="inline-flex min-h-11 max-w-full cursor-not-allowed items-center gap-2 rounded-none border border-border bg-card px-4 py-2 font-mono text-xs font-medium uppercase tracking-[0.08em] text-ink-faint"
                aria-disabled="true"
                title="Available after the owner uploads the active resume PDF (PH-02)"
              >
                <FileWarning className="size-4 shrink-0" aria-hidden="true" />
                Download PDF — pending owner upload
              </span>
            )}
          </div>
          <p className="font-mono text-xs uppercase tracking-[0.08em] text-ink-muted">
            Last updated: {LAST_UPDATED}
          </p>
        </div>
      </section>

      <article className="bg-background" aria-label="Resume document">
        <div className="mx-auto max-w-3xl px-6 py-12 max-[380px]:px-4 lg:py-16 resume-sheet">
          {/* Header */}
          <header className="border-b-2 border-foreground pb-6">
            <h1 className="text-h1 font-semibold uppercase tracking-[0.04em] text-foreground">
              {SITE.legalName}
            </h1>
            <p className="mt-1 font-mono text-sm font-medium uppercase tracking-[0.1em] text-ink-muted">
              {SITE.identityLine}
            </p>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-muted">
              <a
                href={`mailto:${SITE.email}`}
                className="inline-flex items-center gap-1.5 outline-none transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 print:text-inherit"
              >
                <Mail className="size-4 shrink-0 text-foreground print:text-inherit" aria-hidden="true" />
                <span className="break-all">{SITE.email}</span>
              </a>
              <a
                href={SITE.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 outline-none transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 print:text-inherit"
              >
                <Linkedin className="size-4 shrink-0 text-foreground print:text-inherit" aria-hidden="true" />
                {SITE.linkedin.replace("https://www.linkedin.com/in/", "linkedin.com/in/")}
              </a>
            </div>
          </header>

          {/* Professional summary */}
          <section aria-labelledby="sum" className="resume-section mt-8">
            <h2 id="sum" className="resume-heading">Professional summary</h2>
            <p className="mt-3 leading-relaxed text-ink-muted">
              AI Engineer focused on LLMs, RAG, Document Intelligence and practical software
              solutions for enterprise and real-world problems. Currently developing a secure
              offline RAG-based AI system for enterprise document question answering at Mazagon
              Dock Shipbuilders Ltd., Mumbai. Background spans client support, project
              coordination (Scrum Master, agile ceremonies) and web development.
            </p>
          </section>

          {/* Experience */}
          <section aria-labelledby="exp" className="resume-section mt-10">
            <h2 id="exp" className="resume-heading">Experience</h2>
            <div className="mt-4 flex flex-col gap-6">
              {ROLES.map((role) => (
                <article key={`${role.organization}-${role.period}`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                    <h3 className="font-heading font-semibold text-foreground">
                      {role.title} — {role.organization}, {role.location}
                    </h3>
                    <p className="text-sm font-medium text-ink-muted">{role.period}</p>
                  </div>
                  <ul className="mt-2 flex flex-col gap-1 pl-1">
                    {role.responsibilities.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-sm leading-relaxed text-ink-muted">
                        <span aria-hidden="true" className="mt-2.5 size-1 shrink-0 rounded-none bg-foreground" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </section>

          {/* Education */}
          <section aria-labelledby="edu" className="resume-section mt-10">
            <h2 id="edu" className="resume-heading">Education</h2>
            <div className="mt-4 flex flex-col gap-4">
              {EDUCATION.map((item) => (
                <article key={item.degree} className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-x-6">
                  <div className="min-w-0">
                    <h3 className="font-heading font-semibold text-foreground">{item.degree}</h3>
                    <p className="text-sm text-ink-muted">
                      {item.institution}
                      {item.board ? ` · ${item.board}` : ""}
                    </p>
                  </div>
                  <div className="text-left sm:shrink-0 sm:text-right">
                    <p className="text-sm font-medium text-ink-muted">{item.period}</p>
                    <p className="font-mono text-sm font-semibold text-foreground print:text-inherit">
                      {item.scoreLabel}: {item.score}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Skills */}
          <section aria-labelledby="skills" className="resume-section mt-10">
            <h2 id="skills" className="resume-heading">Skills</h2>
            <dl className="mt-4 flex flex-col gap-3">
              {SKILL_GROUPS.map((group) => (
                <div key={group.name} className="flex flex-col gap-1 sm:flex-row sm:gap-4">
                  <dt className="shrink-0 text-sm font-semibold text-foreground sm:min-w-56">{group.name}</dt>
                  <dd className="text-sm leading-relaxed text-ink-muted">{group.skills.join(", ")}</dd>
                </div>
              ))}
            </dl>
          </section>

          {/* Projects */}
          <section aria-labelledby="proj" className="resume-section mt-10">
            <h2 id="proj" className="resume-heading">Projects</h2>
            <ul className="mt-4 flex flex-col gap-3">
              {PROJECTS.map((project) => (
                <li key={project.slug}>
                  <h3 className="font-heading font-semibold text-foreground">{project.title}</h3>
                  <p className="text-sm leading-relaxed text-ink-muted">{project.summary}</p>
                </li>
              ))}
            </ul>
          </section>

          {/* Extracurricular activities — achievements section omitted (none verified) */}
          <section aria-labelledby="act" className="resume-section mt-10">
            <h2 id="act" className="resume-heading">Extracurricular activities</h2>
            <ul className="mt-4 flex flex-col gap-1.5">
              {ACTIVITIES.map((activity) => (
                <li key={activity.name} className="flex items-start gap-2 text-sm leading-relaxed text-ink-muted">
                  <span aria-hidden="true" className="mt-2.5 size-1 shrink-0 rounded-none bg-foreground" />
                  <span>
                    <span className="font-semibold text-foreground">{activity.name}</span> — {activity.role}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </article>
    </>
  );
}
