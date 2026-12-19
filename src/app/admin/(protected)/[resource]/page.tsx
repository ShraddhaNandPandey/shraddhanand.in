import { guardAdminPage } from "@/lib/admin/page-guard";
import { notFound } from "next/navigation";
import { db } from "@/lib/adapters/db";
import { getResource } from "@/lib/admin/resources";
import { matchesNormalized } from "@/lib/adapters/search";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { ResourceTable, type TableRow } from "@/components/admin/ResourceTable";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

/**
 * Generic resource list (v2 §9.1 unified table pattern) — serves every
 * registry resource: projects, experience, education, skills, research,
 * blog, services, testimonials, faq. Bespoke modules (media, inquiries,
 * security…) have their own static routes which take precedence.
 */
export default async function ResourceListPage({
  params,
  searchParams,
}: {
  params: Promise<{ resource: string }>;
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  const pageGuard = await guardAdminPage();
  if ("screen" in pageGuard) return pageGuard.screen;
  const { resource } = await params;
  const { q = "", status = "", page: pageParam } = await searchParams;
  const def = getResource(resource);
  if (!def) notFound();

  const delegate = (db as unknown as Record<string, unknown>)[def.delegate] as {
    findMany: (args: unknown) => Promise<Record<string, unknown>[]>;
    count: (args?: unknown) => Promise<number>;
  };
  if (!delegate) notFound();

  const page = Math.max(1, Number(pageParam ?? "1") || 1);

  // Portfolio-scale datasets: fetch all live rows, then normalized in-memory
  // search/filter (provider-neutral by construction — AD-04a).
  const allRows = await delegate.findMany({
    where: def.softDeletable === false ? {} : { deletedAt: null },
    orderBy: def.orderField ? { [def.orderField]: "asc" } : { updatedAt: "desc" },
  });

  const filtered = allRows.filter((row) => {
    if (status && def.statusField && String(row[def.statusField] ?? "") !== status) return false;
    if (!q) return true;
    const haystack = def.searchFields.map((field) => String(row[field] ?? "")).join(" ");
    return matchesNormalized(haystack, q);
  });

  const total = filtered.length;
  const rows: TableRow[] = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((row) => ({
    id: String(row.id),
    title: String(row[def.list.title] ?? ""),
    meta: def.list.meta
      ? def.list.meta === "categoryId"
        ? row.categoryId
          ? String(row.categoryId)
          : null
        : String(row[def.list.meta] ?? "")
      : null,
    badge: def.list.badge
      ? def.list.badge === "publicationStatus" || def.list.badge === "status"
        ? String(row[def.list.badge] ?? "")
        : String(Boolean(row[def.list.badge]))
      : null,
    secondaryBadge: def.list.secondaryBadge ? String(Boolean(row[def.list.secondaryBadge])) : null,
    date: def.list.date && row[def.list.date] ? new Date(String(row[def.list.date])).toLocaleDateString("en-GB", { year: "numeric", month: "short", day: "numeric" }) : null,
  }));

  return (
    <>
      <AdminPageHeader
        title={def.labelPlural}
        description={
          def.statusField
            ? "Draft entries stay private; published entries appear on the public site immediately. Every change is audit-logged."
            : "Entries visible on the public site can be hidden individually. Every change is audit-logged."
        }
      />
      <ResourceTable
        resourceKey={def.key}
        labelPlural={def.labelPlural}
        basePath={`/admin/${def.key}`}
        rows={rows}
        total={total}
        page={page}
        pageSize={PAGE_SIZE}
        query={q}
        statusFilter={status}
        statusOptions={def.statusOptions}
        hasVisibility={Boolean(def.fields.find((f) => f.name === "isVisible"))}
        hasStatus={Boolean(def.statusField)}
      />
    </>
  );
}
