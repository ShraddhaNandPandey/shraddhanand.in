import type { Metadata } from "next";
import { ResearchExplorer } from "@/components/public/ResearchExplorer";
import { getPublishedResearch } from "@/lib/content-db";
import { breadcrumbJsonLd, buildMetadata, JsonLd } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Research",
  description:
    "Independent research by Shraddha Nand Pandey — pattern recognition, spectral matching and AI experimentation. Independent work is labelled honestly; no invented publication status.",
  path: "/research",
});

/**
 * Research portal (v2 §7.4): clean technical listing with URL-synced
 * status/category filters (?status=, ?category=). Independent experiments
 * are visibly distinguished from formal publications.
 */
export default async function ResearchPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; category?: string }>;
}) {
  const RESEARCH = await getPublishedResearch();
  const params = await searchParams;

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Research", path: "/research" },
        ])}
      />
      <section className="bg-background" aria-label="Research listing">
        <div className="mx-auto max-w-[1200px] px-6 py-8 max-[380px]:px-4 lg:py-10">
          <ResearchExplorer
            entries={RESEARCH}
            initialStatus={params.status ?? null}
            initialCategory={params.category ?? null}
          />
        </div>
      </section>
    </>
  );
}
