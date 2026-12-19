import { guardAdminPage } from "@/lib/admin/page-guard";
import { BarChart3, Eye, FileText, Inbox, MessageSquareText } from "lucide-react";
import type { Metadata } from "next";
import { db } from "@/lib/adapters/db";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";

export const metadata: Metadata = { title: "Analytics" };
export const dynamic = "force-dynamic";

/**
 * Analytics (v2 §9.2 #20) — ONLY real collected events (first-party
 * page_view / contact / resume events, AI usage rows). Nothing is modeled,
 * estimated or fabricated; empty data renders an explicit empty state.
 */
export default async function AdminAnalyticsPage() {
  const pageGuard = await guardAdminPage();
  if ("screen" in pageGuard) return pageGuard.screen;
  const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [pageViews30d, topPaths, eventsByType, aiConversations, aiMessages, contactSubmits, settings] = await Promise.all([
    db.analyticsEvent.count({ where: { eventType: "page_view", createdAt: { gte: since30d } } }),
    db.analyticsEvent.groupBy({ by: ["path"], where: { eventType: "page_view", createdAt: { gte: since30d } }, _count: { _all: true }, orderBy: { _count: { path: "desc" } }, take: 8 }),
    db.analyticsEvent.groupBy({ by: ["eventType"], _count: { _all: true }, orderBy: { _count: { eventType: "desc" } } }),
    db.aIConversation.count(),
    db.aIMessage.count(),
    db.analyticsEvent.count({ where: { eventType: "contact_submit", createdAt: { gte: since30d } } }),
    db.siteSettings.findUnique({ where: { id: "site" } }),
  ]);

  const hasAnyData = eventsByType.length > 0;

  const cards = [
    { label: "Page views (30 days)", value: pageViews30d, icon: Eye, hint: "First-party events — no cookies, no fingerprinting." },
    { label: "Contact submissions (30 days)", value: contactSubmits, icon: Inbox, hint: "Real inquiry records in the CRM." },
    { label: "AI conversations", value: aiConversations, icon: MessageSquareText, hint: aiConversations === 0 ? "Zero until the Phase 5 assistant activates." : undefined },
    { label: "AI messages", value: aiMessages, icon: FileText, hint: aiMessages === 0 ? "Token accounting starts with Phase 5." : undefined },
  ];

  return (
    <>
      <AdminPageHeader
        title="Analytics"
        description="Real, privacy-conscious first-party data only — page views, contact funnel steps and (from Phase 5) AI usage. Visitor counts are never estimated, modeled or fabricated."
      />

      {!hasAnyData ? (
        <div className="rounded-xl border border-dashed border-border-strong bg-card px-6 py-14 text-center">
          <BarChart3 className="mx-auto size-8 text-ink-faint" aria-hidden="true" />
          <p className="mt-3 font-heading text-lg font-semibold text-foreground">No analytics data has been collected yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-ink-muted">
            Collection is active only while it is enabled in Settings. As visitors browse the public site, real page_view events appear here — nothing else is ever shown.
          </p>
          {!settings?.analyticsEnabled ? (
            <p className="mt-3 inline-block rounded-lg border border-warning/30 bg-warning-tint px-3 py-2 text-xs text-warning">
              Analytics collection is currently switched OFF in Settings.
            </p>
          ) : null}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {cards.map((card) => (
              <div key={card.label} className="rounded-xl border border-border bg-card p-5 shadow-e1">
                <span className="flex size-10 items-center justify-center rounded-lg bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                  <card.icon className="size-5" aria-hidden="true" />
                </span>
                <p className="mt-3 font-heading text-2xl font-semibold text-foreground">{card.value}</p>
                <p className="text-sm font-medium text-ink-muted">{card.label}</p>
                {card.hint ? <p className="mt-1 text-xs text-ink-faint">{card.hint}</p> : null}
              </div>
            ))}
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <section aria-labelledby="top-paths" className="rounded-xl border border-border bg-card p-5 shadow-e1">
              <h2 id="top-paths" className="font-heading text-base font-semibold text-foreground">Top pages (30 days)</h2>
              {topPaths.length === 0 ? (
                <p className="mt-4 text-sm text-ink-muted">No page-view events yet.</p>
              ) : (
                <ol className="mt-4 flex flex-col gap-2">
                  {topPaths.filter((row) => row.path).map((row) => {
                    const max = topPaths[0]?._count._all ?? 1;
                    const width = Math.max(4, Math.round((row._count._all / max) * 100));
                    return (
                      <li key={row.path ?? "unknown"} className="flex items-center gap-3">
                        <span className="w-24 shrink-0 truncate font-mono text-xs text-ink-muted sm:w-36 xl:w-40">{row.path}</span>
                        <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-bg-subtle" aria-hidden="true">
                          <span className="block h-full rounded-full bg-brand-500" style={{ width: `${width}%` }} />
                        </span>
                        <span className="w-10 shrink-0 text-right text-xs font-medium text-ink">{row._count._all}</span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>

            <section aria-labelledby="event-mix" className="rounded-xl border border-border bg-card p-5 shadow-e1">
              <h2 id="event-mix" className="font-heading text-base font-semibold text-foreground">All collected events</h2>
              <ul className="mt-4 flex flex-col gap-2">
                {eventsByType.map((row) => (
                  <li key={row.eventType} className="flex items-center justify-between rounded-lg border border-border bg-bg-subtle px-3 py-2 text-sm">
                    <span className="font-mono text-xs text-ink-muted">{row.eventType}</span>
                    <span className="font-medium text-ink">{row._count._all}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
    </>
  );
}
