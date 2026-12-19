import { guardAdminPage } from "@/lib/admin/page-guard";
import { Download, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/adapters/db";
import { matchesNormalized } from "@/lib/adapters/search";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { InquiryStatusBadge } from "@/components/admin/InquiryActions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const metadata: Metadata = { title: "Inquiries" };
export const dynamic = "force-dynamic";

const PAGE_SIZE = 15;

/**
 * Inquiries / lightweight CRM (v2 §9.2 #14). Lists inquiries with pathway
 * and status filters; full detail with private notes lives at
 * /admin/inquiries/[id]. This data is ADMIN-ONLY — public APIs never return
 * it (register §C).
 */
export default async function AdminInquiriesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; pathway?: string; archived?: string; page?: string }>;
}) {
  const pageGuard = await guardAdminPage();
  if ("screen" in pageGuard) return pageGuard.screen;
  const { q = "", status = "", pathway = "", archived = "active", page: pageParam } = await searchParams;
  const page = Math.max(1, Number(pageParam ?? "1") || 1);

  const all = await db.inquiry.findMany({ orderBy: { createdAt: "desc" } });
  const filtered = all.filter((inquiry) => {
    if (archived === "active" && inquiry.archivedAt) return false;
    if (archived === "archived" && !inquiry.archivedAt) return false;
    if (status && inquiry.status !== status) return false;
    if (pathway && inquiry.pathway !== pathway) return false;
    if (q && !matchesNormalized(`${inquiry.name} ${inquiry.email} ${inquiry.subject} ${inquiry.message} ${inquiry.organization ?? ""}`, q)) return false;
    return true;
  });

  const total = filtered.length;
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const exportQuery = new URLSearchParams({ q, status, pathway, archived });
  const pageHref = (targetPage: number) =>
    `/admin/inquiries?q=${encodeURIComponent(q)}&status=${status}&pathway=${pathway}&archived=${archived}&page=${targetPage}`;
  const statuses = ["new", "reviewed", "contacted", "in_discussion", "proposal_sent", "converted", "closed"];
  const pathways = ["career", "freelance", "research"];

  return (
    <>
      <AdminPageHeader
        title="Inquiries (CRM)"
        description="Every contact-form submission with pathway tracking, status workflow, private notes and follow-up activity. Inquiry details are admin-only and never exposed publicly."
        actions={
          <Button variant="outline" asChild className="h-11">
            <a href={`/api/admin/inquiries/export?${exportQuery.toString()}`} download>
              <Download className="size-4" aria-hidden="true" />
              Export CSV
            </a>
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <form className="relative min-w-[220px] flex-1 sm:max-w-sm" action="/admin/inquiries">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
          <Input type="search" name="q" defaultValue={q} placeholder="Search name, email, subject, message…" aria-label="Search inquiries" className="h-11 pl-9" />
          {status ? <input type="hidden" name="status" value={status} /> : null}
          {pathway ? <input type="hidden" name="pathway" value={pathway} /> : null}
          <input type="hidden" name="archived" value={archived} />
        </form>
        <form action="/admin/inquiries" className="flex flex-wrap items-center gap-2">
          <select name="status" defaultValue={status} aria-label="Filter by status" className="h-11 rounded-md border border-input bg-transparent px-3 text-sm">
            <option value="">All statuses</option>
            {statuses.map((option) => <option key={option} value={option}>{option.replace("_", " ")}</option>)}
          </select>
          <select name="pathway" defaultValue={pathway} aria-label="Filter by pathway" className="h-11 rounded-md border border-input bg-transparent px-3 text-sm">
            <option value="">All pathways</option>
            {pathways.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
          <select name="archived" defaultValue={archived} aria-label="Archive filter" className="h-11 rounded-md border border-input bg-transparent px-3 text-sm">
            <option value="active">Active</option>
            <option value="archived">Archived</option>
            <option value="all">All</option>
          </select>
          <Button type="submit" variant="outline" className="h-11">Apply filters</Button>
        </form>
      </div>

      <p className="mt-4 text-sm text-ink-muted" aria-live="polite">
        {total === 0 ? "No inquiries match the current filters." : `${total} ${total === 1 ? "inquiry" : "inquiries"}`}
      </p>

      {rows.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-border-strong bg-card px-6 py-14 text-center">
          <p className="font-heading text-lg font-semibold text-foreground">No inquiries yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-ink-muted">
            Messages sent through the public contact form appear here with full CRM tooling. The pipeline is live — submissions persist, send email records and land in this list.
          </p>
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-bg-subtle text-xs uppercase tracking-wide text-ink-muted">
                <th scope="col" className="px-4 py-3 font-semibold">Subject</th>
                <th scope="col" className="hidden px-4 py-3 font-semibold md:table-cell">From</th>
                <th scope="col" className="hidden px-4 py-3 font-semibold sm:table-cell">Pathway</th>
                <th scope="col" className="hidden px-4 py-3 font-semibold lg:table-cell">Received</th>
                <th scope="col" className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((inquiry) => (
                <tr key={inquiry.id} className="border-b border-border last:border-0 hover:bg-bg-subtle/60">
                  <td className="max-w-[200px] px-4 py-3 sm:max-w-[280px]">
                    <Link href={`/admin/inquiries/${inquiry.id}`} className="break-words font-medium text-ink underline-offset-2 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50">
                      {inquiry.subject}
                    </Link>
                    <p className="truncate text-xs text-ink-faint md:hidden">{inquiry.name} · {inquiry.email}</p>
                  </td>
                  <td className="hidden max-w-[220px] px-4 py-3 md:table-cell">
                    <p className="truncate text-ink-muted">{inquiry.name}</p>
                    <p className="truncate text-xs text-ink-faint">{inquiry.email}</p>
                  </td>
                  <td className="hidden px-4 py-3 text-ink-muted sm:table-cell">{inquiry.pathway}</td>
                  <td className="hidden px-4 py-3 text-xs text-ink-muted lg:table-cell">
                    {inquiry.createdAt.toLocaleString("en-GB", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3"><InquiryStatusBadge status={inquiry.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 ? (
        <nav aria-label="Inquiries pagination" className="mt-4 flex flex-wrap items-center justify-between gap-2">
          {page <= 1 ? (
            <Button variant="outline" className="h-11" disabled>
              Previous
            </Button>
          ) : (
            <Button variant="outline" asChild className="h-11">
              <Link href={pageHref(page - 1)}>Previous</Link>
            </Button>
          )}
          <p className="text-sm text-ink-muted">Page {page} of {totalPages}</p>
          {page >= totalPages ? (
            <Button variant="outline" className="h-11" disabled>
              Next
            </Button>
          ) : (
            <Button variant="outline" asChild className="h-11">
              <Link href={pageHref(page + 1)}>Next</Link>
            </Button>
          )}
        </nav>
      ) : null}
    </>
  );
}
