import type { Metadata } from "next";
import Link from "next/link";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { LearningForm } from "@/components/admin/LearningForm";
import { Button } from "@/components/ui/button";
import { guardAdminPage } from "@/lib/admin/page-guard";

export const metadata: Metadata = { title: "New Learning Entry" };
export const dynamic = "force-dynamic";

export default async function AdminLearningNewPage() {
  const pageGuard = await guardAdminPage();
  if ("screen" in pageGuard) return pageGuard.screen;

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        title="Log Daily Learning"
        description="Write down today's concept in simple, plain language anyone can understand."
        actions={
          <Button variant="outline" asChild className="h-9 rounded-none font-mono text-xs">
            <Link href="/admin/learning">Back to list</Link>
          </Button>
        }
      />
      <LearningForm />
    </div>
  );
}
