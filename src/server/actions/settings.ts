"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/adapters/db";
import { requireAdmin, UnauthorizedError } from "@/lib/adapters/auth";
import { writeAudit } from "@/lib/admin/audit";
import { fromJson, toJson } from "@/lib/serialize";
import { SOURCE_TYPES, reindexSources, scheduleReindex, type SourceType } from "@/lib/ai/ingest";

export type SaveResult = { ok: boolean; error?: string };

function revalidatePublic(paths: string[]): void {
  revalidatePath("/", "layout");
  for (const path of paths) revalidatePath(path);
}

async function guard(): Promise<{ admin: Awaited<ReturnType<typeof requireAdmin>>; request: Request } | SaveResult> {
  try {
    const admin = await requireAdmin();
    const h = await headers();
    return { admin, request: new Request("http://internal.local/", { headers: h }) };
  } catch (error) {
    if (error instanceof UnauthorizedError) return { ok: false, error: "Your session has expired. Please sign in again." };
    throw error;
  }
}

/* -------------------------------- Profile -------------------------------- */

const profileSchema = z.object({
  brandName: z.string().trim().min(1).max(80),
  professionalName: z.string().trim().min(1).max(120),
  identityLine: z.string().trim().min(1).max(160),
  tagline: z.string().trim().min(1).max(200),
  intro: z.string().trim().min(1).max(600),
  bioTwoLine: z.string().trim().max(300),
  bioParagraphs: z.array(z.string().max(2000)).max(20),
  email: z.string().trim().email().max(254),
  linkedinUrl: z.string().trim().url().max(300).optional().or(z.literal("")),
  githubUrl: z.string().trim().url().max(300).optional().or(z.literal("")),
  location: z.string().trim().max(120).optional().or(z.literal("")),
  socialLinks: z.array(z.string().max(200)).max(10),
});

export async function saveProfileAction(values: Record<string, unknown>): Promise<SaveResult> {
  const guarded = await guard();
  if (!("admin" in guarded)) return guarded;

  const parsed = profileSchema.safeParse(values);
  if (!parsed.success) {
    return { ok: false, error: `Validation failed: ${parsed.error.issues[0]?.path.join(".")} — check the fields.` };
  }
  const data = parsed.data;
  await db.profile.update({
    where: { id: "profile" },
    data: {
      brandName: data.brandName,
      professionalName: data.professionalName,
      identityLine: data.identityLine,
      tagline: data.tagline,
      intro: data.intro,
      bioTwoLine: data.bioTwoLine,
      bioParagraphsJson: toJson(data.bioParagraphs.filter(Boolean)),
      email: data.email.toLowerCase(),
      linkedinUrl: data.linkedinUrl || null,
      githubUrl: data.githubUrl || null,
      location: data.location || null,
      socialLinksJson: toJson(data.socialLinks.filter(Boolean).map((line) => {
        const [label, href] = line.split("|").map((part) => part.trim());
        return { label: label || "Link", href: href || line };
      })),
    },
  });
  await writeAudit({
    admin: guarded.admin, action: "profile.update", entityType: "Profile", entityId: "profile",
    entityLabel: data.professionalName, metadata: { fields: Object.keys(data) },
  });
  revalidatePublic(["/", "/about", "/contact", "/resume", "/services"]);
  // Profile content feeds the assistant's identity, availability and contact
  // knowledge — re-index profile + availability after a profile change.
  scheduleReindex("profile");
  scheduleReindex("availability");
  return { ok: true };
}

/* ------------------------------- Homepage -------------------------------- */

export async function updateHomeSectionAction(
  sectionId: string,
  input: { isEnabled?: boolean; title?: string; description?: string; featuredCount?: number; featuredSlug?: string }
): Promise<SaveResult> {
  const guarded = await guard();
  if (!("admin" in guarded)) return guarded;

  const section = await db.homeSection.findUnique({ where: { id: sectionId } });
  if (!section) return { ok: false, error: "Section not found." };

  const config = fromJson<Record<string, unknown>>(section.configJson, {});
  if (typeof input.featuredCount === "number") config.featuredCount = Math.max(1, Math.min(6, input.featuredCount));
  if (input.featuredSlug !== undefined) config.featuredResearchSlug = input.featuredSlug || null;

  await db.homeSection.update({
    where: { id: sectionId },
    data: {
      ...(input.isEnabled !== undefined ? { isEnabled: input.isEnabled } : {}),
      ...(input.title !== undefined ? { title: input.title.slice(0, 120) } : {}),
      ...(input.description !== undefined ? { description: input.description.slice(0, 300) } : {}),
      configJson: toJson(config),
    },
  });
  await writeAudit({
    admin: guarded.admin, action: "homepage.section_update", entityType: "HomeSection",
    entityId: sectionId, entityLabel: section.key, metadata: { changes: Object.keys(input) },
  });
  revalidatePublic(["/"]);
  return { ok: true };
}

export async function moveHomeSectionAction(sectionId: string, direction: "up" | "down"): Promise<SaveResult> {
  const guarded = await guard();
  if (!("admin" in guarded)) return guarded;

  const sections = await db.homeSection.findMany({ orderBy: { sortOrder: "asc" } });
  const index = sections.findIndex((section) => section.id === sectionId);
  if (index < 0) return { ok: false, error: "Section not found." };
  const swapWith = direction === "up" ? index - 1 : index + 1;
  if (swapWith < 0 || swapWith >= sections.length) return { ok: true };

  const reordered = [...sections];
  [reordered[index], reordered[swapWith]] = [reordered[swapWith]!, reordered[index]!];
  let order = 0;
  for (const section of reordered) {
    await db.homeSection.update({ where: { id: section.id }, data: { sortOrder: order++ } });
  }
  await writeAudit({
    admin: guarded.admin, action: "homepage.reorder", entityType: "HomeSection",
    entityId: sectionId, entityLabel: sections[index]!.key, metadata: { direction },
  });
  revalidatePublic(["/"]);
  return { ok: true };
}

/* ------------------------------- Navigation ------------------------------ */

const navigationSchema = z.object({
  label: z.string().trim().min(1).max(60),
  href: z.string().trim().min(1).max(200),
  location: z.enum(["header", "footer-explore", "footer-services", "footer-legal"]),
  isVisible: z.boolean(),
  isExternal: z.boolean(),
});

export async function saveNavigationItemAction(itemId: string | null, values: Record<string, unknown>): Promise<SaveResult> {
  const guarded = await guard();
  if (!("admin" in guarded)) return guarded;

  const parsed = navigationSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "Validation failed — label and href are required." };
  const data = parsed.data;

  if (itemId) {
    await db.navigationItem.update({ where: { id: itemId }, data });
  } else {
    const count = await db.navigationItem.count({ where: { location: data.location } });
    await db.navigationItem.create({ data: { ...data, sortOrder: count } });
  }
  await writeAudit({
    admin: guarded.admin, action: `navigation.${itemId ? "update" : "create"}`, entityType: "NavigationItem",
    entityId: itemId, entityLabel: data.label, metadata: { location: data.location },
  });
  revalidatePublic(["/"]);
  return { ok: true };
}

export async function deleteNavigationItemAction(itemId: string): Promise<SaveResult> {
  const guarded = await guard();
  if (!("admin" in guarded)) return guarded;
  const item = await db.navigationItem.findUnique({ where: { id: itemId } });
  if (!item) return { ok: false, error: "Item not found." };
  await db.navigationItem.delete({ where: { id: itemId } });
  await writeAudit({
    admin: guarded.admin, action: "navigation.delete", entityType: "NavigationItem",
    entityId: itemId, entityLabel: item.label, metadata: { location: item.location },
  });
  revalidatePublic(["/"]);
  return { ok: true };
}

export async function moveNavigationItemAction(itemId: string, direction: "up" | "down"): Promise<SaveResult> {
  const guarded = await guard();
  if (!("admin" in guarded)) return guarded;
  const item = await db.navigationItem.findUnique({ where: { id: itemId } });
  if (!item) return { ok: false, error: "Item not found." };
  const siblings = await db.navigationItem.findMany({ where: { location: item.location }, orderBy: { sortOrder: "asc" } });
  const index = siblings.findIndex((row) => row.id === itemId);
  const swapWith = direction === "up" ? index - 1 : index + 1;
  if (swapWith < 0 || swapWith >= siblings.length) return { ok: true };
  const reordered = [...siblings];
  [reordered[index], reordered[swapWith]] = [reordered[swapWith]!, reordered[index]!];
  let order = 0;
  for (const row of reordered) {
    await db.navigationItem.update({ where: { id: row.id }, data: { sortOrder: order++ } });
  }
  await writeAudit({
    admin: guarded.admin, action: "navigation.reorder", entityType: "NavigationItem",
    entityId: itemId, entityLabel: item.label, metadata: { direction },
  });
  revalidatePublic(["/"]);
  return { ok: true };
}

/* ---------------------------------- SEO ---------------------------------- */

const seoSchema = z.object({
  siteDescription: z.string().trim().min(1).max(300),
  sitemapEnabled: z.boolean(),
  overrides: z.array(z.string().max(300)).max(30),
});

export async function saveSeoAction(values: Record<string, unknown>): Promise<SaveResult> {
  const guarded = await guard();
  if (!("admin" in guarded)) return guarded;
  const parsed = seoSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "Validation failed." };

  const overrides: Record<string, { title?: string; description?: string; sitemap?: boolean }> = {};
  for (const line of parsed.data.overrides.filter(Boolean)) {
    // format: route | title | description | sitemap(yes/no)
    const [route, title, description, sitemap] = line.split("|").map((part) => part.trim());
    if (!route || !route.startsWith("/")) continue;
    overrides[route] = {
      ...(title ? { title } : {}),
      ...(description ? { description } : {}),
      ...(sitemap ? { sitemap: sitemap.toLowerCase() !== "no" } : {}),
    };
  }

  await db.siteSettings.update({
    where: { id: "site" },
    data: {
      siteDescription: parsed.data.siteDescription,
      sitemapEnabled: parsed.data.sitemapEnabled,
      seoOverridesJson: toJson(overrides),
    },
  });
  await writeAudit({
    admin: guarded.admin, action: "seo.update", entityType: "SiteSettings", entityId: "site",
    metadata: { routes: Object.keys(overrides) },
  });
  revalidatePublic(["/", "/about", "/projects", "/research", "/experience", "/blog", "/resume", "/services", "/contact", "/ai-assistant"]);
  return { ok: true };
}

/* ------------------------------ Availability ----------------------------- */

const availabilitySchema = z.object({
  employmentStatus: z.enum(["actively_seeking", "open_to_opportunities", "not_currently_looking"]),
  employmentLabel: z.string().trim().min(1).max(80),
  freelanceStatus: z.enum(["available", "limited", "unavailable"]),
  freelanceLabel: z.string().trim().min(1).max(80),
});

export async function saveAvailabilityAction(values: Record<string, unknown>): Promise<SaveResult> {
  const guarded = await guard();
  if (!("admin" in guarded)) return guarded;
  const parsed = availabilitySchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "Validation failed — both labels are required." };

  await db.profile.update({
    where: { id: "profile" },
    data: {
      employmentStatus: parsed.data.employmentStatus,
      employmentLabel: parsed.data.employmentLabel,
      freelanceStatus: parsed.data.freelanceStatus,
      freelanceLabel: parsed.data.freelanceLabel,
    },
  });
  await writeAudit({
    admin: guarded.admin, action: "availability.update", entityType: "Profile", entityId: "profile",
    metadata: { employment: parsed.data.employmentStatus, freelance: parsed.data.freelanceStatus },
  });
  revalidatePublic(["/", "/about", "/services", "/contact"]);
  // Availability is injected live into every system prompt AND indexed as a
  // knowledge source — keep the indexed copy in sync (Phase 5 §5).
  scheduleReindex("availability");
  return { ok: true };
}

/* -------------------------------- Settings ------------------------------- */

const settingsSchema = z.object({
  siteName: z.string().trim().min(1).max(80),
  contactEmail: z.string().trim().email().max(254),
  copyright: z.string().trim().min(1).max(160),
  maintenanceMode: z.boolean(),
  contactFormEnabled: z.boolean(),
  analyticsEnabled: z.boolean(),
});

export async function saveSettingsAction(values: Record<string, unknown>): Promise<SaveResult> {
  const guarded = await guard();
  if (!("admin" in guarded)) return guarded;
  const parsed = settingsSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "Validation failed — check the fields." };

  await db.siteSettings.update({ where: { id: "site" }, data: parsed.data });
  await writeAudit({
    admin: guarded.admin, action: "settings.update", entityType: "SiteSettings", entityId: "site",
    metadata: {
      fields: Object.keys(parsed.data),
      maintenanceMode: parsed.data.maintenanceMode,
      contactFormEnabled: parsed.data.contactFormEnabled,
    },
  });
  revalidatePublic(["/", "/contact"]);
  return { ok: true };
}

/* ------------------------------ AI configuration ------------------------- */

const aiSchema = z.object({
  enabled: z.boolean(),
  provider: z.enum(["mock", "zai", "openai-compatible"]),
  model: z.string().trim().max(120).optional().or(z.literal("")),
  embeddingModel: z.string().trim().max(120).optional().or(z.literal("")),
  welcomeMessage: z.string().trim().max(300).optional().or(z.literal("")),
  suggestedQuestions: z.array(z.string().max(200)).max(12),
  retrievalTopK: z.number().int().min(1).max(20),
  retrievalThreshold: z.number().min(0).max(1),
  hybridWeight: z.number().min(0).max(1),
  rateLimitPer10Min: z.number().int().min(1).max(100),
  dailyCap: z.number().int().min(1).max(10000),
  maxInputChars: z.number().int().min(200).max(4000),
});

export async function saveAIConfigAction(values: Record<string, unknown>): Promise<SaveResult> {
  const guarded = await guard();
  if (!("admin" in guarded)) return guarded;
  const parsed = aiSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "Validation failed — check the fields." };

  await db.aIConfiguration.update({
    where: { id: "ai" },
    data: {
      enabled: parsed.data.enabled,
      provider: parsed.data.provider,
      model: parsed.data.model || null,
      embeddingModel: parsed.data.embeddingModel || null,
      welcomeMessage: parsed.data.welcomeMessage || null,
      suggestedQuestionsJson: toJson(parsed.data.suggestedQuestions.filter(Boolean)),
      retrievalTopK: parsed.data.retrievalTopK,
      retrievalThreshold: parsed.data.retrievalThreshold,
      hybridWeight: parsed.data.hybridWeight,
      rateLimitPer10Min: parsed.data.rateLimitPer10Min,
      dailyCap: parsed.data.dailyCap,
      maxInputChars: parsed.data.maxInputChars,
    },
  });
  await writeAudit({
    admin: guarded.admin, action: "ai.config_update", entityType: "AIConfiguration", entityId: "ai",
    metadata: { enabled: parsed.data.enabled, provider: parsed.data.provider },
  });
  revalidatePublic(["/ai-assistant", "/"]);
  return { ok: true };
}

export async function toggleKnowledgeSourceAction(documentId: string, isVisible: boolean): Promise<SaveResult> {
  const guarded = await guard();
  if (!("admin" in guarded)) return guarded;
  const doc = await db.aIKnowledgeDocument.findUnique({ where: { id: documentId } });
  if (!doc) return { ok: false, error: "Knowledge source not found." };
  await db.aIKnowledgeDocument.update({ where: { id: documentId }, data: { isVisible } });
  // Re-index the affected source so chunk visibility mirrors the toggle
  // immediately (Phase 5 §5 — visibility changes reach retrieval safely).
  if ((SOURCE_TYPES as readonly string[]).includes(doc.sourceType)) {
    scheduleReindex(doc.sourceType as SourceType);
  }
  await writeAudit({
    admin: guarded.admin, action: "ai.knowledge_toggle", entityType: "AIKnowledgeDocument",
    entityId: documentId, entityLabel: doc.title, metadata: { visible: isVisible },
  });
  revalidatePath("/admin/ai-assistant");
  revalidatePublic(["/ai-assistant", "/"]);
  return { ok: true };
}

/** Admin-triggered full knowledge re-index (authorization §5, §15). */
export async function reindexKnowledgeAction(): Promise<SaveResult & { stats?: string }> {
  const guarded = await guard();
  if (!("admin" in guarded)) return guarded;
  try {
    const result = await reindexSources({ force: true });
    await writeAudit({
      admin: guarded.admin, action: "ai.reindex", entityType: "AIKnowledgeChunk", entityId: null,
      metadata: { sourcesReindexed: result.sourcesReindexed, chunksWritten: result.chunksWritten, removed: result.sourcesRemoved },
    });
    revalidatePath("/admin/ai-assistant");
    return {
      ok: true,
      stats: `Re-indexed ${result.sourcesReindexed} sources (${result.chunksWritten} chunks, ${result.sourcesRemoved} removed)${result.errors.length > 0 ? ` — ${result.errors.length} errors` : ""}.`,
    };
  } catch (error) {
    return { ok: false, error: `Re-index failed: ${String((error as Error)?.message ?? error).slice(0, 200)}` };
  }
}
