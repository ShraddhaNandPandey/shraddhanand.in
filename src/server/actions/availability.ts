"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/adapters/db";
import { requireAdmin } from "@/lib/adapters/auth";
import { requestContextForAudit } from "@/lib/adapters/request-context";
import { scheduleReindex } from "@/lib/ai/ingest";
import { headers } from "next/headers";

/**
 * Availability quick-toggles (v2 §9.1 topbar + §9.2 #19). Employment and
 * freelance availability are INDEPENDENT settings; changes reflect live on
 * the public site (cache invalidated immediately).
 *
 * Quick toggles set the canonical status + standard wording; custom labels
 * are managed in the Availability module (the toggle description says so).
 */

const CANONICAL = {
  employment: {
    on: { status: "actively_seeking", label: "Actively Seeking Job Opportunities" },
    off: { status: "not_currently_looking", label: "Not currently looking" },
  },
  freelance: {
    on: { status: "available", label: "Available for Freelance Projects" },
    off: { status: "unavailable", label: "Currently unavailable" },
  },
} as const;

export type AvailabilityKind = keyof typeof CANONICAL;

export async function setAvailabilityQuickToggle(
  kind: AvailabilityKind,
  enabled: boolean
): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdmin();
  if (!Object.prototype.hasOwnProperty.call(CANONICAL, kind)) {
    return { ok: false, error: "Invalid availability kind." };
  }
  const profile = await db.profile.findUnique({ where: { id: "profile" } });
  if (!profile) return { ok: false };

  const canonical = CANONICAL[kind][enabled ? "on" : "off"];
  const data =
    kind === "employment"
      ? { employmentStatus: canonical.status, employmentLabel: canonical.label }
      : { freelanceStatus: canonical.status, freelanceLabel: canonical.label };

  await db.profile.update({ where: { id: "profile" }, data });

  const h = await headers();
  const request = new Request("http://internal.local/", { headers: h });
  await db.auditLog.create({
    data: {
      actorAdminId: admin.id,
      actorLabel: admin.email,
      action: "availability.quick_toggle",
      entityType: "Profile",
      entityId: "profile",
      entityLabel: kind,
      metadataJson: JSON.stringify({ kind, enabled, status: canonical.status }),
      requestContextJson: requestContextForAudit(request),
    },
  });

  revalidatePath("/");
  revalidatePath("/about");
  revalidatePath("/services");
  revalidatePath("/contact");
  revalidatePath("/admin");
  scheduleReindex("availability");
  return { ok: true };
}
