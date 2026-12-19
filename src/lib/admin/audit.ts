import { headers } from "next/headers";
import { db } from "@/lib/adapters/db";
import { requestContextForAudit } from "@/lib/adapters/request-context";
import type { AdminUser } from "@prisma/client";

/**
 * Audit logging (v2 §9.2/§11) — every security-sensitive or content mutation
 * writes one row: actor, action, entity type/id, timestamp, safe change
 * metadata, and request context (ip/UA only when attribution is
 * trustworthy). NEVER recorded: passwords, setup tokens, session secrets,
 * confidential document contents.
 */

export type AuditInput = {
  admin: Pick<AdminUser, "id" | "email">;
  action: string;
  entityType: string;
  entityId?: string | null;
  entityLabel?: string | null;
  metadata?: Record<string, unknown>;
  /** Route handlers may pass an explicit Request; server actions derive context from headers(). */
  request?: Request;
};

/** Field names only — never raw values that could contain secrets or confidential content. */
export function safeChangeMetadata(before: Record<string, unknown> | null, after: Record<string, unknown>): string {
  const changed: string[] = [];
  if (before) {
    for (const key of Object.keys(after)) {
      if (JSON.stringify(before[key] ?? null) !== JSON.stringify(after[key] ?? null)) changed.push(key);
    }
  } else {
    changed.push(...Object.keys(after));
  }
  return JSON.stringify({ fields: changed.slice(0, 30), created: !before });
}

export async function writeAudit(input: AuditInput): Promise<void> {
  let requestContextJson: string | null = null;
  try {
    if (input.request) {
      requestContextJson = requestContextForAudit(input.request);
    } else {
      const h = await headers();
      const synthetic = new Request("http://internal.local/", { headers: h });
      requestContextJson = requestContextForAudit(synthetic);
    }
  } catch {
    requestContextJson = null;
  }

  await db.auditLog.create({
    data: {
      actorAdminId: input.admin.id,
      actorLabel: input.admin.email,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      entityLabel: input.entityLabel ?? null,
      metadataJson: input.metadata ? JSON.stringify(input.metadata) : null,
      requestContextJson,
    },
  });
}

export async function readAuditLog(options: { page?: number; pageSize?: number; action?: string }) {
  const rawPage = Number.isFinite(options.page) ? Number(options.page) : 1;
  const rawSize = Number.isFinite(options.pageSize) ? Number(options.pageSize) : 25;
  const page = Math.max(1, Math.floor(rawPage));
  const pageSize = Math.max(1, Math.min(100, Math.floor(rawSize)));
  const where = options.action ? { action: options.action } : {};
  const [rows, total] = await Promise.all([
    db.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.auditLog.count({ where }),
  ]);
  return { rows, total, page, pageSize };
}
