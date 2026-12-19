import { guardAdminPage } from "@/lib/admin/page-guard";
import type { Metadata } from "next";
import { db } from "@/lib/adapters/db";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { ConfigForm, type ConfigField } from "@/components/admin/ConfigForm";
import { saveProfileAction } from "@/server/actions/settings";
import { fromJson } from "@/lib/serialize";

export const metadata: Metadata = { title: "Profile" };
export const dynamic = "force-dynamic";

/**
 * Profile module (v2 §9.2 #2) — professional identity, biography, contact
 * and social links. Profile image management (PH-01) is handled in the
 * Media module; this form manages the identity data.
 */
export default async function AdminProfilePage() {
  const pageGuard = await guardAdminPage();
  if ("screen" in pageGuard) return pageGuard.screen;
  const profile = await db.profile.findUnique({ where: { id: "profile" } });
  if (!profile) {
    return (
      <>
        <AdminPageHeader title="Profile" />
        <p className="rounded-lg border border-border bg-card p-4 text-sm text-ink-muted">
          The profile row is missing — re-run <code>bun scripts/seed.ts</code> to restore the Fact Freeze seed.
        </p>
      </>
    );
  }

  const socialLinks = fromJson<{ label: string; href: string }[]>(profile.socialLinksJson, [])
    .map((link) => `${link.label} | ${link.href}`);

  const fields: ConfigField[] = [
    { name: "brandName", label: "Brand name", type: "text", group: "Identity", required: true, maxLength: 80 },
    { name: "professionalName", label: "Professional name", type: "text", group: "Identity", required: true, maxLength: 120 },
    { name: "identityLine", label: "Identity line", type: "text", group: "Identity", required: true, maxLength: 160, help: "e.g. AI Engineer | Researcher | Software Developer" },
    { name: "tagline", label: "Hero tagline (H1)", type: "text", group: "Identity", required: true, maxLength: 200, fullWidth: true },
    { name: "intro", label: "Intro paragraph", type: "textarea", group: "Identity", required: true, maxLength: 600, fullWidth: true },
    { name: "bioTwoLine", label: "Short bio (footer/meta)", type: "textarea", group: "Identity", maxLength: 300, fullWidth: true },
    { name: "bioParagraphs", label: "Biography paragraphs", type: "lines", group: "Biography", fullWidth: true, help: "One paragraph per line." },
    { name: "email", label: "Public contact email", type: "text", group: "Contact", required: true, maxLength: 254 },
    { name: "linkedinUrl", label: "LinkedIn URL", type: "text", group: "Contact", maxLength: 300 },
    { name: "githubUrl", label: "GitHub URL", type: "text", group: "Contact", maxLength: 300, help: "Leave empty while PH-08 is unconfirmed — GitHub appears nowhere on the public site." },
    { name: "location", label: "Location", type: "text", group: "Contact", maxLength: 120 },
    { name: "socialLinks", label: "Additional social links", type: "lines", group: "Contact", fullWidth: true, help: "One per line: Label | https://…" },
  ];

  return (
    <>
      <AdminPageHeader
        title="Profile"
        description="Professional identity, biography and contact links used across the public site. The profile photograph (PH-01) stays a branded monogram until a real photo is supplied — faces are never generated."
      />
      <ConfigForm
        fields={fields}
        initial={{
          brandName: profile.brandName,
          professionalName: profile.professionalName,
          identityLine: profile.identityLine,
          tagline: profile.tagline,
          intro: profile.intro,
          bioTwoLine: profile.bioTwoLine,
          bioParagraphs: fromJson<string[]>(profile.bioParagraphsJson, []),
          email: profile.email,
          linkedinUrl: profile.linkedinUrl ?? "",
          githubUrl: profile.githubUrl ?? "",
          location: profile.location ?? "",
          socialLinks,
        }}
        save={saveProfileAction}
      />
    </>
  );
}
