import { guardAdminPage } from "@/lib/admin/page-guard";
import type { Metadata } from "next";
import { db } from "@/lib/adapters/db";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { ConfigForm, type ConfigField } from "@/components/admin/ConfigForm";
import { saveAvailabilityAction } from "@/server/actions/settings";

export const metadata: Metadata = { title: "Availability" };
export const dynamic = "force-dynamic";

/**
 * Availability module (v2 §9.2 #19) — two INDEPENDENT controls with editable
 * display labels; changes reflect live across the website.
 */
export default async function AdminAvailabilityPage() {
  const pageGuard = await guardAdminPage();
  if ("screen" in pageGuard) return pageGuard.screen;
  const profile = await db.profile.findUnique({ where: { id: "profile" } });
  if (!profile) {
    return (
      <>
        <AdminPageHeader title="Availability" />
        <p className="rounded-lg border border-border bg-card p-4 text-sm text-ink-muted">Profile row missing — re-run the seed.</p>
      </>
    );
  }

  const fields: ConfigField[] = [
    {
      name: "employmentStatus", label: "Employment status", type: "select", group: "Employment", required: true,
      options: [
        { value: "actively_seeking", label: "Actively seeking opportunities" },
        { value: "open_to_opportunities", label: "Open to opportunities" },
        { value: "not_currently_looking", label: "Not currently looking" },
      ],
    },
    { name: "employmentLabel", label: "Employment display label", type: "text", group: "Employment", required: true, maxLength: 80, help: "The exact wording shown in the public availability pill." },
    {
      name: "freelanceStatus", label: "Freelance status", type: "select", group: "Freelance", required: true,
      options: [
        { value: "available", label: "Available" },
        { value: "limited", label: "Limited availability" },
        { value: "unavailable", label: "Unavailable" },
      ],
    },
    { name: "freelanceLabel", label: "Freelance display label", type: "text", group: "Freelance", required: true, maxLength: 80, help: "The exact wording shown in the public availability pill." },
  ];

  return (
    <>
      <AdminPageHeader
        title="Availability"
        description="Employment and freelance availability are independent settings. Both reflect live on the homepage, About, Services and Contact pages the moment you save. Quick-toggles in the topbar set the standard wording; this module manages exact labels."
      />
      <ConfigForm
        fields={fields}
        initial={{
          employmentStatus: profile.employmentStatus,
          employmentLabel: profile.employmentLabel,
          freelanceStatus: profile.freelanceStatus,
          freelanceLabel: profile.freelanceLabel,
        }}
        save={saveAvailabilityAction}
      />
    </>
  );
}
