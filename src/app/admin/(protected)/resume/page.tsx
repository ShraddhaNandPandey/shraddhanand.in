import { guardAdminPage } from "@/lib/admin/page-guard";
import type { Metadata } from "next";
import { db } from "@/lib/adapters/db";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { ResumeManager, type ResumeRow } from "@/components/admin/ResumeManager";

export const metadata: Metadata = { title: "Resume" };
export const dynamic = "force-dynamic";

/** Resume management (v2 §9.2 #13) — versions, activation, PH-02 awareness. */
export default async function AdminResumePage() {
  const pageGuard = await guardAdminPage();
  if ("screen" in pageGuard) return pageGuard.screen;
  const versions = await db.resumeVersion.findMany({ orderBy: { createdAt: "desc" } });

  const rows: ResumeRow[] = versions.map((version) => ({
    id: version.id,
    fileName: version.fileName,
    originalName: version.originalName,
    sizeKB: Math.max(1, Math.round(version.sizeBytes / 1024)),
    createdAt: version.createdAt.toLocaleDateString("en-GB", { month: "short", day: "numeric", year: "numeric" }),
    isActive: version.isActive,
    downloadUrl: `/api/media/${version.storageKey}`,
  }));

  return (
    <>
      <AdminPageHeader
        title="Resume management"
        description="Upload, replace and activate resume versions. The public /resume page links to the ACTIVE version only; with no active version the public PDF actions stay disabled (PH-02) — never a fabricated PDF."
      />
      <ResumeManager rows={rows} />
    </>
  );
}
