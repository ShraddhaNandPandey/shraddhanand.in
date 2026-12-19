"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/adapters/db";
import { requireAdmin, UnauthorizedError } from "@/lib/adapters/auth";
import { safeChangeMetadata, writeAudit } from "@/lib/admin/audit";
import { getResource } from "@/lib/admin/resources";
import { slugify } from "@/lib/markdown-blocks";
import { fromJson } from "@/lib/serialize";
import { scheduleReindex, type SourceType } from "@/lib/ai/ingest";

export type SaveResult = { ok: true; id: string } | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

/** Registry key → knowledge source type (Phase 5 §5: re-index after published content changes). */
const KNOWLEDGE_KEY_BY_RESOURCE: Record<string, SourceType> = {
  projects: "project",
  experience: "experience",
  education: "education",
  skills: "skills",
  research: "research",
  services: "service",
  faq: "faq",
  blog: "blog",
};

function scheduleKnowledgeReindex(resourceKey: string): void {
  const sourceType = KNOWLEDGE_KEY_BY_RESOURCE[resourceKey];
  if (sourceType) scheduleReindex(sourceType);
}

function delegateFor(def: ReturnType<typeof getResource>) {
  if (!def) throw new Error("Unknown resource");
  const candidate = (db as unknown as Record<string, unknown>)[def.delegate];
  if (!candidate || typeof candidate !== "object") throw new Error(`Unknown Prisma delegate: ${def.delegate}`);
  return candidate as {
    findUnique: (args: unknown) => Promise<Record<string, unknown> | null>;
    create: (args: unknown) => Promise<Record<string, unknown>>;
    update: (args: unknown) => Promise<Record<string, unknown>>;
    delete: (args: unknown) => Promise<Record<string, unknown>>;
    updateMany: (args: unknown) => Promise<unknown>;
    count: (args?: unknown) => Promise<number>;
  };
}

function revalidateFor(def: NonNullable<ReturnType<typeof getResource>>, adminPath?: string): void {
  revalidatePath("/", "layout");
  for (const path of def.publicPaths) revalidatePath(path);
  revalidatePath(`/admin/${def.key === "blog" ? "blog" : def.key}`);
  if (adminPath) revalidatePath(adminPath);
}

/** Generic save (create + update) for every registry resource. */
export async function saveResource(resourceKey: string, id: string | null, raw: Record<string, unknown>): Promise<SaveResult> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch (error) {
    if (error instanceof UnauthorizedError) return { ok: false, error: "Your session has expired. Please sign in again." };
    throw error;
  }

  const def = getResource(resourceKey);
  if (!def) return { ok: false, error: "Unknown resource." };

  // Auto-slug from the source field when the slug is left blank.
  if (def.slugSource && (!raw.slug || String(raw.slug).trim() === "")) {
    raw.slug = slugify(String(raw[def.slugSource] ?? ""));
  }
  // Normalize booleans arriving from <form> switches.
  for (const field of def.fields) {
    if (field.type === "switch" && typeof raw[field.name] === "string") {
      raw[field.name] = raw[field.name] === "on" || raw[field.name] === "true";
    }
    if (field.type === "lines" && typeof raw[field.name] === "string") {
      raw[field.name] = String(raw[field.name]).split("\n").map((s) => s.trim()).filter(Boolean);
    }
    if (field.type === "tags" && typeof raw[field.name] === "string") {
      raw[field.name] = String(raw[field.name]).split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
    }
  }

  const parsed = def.zod.safeParse(raw);
  if (!parsed.success) {
    const flat = parsed.error.flatten().fieldErrors;
    const fieldErrors: Record<string, string[]> = {};
    for (const [key, value] of Object.entries(flat)) {
      if (value) fieldErrors[key] = value as string[];
    }
    return { ok: false, error: "Validation failed — check the highlighted fields.", fieldErrors };
  }

  const delegate = delegateFor(def);

  try {
    const data = await def.toData(parsed.data as Record<string, unknown>, id ? "update" : "create");
    const existing = id ? await delegate.findUnique({ where: { id } }) : null;
    if (id && !existing) return { ok: false, error: "The record no longer exists." };

    let rowId = id;
    if (id) {
      await delegate.update({ where: { id }, data });
    } else {
      const created = await delegate.create({ data: { ...data, sortOrder: typeof def.orderField === "string" ? await delegate.count() : undefined } });
      rowId = String(created.id);
    }

    if (def.postSave) await def.postSave(rowId!, parsed.data as Record<string, unknown>);

    await writeAudit({
      admin,
      action: `${def.key}.${id ? "update" : "create"}`,
      entityType: def.label,
      entityId: rowId,
      entityLabel: String(data.title ?? data.name ?? data.question ?? def.label),
      metadata: { fields: safeChangeMetadata(existing as Record<string, unknown> | null, data) },
    });
    revalidateFor(def, `/admin/${def.key}/${rowId}`);
    scheduleKnowledgeReindex(resourceKey);
    return { ok: true, id: rowId! };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Save failed.";
    if (message.includes("Unique constraint")) {
      return { ok: false, error: "A record with this slug already exists — slugs must be unique." };
    }
    if (message === "Invalid scheduled date") {
      return { ok: false, error: "Invalid scheduled date — please provide a valid ISO date-time." };
    }
    return { ok: false, error: "Save failed. Please review the record and try again." };
  }
}

/** Publication state transitions (draft / published / archived / scheduled). */
export async function setResourceStatus(resourceKey: string, id: string, status: string): Promise<SaveResult> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch (error) {
    if (error instanceof UnauthorizedError) return { ok: false, error: "Your session has expired. Please sign in again." };
    throw error;
  }
  const def = getResource(resourceKey);
  if (!def?.statusField || !def.statusOptions?.includes(status)) {
    return { ok: false, error: "This resource has no publication workflow." };
  }
  const delegate = delegateFor(def);
  const existing = await delegate.findUnique({ where: { id } });
  if (!existing) return { ok: false, error: "The record no longer exists." };

  const data: Record<string, unknown> = { [def.statusField]: status };
  if (def.hasPublishedAt) {
    if (status === "published") data.publishedAt = new Date();
    if (status === "archived") data.publishedAt = existing.publishedAt ?? null;
  }
  await delegate.update({ where: { id }, data });

  await writeAudit({
    admin,
    action: `${def.key}.${status === "published" ? "publish" : status === "archived" ? "archive" : "unpublish"}`,
    entityType: def.label,
    entityId: id,
    entityLabel: String(existing.title ?? existing.name ?? existing.question ?? def.label),
    metadata: { from: existing[def.statusField], to: status },
  });
  revalidateFor(def);
  scheduleKnowledgeReindex(resourceKey);
  return { ok: true, id };
}

/** Soft delete — content stays in the database with deletedAt set. */
export async function deleteResource(resourceKey: string, id: string): Promise<SaveResult> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch (error) {
    if (error instanceof UnauthorizedError) return { ok: false, error: "Your session has expired. Please sign in again." };
    throw error;
  }
  const def = getResource(resourceKey);
  if (!def) return { ok: false, error: "Unknown resource." };

  const delegate = delegateFor(def);
  const existing = await delegate.findUnique({ where: { id } });
  if (!existing) return { ok: false, error: "The record no longer exists." };

  if (def.softDeletable === false) {
    await delegate.delete({ where: { id } });
  } else {
    await delegate.update({ where: { id }, data: { deletedAt: new Date() } });
  }
  await writeAudit({
    admin,
    action: `${def.key}.delete`,
    entityType: def.label,
    entityId: id,
    entityLabel: String(existing.title ?? existing.name ?? existing.question ?? def.label),
    metadata: { softDeleted: def.softDeletable !== false },
  });
  revalidateFor(def);
  scheduleKnowledgeReindex(resourceKey);
  return { ok: true, id };
}

/** Duplicate a record (Draft clone with a unique slug). */
export async function duplicateResource(resourceKey: string, id: string): Promise<SaveResult> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch (error) {
    if (error instanceof UnauthorizedError) return { ok: false, error: "Your session has expired. Please sign in again." };
    throw error;
  }
  const def = getResource(resourceKey);
  if (!def) return { ok: false, error: "Unknown resource." };

  const delegate = delegateFor(def);
  const existing = await delegate.findUnique({ where: { id } });
  if (!existing) return { ok: false, error: "The record no longer exists." };

  const record = def.fromRow(existing);
  if (resourceKey === "blog") {
    const tagRows = await db.blogPostTag.findMany({ where: { postId: id }, include: { tag: true } });
    record.tags = tagRows.map((row) => row.tag.name);
  }
  const clone = await def.toData(record, "create");
  const suffix = def.duplicateSuffix ?? "copy";
  let slug = `${String(existing.slug ?? slugify(String(existing.title ?? existing.name ?? "record")))}-${suffix}`;
  if (def.statusField) clone[def.statusField] = "draft";
  if (def.hasPublishedAt) clone.publishedAt = null;

  let created: Record<string, unknown>;
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      created = await delegate.create({ data: { ...clone, ...(existing.slug ? { slug } : {}) } });
      break;
    } catch (error) {
      if (attempt === 5 || !(error instanceof Error && error.message.includes("Unique constraint"))) {
        return { ok: false, error: "Duplicate failed." };
      }
      slug = `${slug}-${attempt}`;
    }
  }

  const newRow = created!;
  if (def.postSave) await def.postSave(String(newRow.id), record);
  await writeAudit({
    admin,
    action: `${def.key}.duplicate`,
    entityType: def.label,
    entityId: String(newRow.id),
    entityLabel: String(newRow.title ?? newRow.name ?? def.label),
    metadata: { from: id },
  });
  revalidateFor(def);
  return { ok: true, id: String(newRow.id) };
}

/** Persist the editor's ordering (orderField). */
export async function reorderResource(resourceKey: string, orderedIds: string[]): Promise<{ ok: boolean; error?: string }> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch (error) {
    if (error instanceof UnauthorizedError) return { ok: false, error: "Your session has expired. Please sign in again." };
    throw error;
  }
  const def = getResource(resourceKey);
  if (!def?.orderField) return { ok: false, error: "This resource has no ordering." };

  const delegate = delegateFor(def);
  let index = 0;
  for (const id of orderedIds) {
    await delegate.updateMany({ where: { id }, data: { [def.orderField]: index++ } });
  }
  await writeAudit({
    admin,
    action: `${def.key}.reorder`,
    entityType: def.label,
    entityId: null,
    metadata: { count: orderedIds.length },
  });
  revalidateFor(def);
  return { ok: true };
}

/** Toggle simple boolean visibility flags (isVisible) from the list view. */
export async function toggleResourceVisible(resourceKey: string, id: string): Promise<SaveResult> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch (error) {
    if (error instanceof UnauthorizedError) return { ok: false, error: "Your session has expired. Please sign in again." };
    throw error;
  }
  const def = getResource(resourceKey);
  if (!def) return { ok: false, error: "Unknown resource." };
  if (!def.fields.some((f) => f.name === "isVisible")) {
    return { ok: false, error: "Visibility toggle is not supported for this resource." };
  }
  const delegate = delegateFor(def);
  const existing = await delegate.findUnique({ where: { id } });
  if (!existing) return { ok: false, error: "The record no longer exists." };
  const next = !existing.isVisible;
  await delegate.update({ where: { id }, data: { isVisible: next } });
  await writeAudit({
    admin,
    action: `${def.key}.visibility`,
    entityType: def.label,
    entityId: id,
    entityLabel: String(existing.title ?? existing.name ?? existing.question ?? def.label),
    metadata: { visible: next },
  });
  revalidateFor(def);
  scheduleKnowledgeReindex(resourceKey);
  return { ok: true, id };
}

/** Resolve registry option sources (server-side) for select fields. */
export async function resolveFieldOptions(source: "blogCategories" | "skillCategories"): Promise<{ value: string; label: string }[]> {
  await requireAdmin();
  if (source === "blogCategories") {
    const rows = await db.blogCategory.findMany({ orderBy: { name: "asc" } });
    return rows.map((row) => ({ value: row.id, label: row.name }));
  }
  const rows = await db.skillCategory.findMany({ orderBy: { sortOrder: "asc" } });
  return rows.map((row) => ({ value: row.id, label: row.name }));
}

/** Load existing blog tags into the editor's initial record (postSave parity). */
export async function loadBlogTags(postId: string): Promise<string[]> {
  await requireAdmin();
  const rows = await db.blogPostTag.findMany({ where: { postId }, include: { tag: true } });
  return rows.map((row) => row.tag.name);
}

export { fromJson };
