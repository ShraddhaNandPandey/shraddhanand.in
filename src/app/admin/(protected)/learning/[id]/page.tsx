import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { LearningForm } from "@/components/admin/LearningForm";
import { Button } from "@/components/ui/button";
import { guardAdminPage } from "@/lib/admin/page-guard";
import { getLearningEntryByIdAdmin } from "@/lib/learning-db";

export const metadata: Metadata = { title: "Edit Learning Entry" };
export const dynamic = "force-dynamic";

export default async function AdminLearningEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const pageGuard = await guardAdminPage();
  if ("screen" in pageGuard) return pageGuard.screen;

  const { id } = await params;
  const entry = await getLearningEntryByIdAdmin(id);
  if (!entry) notFound();

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        title={`Edit: ${entry.title}`}
        description={`Logged on ${entry.date} · Slug: /learning/${entry.slug}`}
        actions={
          <Button variant="outline" asChild className="h-9 rounded-none font-mono text-xs">
            <Link href="/admin/learning">Back to list</Link>
          </Button>
        }
      />
      <LearningForm initial={entry} />
    </div>
  );
}
