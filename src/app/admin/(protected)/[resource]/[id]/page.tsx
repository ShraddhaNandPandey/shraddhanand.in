import { guardAdminPage } from "@/lib/admin/page-guard";
import { notFound } from "next/navigation";
import { db } from "@/lib/adapters/db";
import { getResource, RESOURCES } from "@/lib/admin/resources";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { ResourceForm, type FormField } from "@/components/admin/ResourceForm";
import { resolveFieldOptions, loadBlogTags } from "@/server/actions/resource";

export const dynamic = "force-dynamic";

/**
 * Generic resource editor (v2 §9.1 unified form pattern) — "new" creates,
 * a UUID edits. Field options sourced from the database are resolved
 * server-side; blog posts additionally load their existing tags so saving
 * never silently drops them.
 */
export default async function ResourceEditorPage({
  params,
}: {
  params: Promise<{ resource: string; id: string }>;
}) {
  const pageGuard = await guardAdminPage();
  if ("screen" in pageGuard) return pageGuard.screen;
  const { resource, id } = await params;
  const def = getResource(resource);
  if (!def) notFound();

  const isNew = id === "new";
  let initial: Record<string, unknown> = {};
  let heading = `New ${def.label.toLowerCase()}`;
  let backDescription = `Fill in the details and save — the entry starts as a ${def.statusField ? "draft" : "hidden"} state until you publish it.`;

  if (isNew && def.slugSource) {
    initial = { [def.slugSource]: "" };
  }

  if (!isNew) {
    const delegate = (db as unknown as Record<string, unknown>)[def.delegate] as {
      findUnique: (args: unknown) => Promise<Record<string, unknown> | null>;
    };
    const row = await delegate.findUnique({ where: { id } });
    if (!row || (def.softDeletable !== false && row.deletedAt)) notFound();
    initial = def.fromRow(row);
    if (def.key === "blog") {
      initial.tags = await loadBlogTags(id);
    }
    heading = `Edit ${def.label.toLowerCase()} — ${String(row[def.list.title] ?? "")}`;
    backDescription = "Changes take effect on the public site when you save (published entries revalidate immediately).";
  }

  // Resolve DB-sourced select options.
  const fields: FormField[] = await Promise.all(
    def.fields.map(async (field) => {
      if (field.optionsSource) {
        return { ...field, options: await resolveFieldOptions(field.optionsSource) };
      }
      return field;
    })
  );

  return (
    <>
      <AdminPageHeader title={heading} description={backDescription} backHref={`/admin/${def.key}`} />
      <ResourceForm
        resourceKey={def.key}
        label={def.label}
        basePath={`/admin/${def.key}`}
        fields={fields}
        id={isNew ? null : id}
        initial={initial}
      />
    </>
  );
}
