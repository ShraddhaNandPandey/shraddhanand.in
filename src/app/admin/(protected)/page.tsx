import { guardAdminPage } from "@/lib/admin/page-guard";
import {
  ArrowRight,
  FileText,
  FolderKanban,
  ImageIcon,
  Inbox,
  MessageSquareText,
  Plus,
  Sparkles,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/adapters/db";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { fromJson } from "@/lib/serialize";

export const metadata: Metadata = { title: "Dashboard" };

export const dynamic = "force-dynamic";

/**
 * Dashboard (v2 §9.2 #1) — REAL database statistics only. Nothing is
 * fabricated: analytics numbers come from AnalyticsEvent rows (an empty
 * state appears when collection has produced nothing), AI usage comes from
 * AIConversation/AIMessage rows (zero until Phase 5 activates the
 * assistant), and availability comes from the Profile row.
 */

function StatCard({
  label,
  value,
  hint,
  href,
  icon: Icon,
}: {
  label: string;
  value: string;
  hint?: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <Link
      href={href}
      className="group flex flex-col gap-2 rounded-xl border border-border bg-card p-5 shadow-e1 outline-none transition-all duration-250 hover:-translate-y-0.5 hover:shadow-e2 focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <div className="flex items-center justify-between">
        <span className="flex size-10 items-center justify-center rounded-lg bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <ArrowRight className="size-4 text-ink-faint transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </div>
      <p className="mt-1 font-heading text-2xl font-semibold text-foreground">{value}</p>
      <p className="text-sm font-medium text-ink-muted">{label}</p>
      {hint ? <p className="text-xs text-ink-faint">{hint}</p> : null}
    </Link>
  );
}

const ACTION_LABELS: Record<string, string> = {
  "admin.setup": "First admin created",
  "auth.login": "Signed in",
  "auth.logout": "Signed out",
  "auth.password_change": "Password changed",
  "auth.session_revoked": "Session revoked",
  "availability.quick_toggle": "Availability toggled",
};

function auditLabel(action: string, entityLabel: string | null): string {
  return ACTION_LABELS[action] ?? `${action.replace(/\./g, " · ")}${entityLabel ? ` — ${entityLabel}` : ""}`;
}

export default async function AdminDashboardPage() {
  const pageGuard = await guardAdminPage();
  if ("screen" in pageGuard) return pageGuard.screen;
  const since7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [
    projectsPublished,
    projectsDraft,
    postsPublished,
    postsDraft,
    researchCount,
    newInquiries,
    inquiriesByStatus,
    conversations,
    messages,
    mediaCount,
    profile,
    homeSections,
    recentInquiries,
    recentAudit,
    pageViews,
    contactSubmits,
  ] = await Promise.all([
    db.project.count({ where: { deletedAt: null, publicationStatus: "published" } }),
    db.project.count({ where: { deletedAt: null, publicationStatus: { not: "published" } } }),
    db.blogPost.count({ where: { deletedAt: null, status: "published" } }),
    db.blogPost.count({ where: { deletedAt: null, status: { not: "published" } } }),
    db.research.count({ where: { deletedAt: null } }),
    db.inquiry.count({ where: { createdAt: { gte: since7d } } }),
    db.inquiry.groupBy({ by: ["status"], _count: { _all: true } }),
    db.aIConversation.count({ where: { createdAt: { gte: since7d } } }),
    db.aIMessage.count({ where: { createdAt: { gte: since7d } } }),
    db.mediaAsset.count({ where: { deletedAt: null } }),
    db.profile.findUnique({ where: { id: "profile" } }),
    db.homeSection.findMany({ orderBy: { sortOrder: "asc" } }),
    db.inquiry.findMany({ orderBy: { createdAt: "desc" }, take: 5 }),
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 8 }),
    db.analyticsEvent.count({ where: { eventType: "page_view", createdAt: { gte: since7d } } }),
    db.analyticsEvent.count({ where: { eventType: "contact_submit", createdAt: { gte: since7d } } }),
  ]);

  const inquiryStatusLine = inquiriesByStatus
    .filter((group) => group.status !== "new")
    .map((group) => `${group._count._all} ${group.status.replace("_", " ")}`)
    .join(" · ");

  const enabledSections = homeSections.filter((section) => section.isEnabled);

  return (
    <>
      <AdminPageHeader
        title="Dashboard"
        description="Everything on the public site is managed from here. All numbers below come from real database records — nothing is estimated or fabricated."
      />

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={FolderKanban} label="Published projects" value={String(projectsPublished)} hint={`${projectsDraft} in draft/archive`} href="/admin/projects" />
        <StatCard icon={FileText} label="Published articles" value={String(postsPublished)} hint={`${postsDraft} in draft/scheduled`} href="/admin/blog" />
        <StatCard icon={Sparkles} label="Research entries" value={String(researchCount)} href="/admin/research" />
        <StatCard icon={Inbox} label="New inquiries (7 days)" value={String(newInquiries)} hint={inquiryStatusLine || "No other inquiries yet"} href="/admin/inquiries" />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={MessageSquareText} label="AI conversations (7 days)" value={String(conversations)} hint={conversations === 0 ? "The assistant activates in Phase 5 — usage will show here." : `${messages} messages`} href="/admin/ai-assistant" />
        <StatCard icon={ImageIcon} label="Media assets" value={String(mediaCount)} href="/admin/media" />
        <StatCard icon={FileText} label="Page views (7 days)" value={String(pageViews)} hint={pageViews === 0 ? "Real page_view events appear as visitors browse the site." : undefined} href="/admin/analytics" />
        <StatCard icon={Inbox} label="Contact submissions (7 days)" value={String(contactSubmits)} href="/admin/analytics" />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        {/* Availability */}
        <section aria-labelledby="dash-availability" className="rounded-xl border border-border bg-card p-5 shadow-e1">
          <h2 id="dash-availability" className="font-heading text-base font-semibold text-foreground">Availability (live on the public site)</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <div className="min-w-0 rounded-lg border border-border bg-bg-subtle p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-faint">Employment</p>
              <Badge variant="outline" className="mt-2 max-w-full whitespace-normal border-success/30 bg-success-tint text-left text-success">
                {profile?.employmentLabel ?? "—"}
              </Badge>
              <p className="mt-2 text-xs text-ink-faint">status: {profile?.employmentStatus ?? "—"}</p>
            </div>
            <div className="min-w-0 rounded-lg border border-border bg-bg-subtle p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-faint">Freelance</p>
              <Badge variant="outline" className="mt-2 max-w-full whitespace-normal border-brand-600/30 bg-brand-100 text-left text-brand-900">
                {profile?.freelanceLabel ?? "—"}
              </Badge>
              <p className="mt-2 text-xs text-ink-faint">status: {profile?.freelanceStatus ?? "—"}</p>
            </div>
          </div>
          <Button asChild variant="outline" className="mt-4 h-11">
            <Link href="/admin/availability">Manage availability wording</Link>
          </Button>
        </section>

        {/* Homepage section status */}
        <section aria-labelledby="dash-homepage" className="rounded-xl border border-border bg-card p-5 shadow-e1">
          <h2 id="dash-homepage" className="font-heading text-base font-semibold text-foreground">Homepage sections</h2>
          <ul className="mt-4 flex flex-col gap-2">
            {homeSections.slice(0, 10).map((section) => (
              <li key={section.id} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-bg-subtle px-3 py-2">
                <span className="text-sm text-ink">{section.title}</span>
                <Badge variant="outline" className={section.isEnabled ? "border-success/30 bg-success-tint text-success" : "border-border bg-bg-subtle text-ink-muted"}>
                  {section.isEnabled ? "live" : "hidden"}
                </Badge>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-ink-faint">
            {enabledSections.length} of {homeSections.length} sections live ·{" "}
            <Link href="/admin/homepage" className="text-brand-600 underline-offset-2 hover:underline dark:text-brand-300">
              reorder or toggle in Homepage module
            </Link>
          </p>
        </section>

        {/* Recent inquiries */}
        <section aria-labelledby="dash-inquiries" className="rounded-xl border border-border bg-card p-5 shadow-e1">
          <div className="flex items-center justify-between">
            <h2 id="dash-inquiries" className="font-heading text-base font-semibold text-foreground">Recent inquiries</h2>
            <Link href="/admin/inquiries" className="text-sm font-medium text-brand-600 underline-offset-2 hover:underline dark:text-brand-300">
              Open CRM
            </Link>
          </div>
          {recentInquiries.length === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed border-border-strong px-4 py-8 text-center">
              <p className="text-sm text-ink-muted">No inquiries yet.</p>
              <p className="mt-1 text-xs text-ink-faint">
                Messages sent through the contact form appear here with full CRM tooling.
              </p>
            </div>
          ) : (
            <ul className="mt-4 flex flex-col gap-2">
              {recentInquiries.map((inquiry) => (
                <li key={inquiry.id}>
                  <Link
                    href={`/admin/inquiries/${inquiry.id}`}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border bg-bg-subtle px-3 py-2.5 outline-none hover:border-border-strong focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-ink">{inquiry.subject}</span>
                      <span className="block truncate text-xs text-ink-faint">
                        {inquiry.name} · {inquiry.pathway} · {inquiry.createdAt.toLocaleDateString("en-GB", { month: "short", day: "numeric" })}
                      </span>
                    </span>
                    <Badge variant="outline" className={inquiry.status === "new" ? "border-info/30 bg-info-tint text-info" : "border-border bg-bg-subtle text-ink-muted"}>
                      {inquiry.status}
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent activity (audit trail) */}
        <section aria-labelledby="dash-activity" className="rounded-xl border border-border bg-card p-5 shadow-e1">
          <div className="flex items-center justify-between">
            <h2 id="dash-activity" className="font-heading text-base font-semibold text-foreground">Recent activity</h2>
            <Link href="/admin/security" className="text-sm font-medium text-brand-600 underline-offset-2 hover:underline dark:text-brand-300">
              Full audit log
            </Link>
          </div>
          <ol className="mt-4 flex flex-col gap-2">
            {recentAudit.map((entry) => (
              <li key={entry.id} className="flex items-baseline justify-between gap-3 border-b border-border pb-2 last:border-0">
                <span className="min-w-0 break-words text-sm text-ink">{auditLabel(entry.action, entry.entityLabel)}</span>
                <span className="shrink-0 text-xs text-ink-faint">
                  {entry.createdAt.toLocaleString("en-GB", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {/* Quick actions */}
      <section aria-labelledby="dash-quick" className="mt-8 rounded-xl border border-border bg-card p-5 shadow-e1">
        <h2 id="dash-quick" className="font-heading text-base font-semibold text-foreground">Quick actions</h2>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button asChild className="h-11">
            <Link href="/admin/projects/new">
              <Plus className="size-4" aria-hidden="true" /> New project
            </Link>
          </Button>
          <Button asChild variant="outline" className="h-11">
            <Link href="/admin/blog/new">
              <Plus className="size-4" aria-hidden="true" /> New article
            </Link>
          </Button>
          <Button asChild variant="outline" className="h-11">
            <Link href="/admin/research/new">
              <Plus className="size-4" aria-hidden="true" /> New research entry
            </Link>
          </Button>
          <Button asChild variant="outline" className="h-11">
            <Link href="/admin/media">
              <ImageIcon className="size-4" aria-hidden="true" /> Upload media
            </Link>
          </Button>
          <Button asChild variant="outline" className="h-11">
            <Link href="/admin/profile">Edit profile</Link>
          </Button>
        </div>
      </section>
    </>
  );
}
