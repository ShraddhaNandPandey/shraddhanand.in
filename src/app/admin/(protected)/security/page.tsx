import { guardAdminPage } from "@/lib/admin/page-guard";
import type { Metadata } from "next";
import { listSessions } from "@/lib/adapters/auth";
import { readAuditLog } from "@/lib/admin/audit";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { PasswordChangeForm } from "@/components/admin/PasswordChangeForm";
import { RevokeSessionButton } from "@/components/admin/RevokeSessionButton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Security" };
export const dynamic = "force-dynamic";

function SessionStatus({ session, current }: { session: { expiresAt: Date; revokedAt: Date | null }; current: boolean }) {
  if (session.revokedAt) return <Badge variant="outline" className="border-border bg-bg-subtle text-ink-muted">revoked</Badge>;
  if (session.expiresAt.getTime() <= Date.now()) return <Badge variant="outline" className="border-border bg-bg-subtle text-ink-muted">expired</Badge>;
  return <Badge variant="outline" className={current ? "border-success/30 bg-success-tint text-success" : "border-info/30 bg-info-tint text-info"}>{current ? "this session" : "active"}</Badge>;
}

const AUDIT_PAGE_SIZE = 20;

export default async function AdminSecurityPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; action?: string }>;
}) {
  const pageGuard = await guardAdminPage();
  if ("screen" in pageGuard) return pageGuard.screen;
  const { session } = pageGuard;
  const { page: pageParam, action: actionFilter } = await searchParams;
  const sessions = await listSessions(session.admin.id);
  const page = Math.max(1, Number(pageParam ?? "1") || 1);
  const audit = await readAuditLog({ page, pageSize: AUDIT_PAGE_SIZE, action: actionFilter });
  const totalPages = Math.max(1, Math.ceil(audit.total / AUDIT_PAGE_SIZE));

  return (
    <>
      <AdminPageHeader
        title="Security"
        description="Password management, session control and the audit trail of every mutation. Audit records are never publicly accessible and never contain credentials, tokens or confidential content."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="security-password" className="rounded-xl border border-border bg-card p-5 shadow-e1">
          <h2 id="security-password" className="font-heading text-base font-semibold text-foreground">Change password</h2>
          <p className="mb-4 mt-1 text-sm text-ink-muted">scrypt-hashed with a per-password salt. Minimum 12 characters.</p>
          <PasswordChangeForm />
        </section>

        <section aria-labelledby="security-sessions" className="rounded-xl border border-border bg-card p-5 shadow-e1">
          <h2 id="security-sessions" className="font-heading text-base font-semibold text-foreground">Active sessions</h2>
          <p className="mb-4 mt-1 text-sm text-ink-muted">Sessions expire after 7 days. Revocation is immediate and server-side.</p>
          <ul className="flex flex-col gap-2">
            {sessions.map((item) => {
              const current = item.id === session.sessionId;
              return (
                <li key={item.id} className="rounded-lg border border-border bg-bg-subtle px-3 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink">
                        {current ? "This browser session" : `Session ${item.id.slice(0, 8)}…`}
                      </p>
                      <p className="text-xs text-ink-faint">
                        Created {item.createdAt.toLocaleString("en-GB", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                        {" · "}Last seen {item.lastSeenAt.toLocaleString("en-GB", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                        {item.ipAddress ? ` · IP ${item.ipAddress}` : " · IP unattributed"}
                      </p>
                      {item.userAgent ? <p className="mt-0.5 max-w-sm truncate text-xs text-ink-faint">{item.userAgent}</p> : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <SessionStatus session={item} current={current} />
                      {!item.revokedAt ? <RevokeSessionButton sessionId={item.id} current={current} /> : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <section aria-labelledby="security-audit" className="mt-8 rounded-xl border border-border bg-card p-5 shadow-e1">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="security-audit" className="font-heading text-base font-semibold text-foreground">Audit log</h2>
            <p className="mt-1 text-sm text-ink-muted">{audit.total} recorded mutation{audit.total === 1 ? "" : "s"} — actor, action, entity, safe change metadata and request context where trustworthy.</p>
          </div>
          <form className="flex w-full flex-wrap items-center gap-2 sm:w-auto" action="/admin/security">
            <label className="text-xs text-ink-muted" htmlFor="audit-action-filter">Action filter</label>
            <input
              id="audit-action-filter"
              name="action"
              defaultValue={actionFilter ?? ""}
              placeholder="e.g. project.create"
              className="h-10 w-full min-w-0 flex-1 rounded-md border border-input bg-transparent px-3 text-sm sm:w-48 sm:flex-none"
            />
            <Button type="submit" variant="outline" className="h-10">Filter</Button>
          </form>
        </div>

        {audit.rows.length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed border-border-strong px-4 py-8 text-center text-sm text-ink-muted">
            No audit entries{actionFilter ? " for this filter" : " yet"} — every mutation writes one automatically.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs uppercase tracking-wide text-ink-muted">
                  <th scope="col" className="py-2 pr-4 font-semibold">When</th>
                  <th scope="col" className="py-2 pr-4 font-semibold">Actor</th>
                  <th scope="col" className="py-2 pr-4 font-semibold">Action</th>
                  <th scope="col" className="py-2 pr-4 font-semibold">Entity</th>
                  <th scope="col" className="py-2 font-semibold">Change metadata</th>
                </tr>
              </thead>
              <tbody>
                {audit.rows.map((entry) => (
                  <tr key={entry.id} className="border-b border-border last:border-0">
                    <td className="py-2.5 pr-4 text-xs text-ink-muted">
                      {entry.createdAt.toLocaleString("en-GB", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-ink-muted">{entry.actorLabel ?? "system"}</td>
                    <td className="py-2.5 pr-4"><code className="rounded bg-bg-subtle px-1.5 py-0.5 text-xs">{entry.action}</code></td>
                    <td className="py-2.5 pr-4 text-xs text-ink">
                      {entry.entityType}
                      {entry.entityLabel ? ` — ${entry.entityLabel}` : ""}
                    </td>
                    <td className="max-w-[280px] truncate py-2.5 font-mono text-xs text-ink-faint">{entry.metadataJson ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 ? (
          <nav aria-label="Audit log pagination" className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <Button variant="outline" className="h-11" disabled={page <= 1} asChild={false}>
              <a href={`/admin/security?page=${page - 1}${actionFilter ? `&action=${encodeURIComponent(actionFilter)}` : ""}`}>Previous</a>
            </Button>
            <p className="text-sm text-ink-muted">Page {page} of {totalPages}</p>
            <Button variant="outline" className="h-11">
              <a href={`/admin/security?page=${page + 1}${actionFilter ? `&action=${encodeURIComponent(actionFilter)}` : ""}`}>Next</a>
            </Button>
          </nav>
        ) : null}
      </section>
    </>
  );
}
