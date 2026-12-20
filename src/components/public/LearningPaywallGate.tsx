"use client";

import {
  ArrowRight,
  Check,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LearningMemberAuthModal } from "@/components/public/LearningMemberAuthModal";
import type { LearningViewer } from "@/lib/learning-access";
import type { LearningPlanCode, LearningPlanInfo } from "@/lib/razorpay";
import { cn } from "@/lib/utils";

type RazorpaySuccessResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayCheckoutOptions = {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: { email?: string; name?: string };
  theme?: { color?: string };
  handler: (response: RazorpaySuccessResponse) => void;
  modal?: { ondismiss?: () => void };
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => {
      open: () => void;
    };
  }
}

let razorpayScriptPromise: Promise<boolean> | null = null;

function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise<boolean>((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => {
      razorpayScriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });
  return razorpayScriptPromise;
}

export type PublicBillingConfig = {
  razorpayEnabled: boolean;
  plans: LearningPlanInfo[];
};

/**
 * LearningPaywallGate — Daily Learning Pro monetization & membership gate:
 *  - `mode="paywall"`: Full-width gate rendered on locked subscriber-only notes.
 *  - `mode="sidebar"`: Value-first Membership / Active Member card for the /learning right rail.
 *  - `mode="banner"`: Compact horizontal email subscribe strip used inside the global Footer.
 */
export function LearningPaywallGate({
  mode = "banner",
  conceptTitle,
  outline = [],
  billing,
  viewer,
  readerStats,
  onOpenSignIn,
}: {
  mode?: "paywall" | "sidebar" | "banner";
  conceptTitle?: string;
  outline?: string[];
  billing?: PublicBillingConfig;
  viewer?: LearningViewer;
  readerStats?: { readCount: number; savedCount: number; totalCount: number };
  onOpenSignIn?: () => void;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [selectedPlan, setSelectedPlan] = useState<LearningPlanCode>("pro_yearly");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [feedback, setFeedback] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [localAuthOpen, setLocalAuthOpen] = useState(false);

  const openSignIn = () => {
    if (onOpenSignIn) {
      onOpenSignIn();
    } else {
      setLocalAuthOpen(true);
    }
  };

  const razorpayEnabled = Boolean(billing?.razorpayEnabled);
  const plans = billing?.plans ?? [];
  const activePlan =
    plans.find((p) => p.code === selectedPlan) ??
    plans[0] ?? {
      code: "pro_monthly" as const,
      label: "Pro Monthly Pass",
      shortLabel: "Monthly",
      amountInr: 199,
      amountPaise: 19900,
      currency: "INR" as const,
      periodDays: 30,
    };

  const handleWaitlistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setStatus("loading");
    setFeedback("");
    try {
      const res = await fetch("/api/learning/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setStatus("error");
        setFeedback(data.error ?? "Could not subscribe right now. Please try again.");
        return;
      }
      setStatus("success");
      setFeedback(
        data.message ?? "You're subscribed — you'll get daily notes and early Pro access."
      );
      setEmail("");
    } catch {
      setStatus("error");
      setFeedback("Network error. Please try again.");
    }
  };

  const handleRazorpayCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setStatus("loading");
    setFeedback("");

    try {
      const loaded = await loadRazorpayCheckoutScript();
      if (!loaded || !window.Razorpay) {
        setStatus("error");
        setFeedback("Could not load Razorpay Checkout. Check your connection and try again.");
        return;
      }

      const orderRes = await fetch("/api/learning/checkout/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          planCode: activePlan.code,
        }),
      });
      const orderData = (await orderRes.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        keyId?: string;
        orderId?: string;
        amountPaise?: number;
        currency?: string;
        planLabel?: string;
        email?: string;
        name?: string;
      };

      if (!orderRes.ok || !orderData.ok || !orderData.orderId || !orderData.keyId) {
        setStatus("error");
        setFeedback(orderData.error ?? "Could not start Razorpay checkout.");
        return;
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amountPaise ?? activePlan.amountPaise,
        currency: orderData.currency ?? "INR",
        name: "SHRADDHANAND. Daily Learning",
        description: orderData.planLabel ?? activePlan.label,
        order_id: orderData.orderId,
        prefill: {
          email: orderData.email ?? email.trim(),
          name: orderData.name || undefined,
        },
        theme: { color: "#0b1220" },
        handler: async (paymentResponse: RazorpaySuccessResponse) => {
          setStatus("loading");
          try {
            const verifyRes = await fetch("/api/learning/checkout/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(paymentResponse),
            });
            const verifyData = (await verifyRes.json().catch(() => ({}))) as {
              ok?: boolean;
              error?: string;
            };
            if (!verifyRes.ok || !verifyData.ok) {
              setStatus("error");
              setFeedback(
                verifyData.error ??
                "Payment captured, but verification failed. Use Member Sign In with OTP or contact support."
              );
              return;
            }
            setStatus("success");
            setFeedback("Payment verified! Unlocking all Pro notes…");
            router.refresh();
          } catch {
            setStatus("error");
            setFeedback("Network error while verifying payment. Please refresh or sign in with OTP.");
          }
        },
        modal: {
          ondismiss: () => {
            setStatus("idle");
          },
        },
      });

      rzp.open();
    } catch {
      setStatus("error");
      setFeedback("Could not start checkout right now. Please try again.");
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await fetch("/api/learning/auth/logout", { method: "POST" });
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  const renderPlanSelector = (compact = false) => {
    if (!razorpayEnabled || plans.length === 0) return null;
    return (
      <div className={cn("grid grid-cols-1 gap-2 min-[360px]:grid-cols-2", compact ? "mt-3.5" : "mt-5 max-w-md")}>
        {plans.map((plan) => {
          const selected = plan.code === activePlan.code;
          return (
            <button
              key={plan.code}
              type="button"
              onClick={() => setSelectedPlan(plan.code)}
              aria-pressed={selected}
              className={cn(
                "flex flex-col items-start rounded-xl border px-3 py-2.5 text-left transition-colors",
                selected
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-border bg-background text-foreground hover:border-brand-400/60"
              )}
            >
              <div className="flex w-full flex-wrap items-center justify-between gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.1em]">
                <span>{plan.shortLabel}</span>
                {plan.badge ? (
                  <span
                    className={cn(
                      "whitespace-nowrap rounded-full px-2 py-0.5 text-[9px]",
                      selected
                        ? "bg-primary-foreground/15 text-primary-foreground"
                        : "bg-success-tint text-success"
                    )}
                  >
                    {plan.badge}
                  </span>
                ) : null}
              </div>
              <p className="mt-1 font-mono text-sm font-bold tabular-nums">
                ₹{plan.amountInr}
                <span
                  className={cn(
                    "ml-1 text-[10px] font-normal",
                    selected ? "text-primary-foreground/75" : "text-ink-faint"
                  )}
                >
                  /{plan.periodDays === 365 ? "yr" : "30d"}
                </span>
              </p>
            </button>
          );
        })}
      </div>
    );
  };

  /* --------------------------- PAYWALL MODE (Locked Article) --------------------------- */
  if (mode === "paywall") {
    return (
      <>
        <div className="fb-card relative overflow-hidden p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-warning">
              <Lock className="size-3.5" aria-hidden="true" />
              <span>Pro Subscriber Concept Note</span>
            </div>
            <button
              type="button"
              onClick={openSignIn}
              className="inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-brand-700 underline underline-offset-4 hover:opacity-80 dark:text-brand-300"
            >
              <KeyRound className="size-3" aria-hidden="true" />
              Already a member? Sign in with OTP
            </button>
          </div>

          <h2 className="mt-3 font-heading text-xl font-semibold tracking-[-0.02em] text-foreground sm:text-2xl">
            Unlock the full breakdown{conceptTitle ? ` — ${conceptTitle}` : ""}
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-muted">
            Get instant access to the complete plain-language breakdown, real-world analogies, code
            patterns, key takeaways, and full searchable Pro archive.
          </p>

          {outline.length > 0 ? (
            <div className="mt-5 rounded-xl border border-border bg-bg-subtle/70 p-4">
              <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
                What&apos;s Inside This Pro Breakdown
              </p>
              <ol className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {outline.map((heading, idx) => (
                  <li
                    key={heading}
                    className="flex min-w-0 items-start gap-2 text-xs text-foreground"
                  >
                    <span className="shrink-0 font-mono text-[10px] font-semibold tabular-nums text-warning">
                      {String(idx + 1).padStart(2, "0")}.
                    </span>
                    <span className="min-w-0 break-words">{heading}</span>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}

          {renderPlanSelector(false)}

          {status === "success" ? (
            <div
              role="status"
              className="mt-5 flex items-center gap-2 rounded-xl border border-success/40 bg-success-tint px-4 py-3 font-mono text-xs text-success"
            >
              <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
              <span>{feedback}</span>
            </div>
          ) : (
            <form
              onSubmit={razorpayEnabled ? handleRazorpayCheckout : handleWaitlistSubmit}
              className="mt-4 flex flex-col gap-2.5 sm:max-w-md sm:flex-row"
            >
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                aria-label="Email address for Daily Learning Pro"
                className="h-11 flex-1 rounded-full border border-border-strong bg-background px-4 font-mono text-base text-foreground outline-none placeholder:text-ink-faint focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring sm:text-xs"
              />
              <button
                type="submit"
                disabled={status === "loading"}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full border border-primary bg-primary px-5 text-xs font-semibold text-primary-foreground transition-all hover:brightness-105 disabled:opacity-60"
              >
                {status === "loading" ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <>
                    <span>
                      {razorpayEnabled ? `Pay ₹${activePlan.amountInr}` : "Join Waitlist"}
                    </span>
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>
          )}

          {status === "error" && feedback ? (
            <p role="alert" className="mt-2.5 font-mono text-xs text-error">
              {feedback}
            </p>
          ) : null}

          <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
            {razorpayEnabled
              ? "Secured by Razorpay (UPI · Cards · Netbanking) · Instant Email OTP login across devices"
              : "Passwordless Email OTP login ready · Razorpay Pro checkout launching soon"}
          </p>
        </div>
        <LearningMemberAuthModal
          open={localAuthOpen}
          onClose={() => setLocalAuthOpen(false)}
          initialEmail={email}
        />
      </>
    );
  }

  /* --------------------------- SIDEBAR MODE (/learning Right Rail) --------------------------- */
  if (mode === "sidebar") {
    if (viewer?.isActiveSubscriber) {
      const renewalDate = viewer.currentPeriodEnd
        ? viewer.currentPeriodEnd.slice(0, 10)
        : null;
      return (
        <div className="fb-card overflow-hidden border-success/40">
          <div className="flex items-center justify-between border-b border-border bg-success-tint px-4 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em]">
            <span className="inline-flex items-center gap-1.5 text-success">
              <ShieldCheck className="size-3.5" aria-hidden="true" />
              {viewer.isAdmin ? "ADMIN ACCESS" : "PRO MEMBER"}
            </span>
            <span className="text-success">ACTIVE</span>
          </div>

          <div className="p-4">
            <p className="truncate font-mono text-xs font-medium text-foreground">
              {viewer.subscriberEmail}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              {viewer.isAdmin
                ? "Signed in as Admin — all Free & Pro notes are unlocked for preview."
                : `All Pro breakdowns unlocked.${renewalDate ? ` Valid until ${renewalDate}.` : ""}`}
            </p>

            {!viewer.isAdmin && readerStats && readerStats.totalCount > 0 ? (
              <div className="mt-3.5 border-y border-border/70 py-3">
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 font-mono text-[10px] uppercase tracking-[0.1em]">
                  <span className="text-ink-faint">Your Progress</span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {readerStats.readCount} / {readerStats.totalCount} Read ·{" "}
                    {readerStats.savedCount} Saved
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-bg-subtle">
                  <div
                    className="h-full rounded-full bg-success transition-all duration-300"
                    style={{
                      width: `${Math.round(
                        (readerStats.readCount / readerStats.totalCount) * 100
                      )}%`,
                    }}
                  />
                </div>
              </div>
            ) : null}

            {!viewer.isAdmin ? (
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="mt-3.5 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full border border-border bg-bg-subtle px-3 text-xs font-semibold text-ink-muted transition-colors hover:border-brand-400/60 hover:text-foreground disabled:opacity-60"
              >
                {signingOut ? (
                  <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                ) : (
                  <LogOut className="size-3" aria-hidden="true" />
                )}
                <span>Sign Out</span>
              </button>
            ) : null}
          </div>
        </div>
      );
    }

    return (
      <>
        <div className="fb-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-border bg-bg-subtle/70 px-4 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em]">
            <span className="inline-flex items-center gap-1.5 text-foreground">
              <Sparkles className="size-3 shrink-0 text-brand-600 dark:text-brand-300" aria-hidden="true" />
              PRO MEMBERSHIP
            </span>
            <span className="text-success">
              {razorpayEnabled ? "RAZORPAY" : "EARLY ACCESS"}
            </span>
          </div>

          <div className="p-4 sm:p-5">
            <h2 className="font-heading text-base font-semibold tracking-[-0.015em] text-foreground">
              1 Real Concept Every Day
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              Save hours of dense docs. Learn AI, automation, and engineering in plain English.
            </p>

            <ul className="mt-3 space-y-1.5 border-y border-border/70 py-2.5 text-xs text-ink-muted">
              {[
                "Plain-language explanations & analogies",
                "Real code patterns & key takeaways",
                "Full archive + passwordless Email OTP access",
              ].map((point) => (
                <li key={point} className="flex items-start gap-2">
                  <Check className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>

            {renderPlanSelector(true)}

            {status === "success" ? (
              <div
                role="status"
                className="mt-4 flex items-center gap-2 rounded-xl border border-success/40 bg-success-tint px-3 py-2.5 font-mono text-[11px] text-success"
              >
                <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
                <span>{feedback}</span>
              </div>
            ) : (
              <form
                onSubmit={razorpayEnabled ? handleRazorpayCheckout : handleWaitlistSubmit}
                className="mt-3.5 flex flex-col gap-2"
              >
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  aria-label="Email address for daily learning membership"
                  className="h-10 w-full rounded-full border border-border bg-background px-4 font-mono text-base text-foreground outline-none placeholder:text-ink-faint focus-visible:border-ring sm:text-xs"
                />
                <button
                  type="submit"
                  disabled={status === "loading"}
                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full border border-primary bg-primary px-4 text-xs font-semibold text-primary-foreground transition-all hover:brightness-105 disabled:opacity-60"
                >
                  {status === "loading" ? (
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <>
                      <span>
                        {razorpayEnabled
                          ? `Unlock Pro · ₹${activePlan.amountInr}`
                          : "Subscribe for Updates"}
                      </span>
                      <ArrowRight className="size-3" aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>
            )}

            {status === "error" && feedback ? (
              <p role="alert" className="mt-2 font-mono text-[11px] text-error">
                {feedback}
              </p>
            ) : null}

            <div className="mt-3 border-t border-border/70 pt-2.5 text-center">
              <button
                type="button"
                onClick={openSignIn}
                className="inline-flex min-h-9 items-center gap-1.5 px-2 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted transition-colors hover:text-foreground"
              >
                <KeyRound className="size-3" aria-hidden="true" />
                <span>Already Pro? Sign in with OTP</span>
              </button>
            </div>
          </div>
        </div>
        <LearningMemberAuthModal
          open={localAuthOpen}
          onClose={() => setLocalAuthOpen(false)}
          initialEmail={email}
        />
      </>
    );
  }

  /* --------------------------- BANNER MODE (Global Footer) --------------------------- */
  return (
    <div className="rounded-2xl bg-card p-5 sm:px-7 sm:py-6">
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center lg:gap-8">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-muted">
            <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
            <span>Daily Learning</span>
          </p>
          <h3 className="mt-1.5 font-heading text-lg font-semibold tracking-[-0.02em] text-foreground sm:text-xl">
            One concept a day.
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-ink-muted">
            AI, automation &amp; engineering explained in plain English.
          </p>
        </div>

        {status === "success" ? (
          <div
            role="status"
            className="inline-flex items-center gap-2 self-start rounded-full bg-success-tint px-4 py-2.5 text-xs font-medium text-success lg:self-auto"
          >
            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
            <span>Subscribed to updates</span>
          </div>
        ) : (
          <form
            onSubmit={handleWaitlistSubmit}
            className="flex w-full shrink-0 items-center rounded-full bg-bg-subtle p-1.5 ring-1 ring-border transition-shadow focus-within:ring-2 focus-within:ring-ring lg:w-auto lg:min-w-[350px]"
          >
            <input
              type="email"
              required
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              aria-label="Email address for daily learning updates"
              className="h-10 w-full min-w-0 flex-1 bg-transparent pl-3.5 pr-2 text-base text-foreground outline-none placeholder:text-ink-faint sm:text-sm"
            />
            <button
              type="submit"
              disabled={status === "loading"}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-primary px-5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {status === "loading" ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <span>Subscribe</span>
              )}
            </button>
          </form>
        )}
      </div>

      {status === "error" && feedback ? (
        <p role="alert" className="mt-3 text-xs text-error">
          {feedback}
        </p>
      ) : null}
    </div>
  );
}
