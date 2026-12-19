"use client";

import { CheckCircle2, Loader2, ShieldCheck, ShieldOff, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { LearningSubscriberRow } from "@/lib/learning-db";
import {
  grantLearningProAction,
  revokeLearningProAction,
} from "@/server/actions/learning";
import { cn } from "@/lib/utils";

export function LearningSubscribersPanel({
  subscribers,
  subscriberCount,
  razorpayEnabled,
}: {
  subscribers: LearningSubscriberRow[];
  subscriberCount: number;
  razorpayEnabled: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [days, setDays] = useState<30 | 365>(30);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleGrant = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await grantLearningProAction({ email: email.trim(), days });
      if (!res.ok) {
        setFeedback({ kind: "err", text: res.error ?? "Failed to grant Pro access." });
        return;
      }
      setFeedback({
        kind: "ok",
        text: `Granted ${days}-day Pro access to ${email.trim().toLowerCase()}. They can now sign in with Email OTP on /learning.`,
      });
      setEmail("");
      router.refresh();
    });
  };

  const handleRowGrant = (sub: LearningSubscriberRow, grantDays: 30 | 365) => {
    setBusyId(sub.id);
    setFeedback(null);
    startTransition(async () => {
      const res = await grantLearningProAction({ email: sub.email, days: grantDays });
      setBusyId(null);
      if (!res.ok) {
        setFeedback({ kind: "err", text: res.error ?? "Could not activate member." });
        return;
      }
      router.refresh();
    });
  };

  const handleRowRevoke = (sub: LearningSubscriberRow) => {
    setBusyId(sub.id);
    setFeedback(null);
    startTransition(async () => {
      const res = await revokeLearningProAction(sub.id);
      setBusyId(null);
      if (!res.ok) {
        setFeedback({ kind: "err", text: res.error ?? "Could not revoke member." });
        return;
      }
      router.refresh();
    });
  };

  return (
    <div className="border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-bg-subtle px-4 py-3">
        <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground">
          Subscribers &amp; Pro Access ({subscriberCount})
        </h2>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em]",
            razorpayEnabled
              ? "border-success/40 bg-success-tint text-success"
              : "border-warning/40 bg-warning-tint text-warning"
          )}
        >
          {razorpayEnabled
            ? "Razorpay Active · Email OTP Ready"
            : "Add RAZORPAY_KEY_ID in .env · Email OTP Ready"}
        </span>
      </div>

      {/* Quick Manual Pro Grant Bar (for VIPs, UPI transfers, or local OTP testing) */}
      <form
        onSubmit={handleGrant}
        className="flex flex-col gap-2.5 border-b border-border bg-bg-subtle/40 px-4 py-3 md:flex-row md:items-center"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <UserPlus className="size-4 shrink-0 text-ink-faint" aria-hidden="true" />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Grant Pro access by email (e.g. member@domain.com)…"
            className="h-9 w-full min-w-0 flex-1 border border-border bg-background px-3 font-mono text-xs text-foreground outline-none placeholder:text-ink-faint focus-visible:border-foreground"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value) === 365 ? 365 : 30)}
            aria-label="Pro access duration"
            className="h-9 min-w-0 flex-1 border border-border bg-background px-2.5 font-mono text-xs text-foreground outline-none focus-visible:border-foreground sm:flex-none"
          >
            <option value={30}>30 Days (Monthly)</option>
            <option value={365}>365 Days (Yearly)</option>
          </select>
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap border border-foreground bg-foreground px-3.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-background transition-colors hover:bg-transparent hover:text-foreground disabled:opacity-60"
          >
            {isPending && !busyId ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <ShieldCheck className="size-3.5" aria-hidden="true" />
            )}
            <span>Activate Pro</span>
          </button>
        </div>
      </form>

      {feedback ? (
        <div
          role={feedback.kind === "err" ? "alert" : "status"}
          className={cn(
            "flex items-center gap-2 border-b border-border px-4 py-2.5 font-mono text-xs",
            feedback.kind === "ok"
              ? "bg-success-tint text-success"
              : "bg-error/10 text-error"
          )}
        >
          {feedback.kind === "ok" ? (
            <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
          ) : null}
          <span>{feedback.text}</span>
        </div>
      ) : null}

      {subscribers.length === 0 ? (
        <p className="px-4 py-6 text-sm text-ink-muted">
          No subscribers yet. Readers who pay via Razorpay, join the waitlist, or receive manual
          Pro access above will appear here.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead className="border-b border-border font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
              <tr>
                <th className="px-4 py-2.5">Email</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Plan / Source</th>
                <th className="px-4 py-2.5">Valid Until</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {subscribers.map((sub) => {
                const isActive =
                  sub.status === "active" &&
                  (!sub.currentPeriodEnd ||
                    new Date(sub.currentPeriodEnd).getTime() > Date.now());
                const rowLoading = isPending && busyId === sub.id;

                return (
                  <tr key={sub.id} className="hover:bg-bg-subtle/40">
                    <td className="px-4 py-2.5 font-mono text-xs text-foreground">{sub.email}</td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <span
                        className={cn(
                          "inline-flex border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.1em]",
                          isActive
                            ? "border-success/40 bg-success-tint text-success"
                            : "border-border bg-bg-subtle text-ink-muted"
                        )}
                      >
                        {isActive ? "PRO ACTIVE" : sub.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-ink-muted">
                      {sub.planCode ?? "—"}
                      {sub.provider ? ` · ${sub.provider}` : ""}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs tabular-nums text-ink-faint">
                      {sub.currentPeriodEnd ? sub.currentPeriodEnd.slice(0, 10) : "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={rowLoading}
                          onClick={() => handleRowGrant(sub, 30)}
                          className="border border-border bg-card px-2 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-foreground transition-colors hover:border-foreground disabled:opacity-50"
                        >
                          {rowLoading ? "…" : "+30d Pro"}
                        </button>
                        {isActive ? (
                          <button
                            type="button"
                            disabled={rowLoading}
                            onClick={() => handleRowRevoke(sub)}
                            className="inline-flex items-center gap-1 border border-error/40 bg-card px-2 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-error transition-colors hover:bg-error/10 disabled:opacity-50"
                          >
                            <ShieldOff className="size-3" aria-hidden="true" />
                            <span>Revoke</span>
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
