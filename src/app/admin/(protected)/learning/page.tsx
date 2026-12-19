import { ExternalLink, Flame, IndianRupee, Lock, Plus, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import {
  LearningRowLinks,
  LearningTierToggle,
} from "@/components/admin/LearningRowActions";
import { LearningSubscribersPanel } from "@/components/admin/LearningSubscribersPanel";
import { Button } from "@/components/ui/button";
import { guardAdminPage } from "@/lib/admin/page-guard";
import { getAllLearningEntriesAdmin } from "@/lib/learning-db";
import { isRazorpayConfigured } from "@/lib/razorpay";

export const metadata: Metadata = { title: "Daily Learning" };
export const dynamic = "force-dynamic";

export default async function AdminLearningPage() {
  const pageGuard = await guardAdminPage();
  if ("screen" in pageGuard) return pageGuard.screen;

  const {
    entries,
    stats,
    subscriberCount,
    activeProCount,
    subscribers,
    totalRevenuePaise,
    payments,
  } = await getAllLearningEntriesAdmin();
  const proCount = entries.filter((e) => e.accessTier === "subscriber").length;
  const razorpayEnabled = isRazorpayConfigured();
  const totalRevenueInr = Math.round(totalRevenuePaise / 100);

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        title="Daily Learning"
        description="Log daily engineering concepts in plain language, track your streak, and flip notes between Free and Subscriber-Only in one click."
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" asChild className="h-9 rounded-none font-mono text-xs">
              <Link href="/learning" target="_blank">
                View Public Log
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild className="h-9 rounded-none font-mono text-xs uppercase tracking-[0.1em]">
              <Link href="/admin/learning/new">
                <Plus className="size-3.5" aria-hidden="true" />
                Log Today&apos;s Concept
              </Link>
            </Button>
          </div>
        }
      />

      {/* Personal Streak & Monetization Telemetry */}
      <div className="grid grid-cols-2 gap-px border border-border bg-border font-mono lg:grid-cols-5">
        <div className="bg-card p-4">
          <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.12em] text-ink-faint">
            <Flame className="size-3.5 text-warning" aria-hidden="true" />
            Current Streak
          </p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
            {stats.currentStreak} days
          </p>
        </div>
        <div className="bg-card p-4">
          <p className="text-[10px] uppercase tracking-[0.12em] text-ink-faint">Published Notes</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
            {stats.totalEntries}
          </p>
        </div>
        <div className="bg-card p-4">
          <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.12em] text-ink-faint">
            <Lock className="size-3 text-warning" aria-hidden="true" />
            Subscriber-Only
          </p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">{proCount}</p>
        </div>
        <div className="bg-card p-4">
          <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.12em] text-ink-faint">
            <Users className="size-3.5 text-success" aria-hidden="true" />
            Pro Members / Total
          </p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
            {activeProCount}{" "}
            <span className="text-xs font-normal text-ink-faint">/ {subscriberCount}</span>
          </p>
        </div>
        <div className="col-span-2 bg-card p-4 lg:col-span-1">
          <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.12em] text-ink-faint">
            <IndianRupee className="size-3 text-success" aria-hidden="true" />
            Razorpay Revenue
          </p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
            ₹{totalRevenueInr.toLocaleString("en-IN")}
          </p>
        </div>
      </div>

      {/* Entries Table */}
      {entries.length === 0 ? (
        <div className="border border-border bg-card p-10 text-center">
          <p className="font-heading text-base font-semibold uppercase text-foreground">
            No learning entries yet
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            Start your streak today by posting your first plain-language concept note.
          </p>
          <Button asChild className="mt-5 h-10 rounded-none font-mono text-xs uppercase tracking-[0.12em]">
            <Link href="/admin/learning/new">
              <Plus className="size-3.5" aria-hidden="true" />
              Create first entry
            </Link>
          </Button>
        </div>
      ) : (
        <div className="overflow-x-auto border border-border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-bg-subtle font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Concept</th>
                <th className="px-4 py-3">Topic</th>
                <th className="px-4 py-3">Access (Click to Toggle)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {entries.map((entry) => (
                <tr key={entry.id} className="hover:bg-bg-subtle/50">
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs tabular-nums text-ink-muted">
                    {entry.date}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-foreground">{entry.title}</p>
                    <p className="line-clamp-1 text-xs text-ink-muted">{entry.summary}</p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-ink-muted">
                    {entry.topic}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <LearningTierToggle id={entry.id} accessTier={entry.accessTier} />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-[10px] uppercase text-ink-muted">
                    {entry.publicationStatus}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <LearningRowLinks
                      id={entry.id}
                      slug={entry.slug}
                      title={entry.title}
                      accessTier={entry.accessTier}
                      isPublished={entry.publicationStatus === "published"}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Subscribers & Pro Access Management */}
      <LearningSubscribersPanel
        subscribers={subscribers}
        subscriberCount={subscriberCount}
        razorpayEnabled={razorpayEnabled}
      />

      {/* Razorpay Payments & Revenue Ledger */}
      <div className="border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border bg-bg-subtle px-4 py-3">
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground">
            Recent Razorpay Payments ({payments.length})
          </h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-faint">
            Total Paid: ₹{totalRevenueInr.toLocaleString("en-IN")}
          </span>
        </div>
        {payments.length === 0 ? (
          <p className="px-4 py-6 text-sm text-ink-muted">
            No Razorpay payments recorded yet. Paid orders and webhook captures will appear here
            automatically.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
                <tr>
                  <th className="px-4 py-2.5">Member</th>
                  <th className="px-4 py-2.5">Plan</th>
                  <th className="px-4 py-2.5">Amount</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Order / Payment ID</th>
                  <th className="px-4 py-2.5 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {payments.map((pay) => (
                  <tr key={pay.id} className="hover:bg-bg-subtle/40">
                    <td className="px-4 py-2.5 font-mono text-xs text-foreground">
                      {pay.subscriberEmail}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-ink-muted">
                      {pay.planCode} ({pay.periodDays}d)
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs font-semibold tabular-nums text-foreground">
                      ₹{Math.round(pay.amountPaise / 100)}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[10px] uppercase">
                      <span
                        className={
                          pay.status === "paid"
                            ? "border border-success/40 bg-success-tint px-1.5 py-0.5 font-semibold text-success"
                            : pay.status === "refunded" || pay.status === "failed"
                              ? "border border-error/40 bg-error/10 px-1.5 py-0.5 font-semibold text-error"
                              : "border border-border bg-bg-subtle px-1.5 py-0.5 text-ink-muted"
                        }
                      >
                        {pay.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[10px] text-ink-faint">
                      {pay.providerPaymentId ?? pay.providerOrderId}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums text-ink-faint">
                      {(pay.paidAt ?? pay.createdAt).slice(0, 10)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
