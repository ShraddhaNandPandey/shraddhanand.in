import { ArrowLeft, ExternalLink, Lock } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BrandedCover } from "@/components/public/BrandedCover";
import { LivePreviewEmbed } from "@/components/public/LivePreviewEmbed";
import { Chip } from "@/components/brand/Chip";
import { StatusBadge } from "@/components/public/StatusBadge";
import { Button } from "@/components/ui/button";
import { getProjectBySlug, getPublishedProjects } from "@/lib/content-db";
import type { CaseStudySection } from "@/lib/content/types";
import { breadcrumbJsonLd, buildMetadata, JsonLd } from "@/lib/seo";
import { SITE } from "@/lib/site";

/**
 * Project case study (v2 §7.3 template). Confidential projects render a
 * restriction banner instead of withheld content. Sections whose content
 * is pending owner approval render a branded pending note (PH-05/PH-06) —
 * never invented text.
 */

export async function generateStaticParams() {
  return (await getPublishedProjects()).map((project) => ({ slug: project.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const project = await getProjectBySlug(slug);
  if (!project) return buildMetadata({ title: "Project not found", description: "", path: `/projects/${slug}` });
  return buildMetadata({
    title: project.title,
    description: project.summary,
    path: `/projects/${project.slug}`,
  });
}

function Section({
  section,
  children,
}: {
  section: CaseStudySection;
  children?: React.ReactNode;
}) {
  return (
    <section aria-labelledby={`cs-${section.heading.replace(/\s+/g, "-").toLowerCase()}`}>
      <h2
        id={`cs-${section.heading.replace(/\s+/g, "-").toLowerCase()}`}
        className="text-h3 font-semibold uppercase tracking-[0.04em] text-foreground"
      >
        {section.heading}
      </h2>
      <div className="mt-4 flex flex-col gap-3">
        {section.paragraphs.map((paragraph) => (
          <p key={paragraph.slice(0, 40)} className="max-w-3xl leading-relaxed text-ink-muted">
            {paragraph}
          </p>
        ))}
        {section.bullets ? (
          <ul className="mt-1 flex max-w-3xl flex-col gap-2">
            {section.bullets.map((item) => (
              <li key={item} className="flex items-start gap-2.5 leading-relaxed text-ink-muted">
                <span aria-hidden="true" className="mt-2.5 size-1.5 shrink-0 rounded-none bg-foreground/60" />
                <span className="min-w-0 break-words">{item}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {children}
        {section.pending ? (
          <p className="mt-2 font-mono text-xs uppercase tracking-[0.1em] text-ink-faint">
            Documentation in preparation.
          </p>
        ) : null}
      </div>
    </section>
  );
}

export default async function ProjectCaseStudyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const project = await getProjectBySlug(slug);
  if (!project) notFound();

  const relatedProjects = (await getPublishedProjects()).filter((item) => item.slug !== project.slug);

  const cs = project.caseStudy;

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Projects", path: "/projects" },
          { name: project.title, path: `/projects/${project.slug}` },
        ])}
      />

      {/* Cover + header */}
      <section className="border-b border-border bg-bg-subtle">
        <div className="mx-auto max-w-[1200px] px-6 pt-12 max-[380px]:px-4">
          <Link
            href="/projects"
            className="inline-flex min-h-11 items-center gap-2 rounded-none px-2 font-mono text-xs font-medium uppercase tracking-[0.12em] text-ink-muted outline-none transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            All projects
          </Link>
        </div>
        <div className="mx-auto max-w-[1200px] px-6 py-8 max-[380px]:px-4">
          {project.coverImage && !project.confidential ? (
            <div className="relative aspect-video max-h-[460px] w-full overflow-hidden rounded-none border border-border bg-card">
              <Image
                src={project.coverImage}
                alt={project.title}
                fill
                priority
                sizes="(max-width: 1200px) 100vw, 1200px"
                className="object-cover object-top"
              />
            </div>
          ) : (
            <BrandedCover kind={project.cover} title={project.title} className="rounded-none border border-border" />
          )}
          <div className="mt-8 flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge label={project.category} tone="neutral" />
              {project.status ? <StatusBadge label={project.status} tone="success" /> : null}
              {project.confidential ? <StatusBadge label="Confidential" tone="warning" /> : null}
            </div>
            <h1 className="text-h1 font-semibold uppercase tracking-[0.04em] text-foreground">
              {project.title}
            </h1>
            <p className="max-w-3xl text-body-l text-ink-muted">{project.summary}</p>
          </div>
        </div>
      </section>

      {/* Confidentiality restriction banner (v2 §7.3) */}
      {project.confidential ? (
        <div className="border-b border-border bg-warning-tint" role="note">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-3 px-4 py-4 sm:px-6">
            <div className="flex min-w-[220px] flex-1 items-start gap-3">
              <Lock className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
              <p className="min-w-0 text-sm text-ink">
                <span className="font-semibold">Details are limited;</span> this is professional work
                performed for Mazagon Dock Shipbuilders Ltd. — internal documents, code, screenshots
                and sensitive implementation details are not published. Contact me to discuss this
                work.
              </p>
            </div>
            <Link
              href="/contact?type=career"
              className="inline-flex min-h-9 shrink-0 items-center rounded-none px-2 font-mono text-xs font-medium uppercase tracking-[0.1em] text-foreground underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:ml-auto"
            >
              Contact me →
            </Link>
          </div>
        </div>
      ) : null}

      {/* Case study body */}
      <div className="mx-auto max-w-[1200px] px-6 py-16 max-[380px]:px-4 lg:py-20">
        <div className="flex flex-col gap-12">
          {/* Overview */}
          <section aria-labelledby="cs-overview">
            <h2 id="cs-overview" className="text-h3 font-semibold uppercase tracking-[0.04em] text-foreground">
              Overview
            </h2>
            <div className="mt-4 flex flex-col gap-3">
              {cs.overview.map((paragraph) => (
                <p key={paragraph.slice(0, 40)} className="max-w-3xl leading-relaxed text-ink-muted">
                  {paragraph}
                </p>
              ))}
            </div>
          </section>

          <Section section={cs.problem} />
          <Section section={cs.objectives} />
          <Section section={cs.approach} />

          {/* Technology table (v2 §7.3 §6) */}
          <section aria-labelledby="cs-technology">
            <h2 id="cs-technology" className="text-h3 font-semibold uppercase tracking-[0.04em] text-foreground">
              Technology stack
            </h2>
            <div className="mt-4 overflow-x-auto rounded-none border border-border">
              <table className="w-full border-collapse text-left text-sm sm:min-w-125">
                <thead>
                  <tr className="border-b border-border bg-bg-subtle">
                    <th scope="col" className="px-4 py-3 font-mono text-xs font-semibold uppercase tracking-[0.1em] text-foreground">
                      Area
                    </th>
                    <th scope="col" className="px-4 py-3 font-mono text-xs font-semibold uppercase tracking-[0.1em] text-foreground">
                      Technologies
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {cs.technology.map((row) => (
                    <tr key={row.area} className="border-b border-border last:border-b-0">
                      <th scope="row" className="break-words px-4 py-3 align-top font-medium text-foreground">
                        {row.area}
                      </th>
                      <td className="break-words px-4 py-3 text-ink-muted">{row.items}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {cs.workflow ? <Section section={{ heading: "Implementation workflow", paragraphs: [], bullets: cs.workflow }} /> : null}

          <Section section={cs.challenges} />
          <Section section={cs.results} />

          {project.gallery && project.gallery.length > 0 && !project.confidential ? (
            <section aria-labelledby="cs-gallery">
              <h2 id="cs-gallery" className="text-h3 font-semibold uppercase tracking-[0.04em] text-foreground">
                Screenshots
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2">
                {project.gallery.map((item) => (
                  <figure
                    key={item.src}
                    className="min-w-0 overflow-hidden rounded-none border border-border bg-card"
                  >
                    <div className="relative aspect-video w-full bg-bg-subtle">
                      <Image
                        src={item.src}
                        alt={item.alt}
                        fill
                        sizes="(max-width: 768px) 100vw, 580px"
                        className="object-cover object-top"
                      />
                    </div>
                    {item.caption ? (
                      <figcaption className="border-t border-border px-4 py-3 font-mono text-xs text-ink-muted">
                        {item.caption}
                      </figcaption>
                    ) : null}
                  </figure>
                ))}
              </div>
            </section>
          ) : null}

          {/* Links — rendered only when owner-approved links exist (PH-08) */}
          {project.liveEmbedUrl && !project.confidential ? (
            <section aria-labelledby="cs-live-preview">
              <h2 id="cs-live-preview" className="text-h3 font-semibold uppercase tracking-[0.04em] text-foreground">
                Live Preview
              </h2>
              <p className="mt-2 text-sm text-ink-muted">
                Interactive preview of the live storefront. If your browser blocks the frame, use{" "}
                <span className="font-medium text-foreground">Open</span> to view it directly.
              </p>
              <div className="mt-4">
                <LivePreviewEmbed url={project.liveEmbedUrl} title={project.title} />
              </div>
            </section>
          ) : null}

          {cs.links && cs.links.length > 0 ? (
            <section aria-labelledby="cs-links">
              <h2 id="cs-links" className="text-h3 font-semibold uppercase tracking-[0.04em] text-foreground">
                Links
              </h2>
              <div className="mt-4 flex flex-wrap gap-3">
                {cs.links.map((link) => (
                  <Button key={link.href} variant="outline" asChild className="h-auto min-h-11 max-w-full whitespace-normal rounded-none px-5 py-2.5 text-center font-mono text-xs uppercase tracking-[0.12em]">
                    <a href={link.href} target="_blank" rel="noopener noreferrer">
                      {link.label}
                      <ExternalLink className="size-4" aria-hidden="true" />
                    </a>
                  </Button>
                ))}
              </div>
            </section>
          ) : null}

          {/* Technology chips + related projects */}
          <section aria-labelledby="cs-tech-chips">
            <h2 id="cs-tech-chips" className="text-h3 font-semibold uppercase tracking-[0.04em] text-foreground">
              Technologies used
            </h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {project.technologies.map((tech) => (
                <Chip key={tech} label={tech} />
              ))}
            </div>
          </section>

          {relatedProjects.length > 1 ? (
            <section aria-labelledby="cs-related">
              <h2 id="cs-related" className="text-h3 font-semibold uppercase tracking-[0.04em] text-foreground">
                Related projects
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2">
                {relatedProjects.filter((item) => item.slug !== project.slug).map((item) => (
                  <Link
                    key={item.slug}
                    href={`/projects/${item.slug}`}
                    className="group flex min-w-0 flex-col gap-2 rounded-none border border-border bg-card p-5 outline-none transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-foreground/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:p-6"
                  >
                    <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
                      {item.category}
                    </p>
                    <h3 className="break-words font-heading text-h4 font-semibold uppercase tracking-[0.03em] text-foreground">
                      {item.title}
                    </h3>
                    <p className="line-clamp-2 text-sm leading-relaxed text-ink-muted">{item.summary}</p>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          <p className="border-t border-border pt-6 text-sm text-ink-muted">
            Questions about this project? Reach me at{" "}
            <a
              href={`mailto:${SITE.email}`}
              className="font-medium text-foreground underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              {SITE.email}
            </a>
            .
          </p>
        </div>
      </div>
    </>
  );
}
