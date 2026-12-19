import { guardAdminPage } from "@/lib/admin/page-guard";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/adapters/db";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { DeleteNoteButton, InquiryActions, InquiryStatusBadge } from "@/components/admin/InquiryActions";

export const metadata: Metadata = { title: "Inquiry" };
export const dynamic = "force-dynamic";

/**
 * Inquiry detail (v2 §9.2 #14) — full message, delivery log, status
 * workflow, private notes and follow-up activity. Admin-only: this route is
 * behind the (protected) guard and its actions call requireAdmin().
 */
export default async function AdminInquiryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const pageGuard = await guardAdminPage();
  if ("screen" in pageGuard) return pageGuard.screen;
  const { id } = await params;
  const inquiry = await db.inquiry.findUnique({
    where: { id },
    include: {
      notes: { orderBy: { createdAt: "desc" }, include: { createdBy: { select: { name: true, email: true } } } },
      messageLogs: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!inquiry) notFound();

  return (
    <>
      <AdminPageHeader
        title={inquiry.subject}
        description={`${inquiry.name} · ${inquiry.email}${inquiry.organization ? ` · ${inquiry.organization}` : ""} · received ${inquiry.createdAt.toLocaleString("en-GB", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" })}`}
        backHref="/admin/inquiries"
        actions={<InquiryStatusBadge status={inquiry.status} />}
      />

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-6">
          <section aria-labelledby="inquiry-message" className="rounded-xl border border-border bg-card p-5 shadow-e1">
            <div className="flex flex-wrap items-center gap-2 pb-3">
              <h2 id="inquiry-message" className="font-heading text-base font-semibold text-foreground">Message</h2>
              <InquiryStatusBadge status={inquiry.status} />
              <span className="rounded-full border border-border bg-bg-subtle px-2.5 py-0.5 text-xs text-ink-muted">{inquiry.pathway}</span>
              {inquiry.topic ? <span className="rounded-full border border-border bg-bg-subtle px-2.5 py-0.5 text-xs text-ink-muted">{inquiry.topic}</span> : null}
            </div>
            <p className="whitespace-pre-line text-sm leading-relaxed text-ink">{inquiry.message}</p>
            <dl className="mt-4 grid gap-2 border-t border-border pt-4 text-xs text-ink-muted sm:grid-cols-2">
              <div><dt className="font-semibold text-ink">Reference</dt><dd>{inquiry.referenceUrl ?? "—"}</dd></div>
              <div><dt className="font-semibold text-ink">Source IP</dt><dd>{inquiry.sourceIp ?? "unattributed"}</dd></div>
              <div className="sm:col-span-2"><dt className="font-semibold text-ink">User agent</dt><dd className="break-all">{inquiry.userAgent ?? "—"}</dd></div>
            </dl>
          </section>

          <section aria-labelledby="inquiry-threads" className="rounded-xl border border-border bg-card p-5 shadow-e1">
            <h2 id="inquiry-threads" className="font-heading text-base font-semibold text-foreground">Notes and follow-ups</h2>
            {inquiry.notes.length === 0 ? (
              <p className="mt-3 rounded-lg border border-dashed border-border-strong px-4 py-6 text-center text-sm text-ink-muted">
                No internal notes yet — anything written here stays private to this CRM.
              </p>
            ) : (
              <ul className="mt-3 flex flex-col gap-2">
                {inquiry.notes.map((note) => (
                  <li key={note.id} className="rounded-lg border border-border bg-bg-subtle px-3 py-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${note.kind === "follow_up" ? "border-brand-600/30 bg-brand-100 text-brand-900" : "border-border bg-card text-ink-muted"}`}>
                        {note.kind === "follow_up" ? "follow-up" : "note"}
                      </span>
                      <span className="text-xs text-ink-faint">
                        {note.createdAt.toLocaleString("en-GB", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                        {note.createdBy ? ` · ${note.createdBy.name}` : ""}
                      </span>
                      <DeleteNoteButton noteId={note.id} />
                    </div>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink">{note.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="flex flex-col gap-6">
          <InquiryActions inquiryId={inquiry.id} status={inquiry.status} archived={Boolean(inquiry.archivedAt)} />

          <section aria-labelledby="inquiry-delivery" className="rounded-xl border border-border bg-card p-5 shadow-e1">
            <h2 id="inquiry-delivery" className="font-heading text-base font-semibold text-foreground">Email delivery log</h2>
            <p className="mt-1 text-xs text-ink-faint">Durable MessageLog rows (AD-07) — console adapter in the sandbox.</p>
            <ul className="mt-3 flex flex-col gap-2">
              {inquiry.messageLogs.length === 0 ? (
                <li className="text-sm text-ink-muted">No delivery records.</li>
              ) : (
                inquiry.messageLogs.map((log) => (
                  <li key={log.id} className="rounded-lg border border-border bg-bg-subtle px-3 py-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <code className="rounded bg-card px-1.5 py-0.5 font-mono">{log.template}</code>
                      <span className="font-medium text-ink-muted">{log.status}</span>
                    </div>
                    <p className="mt-1 text-ink-faint">to {log.recipient} · via {log.provider} · {log.createdAt.toLocaleString("en-GB", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</p>
                    {log.error ? <p className="mt-1 text-error">{log.error}</p> : null}
                  </li>
                ))
              )}
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}
