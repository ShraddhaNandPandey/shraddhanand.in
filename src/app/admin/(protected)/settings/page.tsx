import { guardAdminPage } from "@/lib/admin/page-guard";
import type { Metadata } from "next";
import { db } from "@/lib/adapters/db";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { ConfigForm, type ConfigField } from "@/components/admin/ConfigForm";
import { saveSettingsAction } from "@/server/actions/settings";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

/** General settings (v2 §9.2 #21) — safe application-level controls. */
export default async function AdminSettingsPage() {
  const pageGuard = await guardAdminPage();
  if ("screen" in pageGuard) return pageGuard.screen;
  const settings = await db.siteSettings.findUnique({ where: { id: "site" } });
  if (!settings) {
    return (
      <>
        <AdminPageHeader title="Settings" />
        <p className="rounded-lg border border-border bg-card p-4 text-sm text-ink-muted">Settings row missing — re-run the seed.</p>
      </>
    );
  }

  const fields: ConfigField[] = [
    { name: "siteName", label: "Website name", type: "text", group: "Identity", required: true, maxLength: 80 },
    { name: "contactEmail", label: "Contact email (inquiry notifications)", type: "text", group: "Identity", required: true, maxLength: 254 },
    { name: "copyright", label: "Copyright line", type: "text", group: "Identity", required: true, maxLength: 160 },
    { name: "contactFormEnabled", label: "Contact form enabled", type: "switch", group: "Toggles", help: "When off, the public form shows a clear “currently unavailable” notice — submissions are rejected with 503." },
    { name: "analyticsEnabled", label: "Analytics collection enabled", type: "switch", group: "Toggles", help: "Privacy-conscious first-party page views only. When off, collection stops and the API rejects events." },
    { name: "maintenanceMode", label: "Maintenance mode", type: "switch", group: "Toggles", help: "Public pages show the branded maintenance notice; the admin panel stays reachable." },
  ];

  return (
    <>
      <AdminPageHeader
        title="General settings"
        description="Site identity, contact routing and operational toggles. Security-sensitive operations (password, sessions, audit log) live in the Security module."
      />
      <ConfigForm
        fields={fields}
        initial={{
          siteName: settings.siteName,
          contactEmail: settings.contactEmail,
          copyright: settings.copyright,
          contactFormEnabled: settings.contactFormEnabled,
          analyticsEnabled: settings.analyticsEnabled,
          maintenanceMode: settings.maintenanceMode,
        }}
        save={saveSettingsAction}
      />
    </>
  );
}
