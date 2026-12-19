import { guardAdminPage } from "@/lib/admin/page-guard";
import type { Metadata } from "next";
import { db } from "@/lib/adapters/db";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { HomepageSectionsEditor, type HomeSectionRow } from "@/components/admin/HomepageSectionsEditor";
import { fromJson } from "@/lib/serialize";

export const metadata: Metadata = { title: "Homepage" };
export const dynamic = "force-dynamic";

/** Homepage module (v2 §9.2 #3). */
export default async function AdminHomepagePage() {
  const pageGuard = await guardAdminPage();
  if ("screen" in pageGuard) return pageGuard.screen;
  const sections = await db.homeSection.findMany({ orderBy: { sortOrder: "asc" } });
  const rows: HomeSectionRow[] = sections.map((section) => ({
    id: section.id,
    key: section.key,
    title: section.title,
    description: section.description ?? "",
    isEnabled: section.isEnabled,
    config: fromJson<Record<string, unknown>>(section.configJson, {}),
    isProjects: section.key === "projects",
    isResearch: section.key === "research",
  }));

  return (
    <>
      <AdminPageHeader
        title="Homepage sections"
        description="Enable or disable sections, reorder them and edit their titles and descriptions. Disabled sections are removed from the public homepage immediately — no empty gaps are rendered. Featured projects/research are selected in their modules."
      />
      <HomepageSectionsEditor sections={rows} />
    </>
  );
}
