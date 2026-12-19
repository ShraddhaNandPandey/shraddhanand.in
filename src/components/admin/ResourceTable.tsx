"use client";

import { Archive, Copy, Eye, EyeOff, MoreHorizontal, Pencil, Plus, Search, Send, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { deleteResource, duplicateResource, setResourceStatus, toggleResourceVisible } from "@/server/actions/resource";

export type TableRow = {
  id: string;
  title: string;
  meta?: string | null;
  badge?: string | null;
  secondaryBadge?: string | null;
  date?: string | null;
};

const STATUS_STYLES: Record<string, string> = {
  published: "bg-success-tint text-success border-success/30",
  draft: "bg-warning-tint text-warning border-warning/30",
  scheduled: "bg-info-tint text-info border-info/30",
  archived: "bg-bg-subtle text-ink-muted border-border",
  true: "bg-success-tint text-success border-success/30",
  false: "bg-bg-subtle text-ink-muted border-border",
};

export function ResourceTable({
  resourceKey,
  labelPlural,
  basePath,
  rows,
  total,
  page,
  pageSize,
  query,
  statusFilter,
  statusOptions,
  canCreate = true,
  hasVisibility,
  hasStatus,
}: {
  resourceKey: string;
  labelPlural: string;
  basePath: string;
  rows: TableRow[];
  total: number;
  page: number;
  pageSize: number;
  query: string;
  statusFilter: string;
  statusOptions?: string[];
  canCreate?: boolean;
  hasVisibility: boolean;
  hasStatus: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [prevQuery, setPrevQuery] = useState(query);
  const [searchDraft, setSearchDraft] = useState(query);
  const [confirmDelete, setConfirmDelete] = useState<TableRow | null>(null);

  if (prevQuery !== query) {
    setPrevQuery(query);
    setSearchDraft(query);
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const navigate = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams();
    const merged: Record<string, string | null> = { q: query, status: statusFilter, page: String(page) };
    Object.assign(merged, updates);
    for (const [key, value] of Object.entries(merged)) {
      if (value && value !== "" && !(key === "page" && value === "1")) params.set(key, value);
    }
    const qs = params.toString();
    startTransition(() => router.replace(qs ? `${basePath}?${qs}` : basePath, { scroll: false }));
  };

  const action = (fn: () => Promise<{ ok: boolean; error?: string }>, successMessage: string) => {
    startTransition(async () => {
      try {
        const result = await fn();
        if (result.ok) {
          toast.success(successMessage);
          router.refresh();
        } else {
          toast.error(result.error ?? "Action failed.");
        }
      } catch {
        toast.error("Action failed.");
      }
    });
  };

  const rowsLabel = useMemo(
    () => (total === 0 ? `No ${labelPlural.toLowerCase()} yet` : `${total} ${total === 1 ? "entry" : "entries"}`),
    [total, labelPlural]
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <form
          className="relative min-w-[220px] flex-1 sm:max-w-sm"
          onSubmit={(event) => {
            event.preventDefault();
            navigate({ q: searchDraft, page: null });
          }}
        >
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
          <Input
            type="search"
            value={searchDraft}
            onChange={(event) => setSearchDraft(event.target.value)}
            placeholder={`Search ${labelPlural.toLowerCase()}…`}
            aria-label={`Search ${labelPlural.toLowerCase()}`}
            className="h-11 pl-9"
          />
        </form>
        {hasStatus && statusOptions ? (
          <Select value={statusFilter || "all"} onValueChange={(value) => navigate({ status: value === "all" ? null : value, page: null })}>
            <SelectTrigger className="h-11 w-[170px]" aria-label="Filter by status">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {statusOptions.map((status) => (
                <SelectItem key={status} value={status}>{status}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
        {canCreate ? (
          <Button asChild className="h-11 ml-auto">
            <Link href={`${basePath}/new`}>
              <Plus className="size-4" aria-hidden="true" />
              New {labelPlural.toLowerCase().replace(/s$/, "")}
            </Link>
          </Button>
        ) : null}
      </div>

      <p className="text-sm text-ink-muted" aria-live="polite">{rowsLabel}</p>

      {/* Table */}
      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border-strong bg-card px-6 py-14 text-center">
          <p className="font-heading text-lg font-semibold text-foreground">Nothing here yet</p>
          <p className="max-w-md text-sm leading-relaxed text-ink-muted">
            {query || statusFilter
              ? "No entries match the current search or filter. Adjust them or clear the filters."
              : `No ${labelPlural.toLowerCase()} exist yet. Create the first one — the public site picks it up the moment it is published.`}
          </p>
          {canCreate && !query && !statusFilter ? (
            <Button asChild className="mt-2">
              <Link href={`${basePath}/new`}>
                <Plus className="size-4" aria-hidden="true" />
                Create the first entry
              </Link>
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-bg-subtle text-xs uppercase tracking-wide text-ink-muted">
                <th scope="col" className="px-4 py-3 font-semibold">Entry</th>
                <th scope="col" className="hidden px-4 py-3 font-semibold md:table-cell">Meta</th>
                <th scope="col" className="hidden px-4 py-3 font-semibold sm:table-cell">Status</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-border last:border-0 hover:bg-bg-subtle/60">
                  <td className="max-w-[280px] px-4 py-3">
                    <Link href={`${basePath}/${row.id}`} className="break-words font-medium text-ink underline-offset-2 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50">
                      {row.title}
                    </Link>
                    <p className="break-words text-xs text-ink-faint md:hidden">{row.meta ?? ""}</p>
                    {row.badge || row.secondaryBadge ? (
                      <div className="mt-1 flex flex-wrap items-center gap-1 sm:hidden">
                        {row.badge ? (
                          <Badge variant="outline" className={STATUS_STYLES[row.badge] ?? "border-border text-ink-muted"}>
                            {row.badge === "true" ? "visible" : row.badge === "false" ? "hidden" : row.badge}
                          </Badge>
                        ) : null}
                        {row.secondaryBadge ? (
                          <Badge variant="outline" className={STATUS_STYLES[row.secondaryBadge] ?? "border-border text-ink-muted"}>
                            {row.secondaryBadge === "true" ? "flagged" : row.secondaryBadge === "false" ? "not set" : row.secondaryBadge}
                          </Badge>
                        ) : null}
                      </div>
                    ) : null}
                  </td>
                  <td className="hidden max-w-[260px] px-4 py-3 text-ink-muted md:table-cell">{row.meta ?? "—"}</td>
                  <td className="hidden px-4 py-3 sm:table-cell">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {row.badge ? (
                        <Badge variant="outline" className={STATUS_STYLES[row.badge] ?? "border-border text-ink-muted"}>
                          {row.badge === "true" ? "visible" : row.badge === "false" ? "hidden" : row.badge}
                        </Badge>
                      ) : null}
                      {row.secondaryBadge ? (
                        <Badge variant="outline" className={STATUS_STYLES[row.secondaryBadge] ?? "border-border text-ink-muted"}>
                          {row.secondaryBadge === "true" ? "flagged" : row.secondaryBadge === "false" ? "not set" : row.secondaryBadge}
                        </Badge>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <Button variant="ghost" size="icon" asChild aria-label={`Edit ${row.title}`} className="size-9">
                        <Link href={`${basePath}/${row.id}`}>
                          <Pencil className="size-4" aria-hidden="true" />
                        </Link>
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" aria-label={`More actions for ${row.title}`} className="size-9">
                            <MoreHorizontal className="size-4" aria-hidden="true" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {hasStatus ? (
                            <>
                              <DropdownMenuItem
                                disabled={pending}
                                onSelect={() => void action(() => setResourceStatus(resourceKey, row.id, "published"), "Published — the public site is updated.")}
                              >
                                <Send className="size-4" aria-hidden="true" /> Publish
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                disabled={pending}
                                onSelect={() => void action(() => setResourceStatus(resourceKey, row.id, "draft"), "Moved to draft — hidden from the public site.")}
                              >
                                <Pencil className="size-4" aria-hidden="true" /> Unpublish (draft)
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                disabled={pending}
                                onSelect={() => void action(() => setResourceStatus(resourceKey, row.id, "archived"), "Archived.")}
                              >
                                <Archive className="size-4" aria-hidden="true" /> Archive
                              </DropdownMenuItem>
                            </>
                          ) : null}
                          {hasVisibility ? (
                            <DropdownMenuItem
                              disabled={pending}
                              onSelect={() => void action(() => toggleResourceVisible(resourceKey, row.id), row.badge === "true" ? "Hidden." : "Visible.")}
                            >
                              {row.badge === "true" ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
                              {row.badge === "true" ? "Hide from the public site" : "Show on the public site"}
                            </DropdownMenuItem>
                          ) : null}
                          <DropdownMenuItem
                            disabled={pending}
                            onSelect={() => void action(() => duplicateResource(resourceKey, row.id), "Duplicated as a new draft.")}
                          >
                            <Copy className="size-4" aria-hidden="true" /> Duplicate
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-error focus:text-error"
                            disabled={pending}
                            onSelect={() => setConfirmDelete(row)}
                          >
                            <Trash2 className="size-4" aria-hidden="true" /> Delete…
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 ? (
        <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <Button
            variant="outline"
            disabled={page <= 1 || pending}
            onClick={() => navigate({ page: String(page - 1) })}
            className="h-11"
          >
            Previous
          </Button>
          <p className="text-sm text-ink-muted">Page {page} of {totalPages}</p>
          <Button
            variant="outline"
            disabled={page >= totalPages || pending}
            onClick={() => navigate({ page: String(page + 1) })}
            className="h-11"
          >
            Next
          </Button>
        </nav>
      ) : null}

      {/* Delete confirmation */}
      <AlertDialog open={confirmDelete !== null} onOpenChange={(open) => !open && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{confirmDelete?.title}”?</AlertDialogTitle>
            <AlertDialogDescription>
              The entry is removed from the public site immediately and is kept in the database (soft delete). This action is recorded in the audit log.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-error text-white hover:bg-error/90"
              onClick={(event) => {
                event.preventDefault();
                const row = confirmDelete;
                setConfirmDelete(null);
                if (row) void action(() => deleteResource(resourceKey, row.id), "Deleted.");
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
