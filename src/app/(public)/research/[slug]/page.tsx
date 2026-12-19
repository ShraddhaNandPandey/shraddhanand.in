import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BrandedCover } from "@/components/public/BrandedCover";
import { StatusBadge } from "@/components/public/StatusBadge";
import { getResearchBySlug, getPublishedResearch } from "@/lib/content-db";
import { breadcrumbJsonLd, buildMetadata, JsonLd, SITE_URL } from "@/lib/seo";

/**
 * Research detail (v2 §7.4): overview and the verified areas of work.
 * Objectives, methodology, results and limitations render as honest
 * pending states (PH-07) until owner-approved material exists. No
 * experimental results or publication status are invented.
 */

export async function generateStaticParams() {
  return (await getPublishedResearch()).map((entry) => ({ slug: entry.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const entry = await getResearchBySlug(slug);
  if (!entry) return buildMetadata({ title: "Research not found", description: "", path: `/research/${slug}` });
  return buildMetadata({
    title: entry.title,
    description: entry.summary,
    path: `/research/${entry.slug}`,
  });
}

function OptionalSection({
  id,
  heading,
  text,
}: {
  id: string;
  heading: string;
  text?: string;
}) {
  if (!text) return null;
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-h3 font-semibold uppercase tracking-[0.04em] text-foreground">
        {heading}
      </h2>
      <p className="mt-4 max-w-3xl leading-relaxed text-ink-muted">{text}</p>
    </section>
  );
}

export default async function ResearchDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const entry = await getResearchBySlug(slug);
  if (!entry) notFound();

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Research", path: "/research" },
          { name: entry.title, path: `/research/${entry.slug}` },
        ])}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: entry.title,
          author: { "@type": "Person", name: "Shraddha Nand Pandey", url: SITE_URL },
          url: `${SITE_URL}/research/${entry.slug}`,
          description: entry.summary,
        }}
      />

      <section className="border-b border-border bg-bg-subtle">
        <div className="mx-auto max-w-[1200px] px-6 pt-12 max-[380px]:px-4">
          <Link
            href="/research"
            className="inline-flex min-h-11 items-center gap-2 rounded-none px-2 font-mono text-xs font-medium uppercase tracking-[0.12em] text-ink-muted outline-none transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            All research
          </Link>
        </div>
        <div className="mx-auto max-w-[1200px] px-6 py-8 max-[380px]:px-4">
          <BrandedCover kind={entry.cover} title={entry.title} className="rounded-none border border-border" />
          <div className="mt-8 flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge label={entry.publicationLabel} tone="muted" />
              {entry.categories.map((category) => (
                <StatusBadge key={category} label={category} tone="neutral" />
              ))}
            </div>
            <h1 className="text-h1 font-semibold uppercase tracking-[0.04em] text-foreground">
              {entry.title}
            </h1>
            <p className="max-w-3xl text-body-l text-ink-muted">{entry.summary}</p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1200px] px-6 py-16 max-[380px]:px-4 lg:py-20">
        <div className="flex flex-col gap-12">
          <section aria-labelledby="rs-overview">
            <h2 id="rs-overview" className="text-h3 font-semibold uppercase tracking-[0.04em] text-foreground">
              Overview
            </h2>
            <div className="mt-4 flex flex-col gap-3">
              {entry.detail.overview.map((paragraph) => (
                <p key={paragraph.slice(0, 40)} className="max-w-3xl leading-relaxed text-ink-muted">
                  {paragraph}
                </p>
              ))}
            </div>
          </section>

          <section aria-labelledby="rs-areas">
            <h2 id="rs-areas" className="text-h3 font-semibold uppercase tracking-[0.04em] text-foreground">
              Areas of work
            </h2>
            <ul className="mt-4 flex max-w-3xl flex-wrap gap-2">
              {entry.areas.map((area) => (
                <li
                  key={area}
                  className="inline-flex items-center rounded-[2px] border border-border bg-bg-subtle px-3 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-foreground"
                >
                  {area}
                </li>
              ))}
            </ul>
          </section>

          <OptionalSection id="rs-objectives" heading="Research objectives" text={entry.detail.objectives?.text} />
          <OptionalSection id="rs-methodology" heading="Methodology" text={entry.detail.methodology?.text} />
          <OptionalSection id="rs-results" heading="Results" text={entry.detail.results?.text} />
          <OptionalSection id="rs-limitations" heading="Limitations" text={entry.detail.limitations?.text} />
        </div>
      </div>
    </>
  );
}
