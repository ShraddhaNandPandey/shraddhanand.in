import type { Metadata } from "next";
import { SITE } from "@/lib/site";

/**
 * SEO helpers (v2 §12, Phase 2 authorization §14).
 *
 * Canonical URL strategy: the origin comes EXCLUSIVELY from the configured
 * environment (`NEXT_PUBLIC_SITE_URL`). Request headers (Host,
 * X-Forwarded-Host, X-Forwarded-Proto) are never read for canonical URLs,
 * redirects or absolute links — per AD-05 R2 final, unvalidated host headers
 * are never trusted. The sandbox fallback is a placeholder registered as
 * PH-11 in PROJECT-PLACEHOLDERS.md and is replaced at deployment time.
 */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export function absoluteUrl(path: string): string {
  return new URL(path, SITE_URL).toString();
}

/**
 * Route metadata builder — canonical path + Open Graph, resolved against
 * the configured origin only. og.image is omitted until the shared OG
 * template ships in Phase 6 (PH-17 / PH-11).
 */
export function buildMetadata({
  title,
  description,
  path,
  type = "website",
}: {
  title: string | { absolute: string };
  description: string;
  path: string;
  type?: "website" | "article" | "profile";
}): Metadata {
  // Normalize the title to a plain string for OG/Twitter (an absolute-title
  // object would stringify as "[object Object]").
  const plainTitle = typeof title === "string" ? title : title.absolute;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: plainTitle,
      description,
      url: absoluteUrl(path),
      siteName: SITE.brandName,
      type,
      locale: "en_US",
    },
    twitter: {
      // summary_large_image: the Phase 6 opengraph-image file convention
      // supplies the 1200×630 brand card; platforms fall back to og:image
      // when twitter:image is unset.
      card: "summary_large_image",
      title: plainTitle,
      description,
    },
  };
}

/**
 * CMS-aware route metadata — applies the per-route overrides configured in
 * the SEO module (title/description). Canonical origin rules are unchanged
 * (configured env only, AD-05).
 */
export async function routeMetadata(input: {
  title: string | { absolute: string };
  description: string;
  path: string;
  type?: "website" | "article" | "profile";
}): Promise<Metadata> {
  const base = buildMetadata(input);
  try {
    const { getSeoSettings } = await import("@/lib/content-db");
    const settings = await getSeoSettings();
    const override = settings.overrides[input.path];
    if (!override) return base;
    const plainTitle = typeof input.title === "string" ? input.title : input.title.absolute;
    const resolvedTitle = override.title
      ? override.title
      : typeof input.title === "string"
        ? input.title
        : { absolute: input.title.absolute };
    const ogTitle = override.title ?? plainTitle;
    const description = override.description ?? input.description;
    return {
      ...base,
      title: resolvedTitle,
      description,
      openGraph: { ...base.openGraph, title: ogTitle, description },
      twitter: { ...base.twitter, title: ogTitle, description },
    };
  } catch {
    return base;
  }
}

/* ------------------------------------------------------------------ */
/* JSON-LD (v2 §12) — structured data built from config + Fact Freeze  */
/* ------------------------------------------------------------------ */

export function personJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: SITE.legalName,
    alternateName: SITE.brandName,
    jobTitle: "AI Engineer",
    description: SITE.intro,
    email: `mailto:${SITE.email}`,
    url: SITE_URL,
    sameAs: [SITE.linkedin],
    worksFor: {
      "@type": "Organization",
      name: "Mazagon Dock Shipbuilders Ltd.",
    },
    alumniOf: {
      "@type": "CollegeOrUniversity",
      name: "Maulana Abul Kalam Azad University of Technology (MAKAUT)",
    },
    knowsAbout: [
      "Large Language Models",
      "Retrieval-Augmented Generation",
      "Document Intelligence",
      "OCR",
      "Python",
      "FastAPI",
      "React",
      "Next.js",
    ],
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE.brandName,
    alternateName: SITE.legalName,
    url: SITE_URL,
    description: SITE.intro,
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

/** JSON-LD script tag for server components. */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      // Structured data is built from typed config, not user input.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
