"use client";

import { ArrowRight, CheckCircle2, KeyRound, Loader2, Mail, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * LearningMemberAuthModal — Passwordless 2-step Email OTP sign-in for
 * Daily Learning Pro members. Issues an isolated 30-day `shr_sub_session` cookie
 * and refreshes the server component tree to immediately unlock Pro notes.
 */
export function LearningMemberAuthModal({
  open,
  onClose,
  initialEmail = "",
}: {
  open: boolean;
  onClose: () => void;
  initialEmail?: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "otp" | "done">("email");
  const [emailDraft, setEmailDraft] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [info, setInfo] = useState("");
  const [error, setError] = useState("");
  const otpInputRef = useRef<HTMLInputElement>(null);

  const email = emailDraft ?? initialEmail;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setStep("email");
        setCode("");
        setDevCode(null);
        setInfo("");
        setError("");
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (step === "otp") {
      setTimeout(() => otpInputRef.current?.focus(), 60);
    }
  }, [step]);

  if (!open) return null;

  const resetAndClose = () => {
    setStep("email");
    setCode("");
    setDevCode(null);
    setInfo("");
    setError("");
    onClose();
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setError("");
    setInfo("");
    setCode("");
    setDevCode(null);
    try {
      const res = await fetch("/api/learning/auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        devCode?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Could not send sign-in code. Please try again.");
        return;
      }
      setInfo(data.message ?? "6-digit code sent to your email.");
      if (data.devCode) setDevCode(data.devCode);
      setStep("otp");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.replace(/\D/g, "");
    if (cleanCode.length !== 6) {
      setError("Please enter the 6-digit code from your email.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/learning/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), code: cleanCode }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Invalid or expired code.");
        return;
      }
      setStep("done");
      router.refresh();
      setTimeout(() => {
        resetAndClose();
      }, 650);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="member-otp-title"
      className="fixed inset-0 z-50 flex justify-center overflow-y-auto bg-black/70 p-3 backdrop-blur-[2px] sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) resetAndClose();
      }}
    >
      <div className="my-auto max-h-[calc(100dvh-1.5rem)] w-full max-w-md overflow-y-auto border border-border-strong bg-card shadow-e2">
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-2 border-b border-border bg-bg-subtle px-4 py-3 sm:px-5">
          <span className="inline-flex min-w-0 items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground sm:tracking-[0.16em]">
            <KeyRound className="size-3.5 shrink-0 text-brand-600 dark:text-brand-300" aria-hidden="true" />
            <span className="truncate">Pro Member Sign In // OTP</span>
          </span>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close member sign-in modal"
            className="flex size-8 shrink-0 items-center justify-center text-ink-muted transition-colors hover:text-foreground"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 sm:p-6">
          {step === "done" ? (
            <div className="flex flex-col items-center py-6 text-center">
              <CheckCircle2 className="size-8 text-success" aria-hidden="true" />
              <h2
                id="member-otp-title"
                className="mt-3 font-heading text-lg font-semibold uppercase text-foreground"
              >
                Pro Access Unlocked
              </h2>
              <p className="mt-1 text-xs text-ink-muted">
                Signed in as <span className="break-all font-mono text-foreground">{email}</span>. Loading
                your notes…
              </p>
            </div>
          ) : step === "email" ? (
            <>
              <h2
                id="member-otp-title"
                className="font-heading text-lg font-semibold uppercase tracking-[0.02em] text-foreground"
              >
                Sign in with Email OTP
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                No password required. Enter your subscribed email and we&apos;ll send a single-use
                6-digit code to unlock this device for 30 days.
              </p>

              <form onSubmit={handleRequestOtp} className="mt-5 flex flex-col gap-3">
                <label className="flex flex-col gap-1.5">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
                    Subscribed Email
                  </span>
                  <div className="relative">
                    <Mail
                      className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-ink-faint"
                      aria-hidden="true"
                    />
                    <input
                      type="email"
                      required
                      autoFocus
                      value={email}
                      onChange={(e) => setEmailDraft(e.target.value)}
                      placeholder="you@domain.com"
                      className="h-10 w-full border border-border-strong bg-background pl-9 pr-3 font-mono text-xs text-foreground outline-none placeholder:text-ink-faint focus-visible:border-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
                    />
                  </div>
                </label>

                {error ? (
                  <p
                    role="alert"
                    className="border border-error/40 bg-error/10 px-3 py-2 font-mono text-[11px] text-error"
                  >
                    {error}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 border border-foreground bg-foreground px-4 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-background transition-colors hover:bg-transparent hover:text-foreground disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <>
                      <span>Send 6-Digit Code</span>
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>
            </>
          ) : (
            <>
              <h2
                id="member-otp-title"
                className="font-heading text-lg font-semibold uppercase tracking-[0.02em] text-foreground"
              >
                Enter Verification Code
              </h2>
              <p className="mt-1.5 break-all text-xs leading-relaxed text-ink-muted">
                {info || `We sent a 6-digit code to ${email}.`}
              </p>

              {devCode ? (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border border-warning/40 bg-warning-tint px-3 py-2 font-mono text-xs">
                  <span className="text-warning">
                    LOCAL DEV OTP: <strong className="tracking-[0.2em]">{devCode}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setCode(devCode)}
                    className="border border-warning/40 bg-background px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-foreground hover:border-foreground"
                  >
                    Fill
                  </button>
                </div>
              ) : null}

              <form onSubmit={handleVerifyOtp} className="mt-5 flex flex-col gap-3">
                <label className="flex flex-col gap-1.5">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
                    6-Digit OTP Code
                  </span>
                  <input
                    ref={otpInputRef}
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="000000"
                    className="h-12 w-full border border-border-strong bg-background px-4 text-center font-mono text-xl font-semibold tracking-[0.45em] text-foreground outline-none placeholder:tracking-[0.45em] placeholder:text-ink-faint focus-visible:border-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
                  />
                </label>

                {error ? (
                  <p
                    role="alert"
                    className="border border-error/40 bg-error/10 px-3 py-2 font-mono text-[11px] text-error"
                  >
                    {error}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={loading || code.length !== 6}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 border border-foreground bg-foreground px-4 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-background transition-colors hover:bg-transparent hover:text-foreground disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <>
                      <span>Verify &amp; Unlock Pro</span>
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </>
                  )}
                </button>

                <div className="flex items-center justify-between pt-1 font-mono text-[10px] uppercase tracking-[0.12em]">
                  <button
                    type="button"
                    onClick={() => {
                      setStep("email");
                      setCode("");
                      setError("");
                    }}
                    className="text-ink-muted underline underline-offset-4 hover:text-foreground"
                  >
                    Change email
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleRequestOtp}
                    className="text-ink-muted underline underline-offset-4 hover:text-foreground disabled:opacity-50"
                  >
                    Resend code
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
