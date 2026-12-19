import type { MetadataRoute } from "next";
import { getPublishedProjects, getPublishedResearch, getSeoSettings } from "@/lib/content-db";
import { ANONYMOUS_LEARNING_VIEWER } from "@/lib/learning-access";
import { getPublishedLearningFeed } from "@/lib/learning-db";
import { absoluteUrl } from "@/lib/seo";

/**
 * Sitemap (v2 §6.2) — public routes plus CMS-managed slugs, resolved against
 * the configured origin only (AD-05). Route-level sitemap visibility is
 * admin-controlled (SEO module); when the sitemap is disabled the channel
 * comes back empty.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [settings, projects, research, learningFeed] = await Promise.all([
    getSeoSettings(),
    getPublishedProjects(),
    getPublishedResearch(),
    getPublishedLearningFeed(ANONYMOUS_LEARNING_VIEWER),
  ]);
  if (!settings.sitemapEnabled) return [];

  const routes = [
    "",
    "/about",
    "/projects",
    "/research",
    "/experience",
    "/learning",
    "/resume",
    "/services",
    "/contact",
    "/privacy-policy",
    "/terms",
  ].filter((route) => settings.overrides[route || "/"]?.sitemap !== false);

  const entries: MetadataRoute.Sitemap = routes.map((route) => ({
    url: absoluteUrl(route),
    lastModified: new Date(),
    changeFrequency: route === "" ? "weekly" : "monthly",
    priority: route === "" ? 1 : route === "/projects" || route === "/about" || route === "/experience" ? 0.8 : 0.6,
  }));

  for (const project of projects) {
    entries.push({ url: absoluteUrl(`/projects/${project.slug}`), lastModified: new Date(), changeFrequency: "monthly", priority: 0.7 });
  }
  for (const entry of research) {
    entries.push({ url: absoluteUrl(`/research/${entry.slug}`), lastModified: new Date(), changeFrequency: "monthly", priority: 0.7 });
  }
  for (const note of learningFeed.entries) {
    entries.push({ url: absoluteUrl(`/learning/${note.slug}`), lastModified: new Date(note.date), changeFrequency: "weekly", priority: 0.65 });
  }
  return entries;
}
