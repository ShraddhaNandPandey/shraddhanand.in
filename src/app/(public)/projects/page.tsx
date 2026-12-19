import type { Metadata } from "next";
import { ProjectsExplorer } from "@/components/public/ProjectsExplorer";
import { getPublishedProjects } from "@/lib/content-db";
import { breadcrumbJsonLd, buildMetadata, JsonLd } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Projects",
  description:
    "Selected projects by Shraddha Nand Pandey — enterprise RAG systems, document intelligence and full-stack web applications. Real work only, with confidentiality respected.",
  path: "/projects",
});

/**
 * Projects gallery (v2 §7.3): re-engineered aerospace dossier showcase with
 * smart category filtering, search, layout switching, and URL-synced params.
 */
export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string }>;
}) {
  const PROJECTS = await getPublishedProjects();
  const params = await searchParams;
  const category = params.category ?? null;
  const query = params.q ?? "";

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Projects", path: "/projects" },
        ])}
      />
      <section className="bg-background" aria-label="Project gallery">
        <div className="mx-auto max-w-[1200px] px-6 py-8 max-[380px]:px-4 lg:py-10">
          <ProjectsExplorer
            projects={PROJECTS}
            initialCategory={category}
            initialQuery={query}
          />
        </div>
      </section>
    </>
  );
}
