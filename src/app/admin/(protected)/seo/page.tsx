import { guardAdminPage } from "@/lib/admin/page-guard";
import type { Metadata } from "next";
import { db } from "@/lib/adapters/db";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { ConfigForm, type ConfigField } from "@/components/admin/ConfigForm";
import { saveSeoAction } from "@/server/actions/settings";
import { fromJson } from "@/lib/serialize";

export const metadata: Metadata = { title: "SEO" };
export const dynamic = "force-dynamic";

const PUBLIC_ROUTES = [
  { path: "/", label: "Homepage" },
  { path: "/about", label: "About" },
  { path: "/projects", label: "Projects" },
  { path: "/research", label: "Research" },
  { path: "/experience", label: "Experience" },
  { path: "/blog", label: "Blog" },
  { path: "/resume", label: "Resume" },
  { path: "/services", label: "Services" },
  { path: "/contact", label: "Contact" },
  { path: "/ai-assistant", label: "AI assistant" },
];

/**
 * SEO module (v2 §9.2 #17) — global description plus per-route metadata
 * overrides and sitemap visibility. Canonical URLs always derive from the
 * configured origin (NEXT_PUBLIC_SITE_URL) — never from request headers
 * (AD-05); the module validates nothing into that rule.
 */
export default async function AdminSeoPage() {
  const pageGuard = await guardAdminPage();
  if ("screen" in pageGuard) return pageGuard.screen;
  const settings = await db.siteSettings.findUnique({ where: { id: "site" } });
  if (!settings) {
    return (
      <>
        <AdminPageHeader title="SEO" />
        <p className="rounded-lg border border-border bg-card p-4 text-sm text-ink-muted">Settings row missing — re-run the seed.</p>
      </>
    );
  }

  const overrides = fromJson<Record<string, { title?: string; description?: string; sitemap?: boolean }>>(settings.seoOverridesJson, {});
  const overrideLines = Object.entries(overrides).map(([route, value]) =>
    [route, value.title ?? "", value.description ?? "", value.sitemap === false ? "no" : "yes"].join(" | ")
  );

  const fields: ConfigField[] = [
    { name: "siteDescription", label: "Global site description", type: "textarea", group: "Global", required: true, maxLength: 300, fullWidth: true, help: "Used as the fallback meta description and in the WebSite JSON-LD." },
    { name: "sitemapEnabled", label: "Sitemap enabled", type: "switch", group: "Global", help: "When off, /sitemap.xml returns an empty channel and robots.txt omits the sitemap link." },
    { name: "overrides", label: "Per-route overrides", type: "lines", group: "Per-route metadata", fullWidth: true, help: `One per line: /route | custom title | custom description | yes/no (sitemap). Leave parts empty to keep defaults. Routes: ${PUBLIC_ROUTES.map((r) => r.path).join(", ")}` },
  ];

  return (
    <>
      <AdminPageHeader
        title="SEO settings"
        description="Route titles/descriptions and sitemap visibility. Canonicals and OG URLs always come from the configured origin — they are never derived from request headers."
      />
      <ConfigForm
        fields={fields}
        initial={{ siteDescription: settings.siteDescription, sitemapEnabled: settings.sitemapEnabled, overrides: overrideLines }}
        save={saveSeoAction}
      />
    </>
  );
}
