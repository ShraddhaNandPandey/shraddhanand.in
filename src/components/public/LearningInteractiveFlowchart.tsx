"use client";

import { motion } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/* ============================================================================
 * Lab 1: Webhooks vs. Polling Interactive Architecture Flowchart
 * ============================================================================ */
function WebhooksVsPollingLab() {
  const [pollingRunning, setPollingRunning] = useState(true);
  const [pollCount, setPollCount] = useState(3);
  const [pollPulseKey, setPollPulseKey] = useState(0);

  const [webhookStage, setWebhookStage] = useState<0 | 1 | 2 | 3 | 4>(0);
  const [eventsDelivered, setEventsDelivered] = useState(0);

  useEffect(() => {
    if (!pollingRunning) return;
    const timer = setInterval(() => {
      setPollCount((c) => c + 1);
      setPollPulseKey((k) => k + 1);
    }, 1500);
    return () => clearInterval(timer);
  }, [pollingRunning]);

  const fireWebhookEvent = () => {
    setWebhookStage(1);
    setTimeout(() => setWebhookStage(2), 450);
    setTimeout(() => setWebhookStage(3), 950);
    setTimeout(() => {
      setWebhookStage(4);
      setEventsDelivered((n) => n + 1);
    }, 1450);
  };

  const resetLab = () => {
    setPollCount(0);
    setEventsDelivered(0);
    setWebhookStage(0);
  };

  const professorNote =
    webhookStage === 0
      ? "Watch the top track: Polling keeps asking 'Any update?' every few seconds even when nothing happened — burning API quota. Now click 'Fire Payment Event' to watch a Webhook push instantly!"
      : webhookStage === 1
        ? "Step 1 — Event Occurs: A customer completes a ₹199 UPI payment on Razorpay. The provider immediately constructs a JSON event payload."
        : webhookStage === 2
          ? "Step 2 — Instant Push + HMAC Sign: Instead of waiting for your app to ask, the server signs the payload with a secret key and fires an HTTP POST directly to /api/webhook."
          : webhookStage === 3
            ? "Step 3 — Signature Verification: Your server checks the cryptographic HMAC signature before trusting a single byte of data."
            : "Step 4 — Instant Action (0 Wasted Calls): Your database unlocks Pro access in milliseconds while Polling is still waiting for its next timer tick!";

  return (
    <div className="my-7 border border-border-strong bg-card">
      {/* Lab Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-bg-subtle px-4 py-2.5">
        <div className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground">
          <Zap className="size-3.5 shrink-0 text-success" aria-hidden="true" />
          <span>Interactive Architecture Lab // Live Simulation</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={fireWebhookEvent}
            className="inline-flex h-7 items-center gap-1.5 border border-foreground bg-foreground px-3 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-background transition-colors hover:bg-transparent hover:text-foreground"
          >
            <Zap className="size-3" aria-hidden="true" />
            <span>Fire Payment Event</span>
          </button>
          <button
            type="button"
            onClick={() => setPollingRunning((p) => !p)}
            className="inline-flex h-7 items-center gap-1 border border-border bg-card px-2.5 font-mono text-[10px] uppercase tracking-[0.1em] text-ink-muted hover:border-foreground hover:text-foreground"
          >
            <Play className="size-2.5" aria-hidden="true" />
            <span>{pollingRunning ? "Pause Poll" : "Resume Poll"}</span>
          </button>
          <button
            type="button"
            onClick={resetLab}
            aria-label="Reset simulation"
            className="inline-flex h-7 items-center gap-1 border border-border bg-card px-2 font-mono text-[10px] uppercase text-ink-muted hover:border-foreground hover:text-foreground"
          >
            <RotateCcw className="size-3" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Animated Architecture Canvas */}
      <div className="grid grid-cols-1 gap-4 p-4 sm:p-5">
        {/* Track A: POLLING */}
        <div className="min-w-0 border border-border bg-background p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.12em]">
            <span className="font-semibold text-warning">
              01 // POLLING (REPEATED CHECKING)
            </span>
            <span className="border border-warning/40 bg-warning-tint px-2 py-0.5 tabular-nums text-warning">
              Wasted Empty Calls: {pollCount}
            </span>
          </div>

          <div className="overflow-x-auto pb-1">
          <svg
            viewBox="0 0 760 112"
            className="h-auto w-full min-w-[600px] overflow-visible"
            role="img"
            aria-label="Animated polling request loop flowchart"
          >
            {/* Left Node: Your App */}
            <rect
              x="8"
              y="20"
              width="176"
              height="72"
              className="fill-card stroke-border-strong"
              strokeWidth="1.5"
            />
            <text
              x="96"
              y="50"
              textAnchor="middle"
              className="fill-foreground font-mono text-[12px] font-semibold"
            >
              YOUR APP
            </text>
            <text
              x="96"
              y="70"
              textAnchor="middle"
              className="fill-ink-faint font-mono text-[10px]"
            >
              Timer: every 5s
            </text>

            {/* Request Arrow (Top) */}
            <line
              x1="184"
              y1="42"
              x2="566"
              y2="42"
              className="stroke-warning/50"
              strokeWidth="1.5"
              strokeDasharray="6 6"
            />
            <polygon points="566,37 576,42 566,47" className="fill-warning/70" />
            <text
              x="375"
              y="31"
              textAnchor="middle"
              className="fill-warning font-mono text-[10px]"
            >
              GET /status — &quot;Any new payment yet?&quot;
            </text>

            {/* Animated outgoing poll dot */}
            {pollingRunning ? (
              <motion.circle
                key={`req-${pollPulseKey}`}
                r="5"
                cy="42"
                initial={{ cx: 190, opacity: 1 }}
                animate={{ cx: 565, opacity: [1, 1, 0.2] }}
                transition={{ duration: 0.7, ease: "easeInOut" }}
                className="fill-warning"
              />
            ) : null}

            {/* Response Arrow (Bottom) */}
            <line
              x1="576"
              y1="72"
              x2="194"
              y2="72"
              className="stroke-border-strong"
              strokeWidth="1.5"
              strokeDasharray="4 5"
            />
            <polygon points="194,67 184,72 194,77" className="fill-ink-faint" />
            <text
              x="375"
              y="92"
              textAnchor="middle"
              className="fill-ink-faint font-mono text-[10px]"
            >
              204 No Change (CPU &amp; quota wasted)
            </text>

            {pollingRunning ? (
              <motion.circle
                key={`res-${pollPulseKey}`}
                r="4.5"
                cy="72"
                initial={{ cx: 570, opacity: 0 }}
                animate={{ cx: 192, opacity: [0, 1, 1, 0] }}
                transition={{ duration: 0.7, delay: 0.65, ease: "easeInOut" }}
                className="fill-ink-muted"
              />
            ) : null}

            {/* Right Node: Payment Server */}
            <rect
              x="576"
              y="20"
              width="176"
              height="72"
              className="fill-card stroke-border-strong"
              strokeWidth="1.5"
            />
            <text
              x="664"
              y="50"
              textAnchor="middle"
              className="fill-foreground font-mono text-[12px] font-semibold"
            >
              PAYMENT SERVER
            </text>
            <text
              x="664"
              y="70"
              textAnchor="middle"
              className="fill-ink-faint font-mono text-[10px]"
            >
              Mostly idle
            </text>
          </svg>
          </div>
        </div>

        {/* Track B: WEBHOOK */}
        <div className="min-w-0 border border-success/40 bg-background p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.12em]">
            <span className="font-semibold text-success">
              02 // WEBHOOK (EVENT-DRIVEN INSTANT PUSH)
            </span>
            <span className="border border-success/40 bg-success-tint px-2 py-0.5 tabular-nums text-success">
              Wasted Calls: 0 · Delivered: {eventsDelivered}
            </span>
          </div>

          <div className="overflow-x-auto pb-1">
          <svg
            viewBox="0 0 760 112"
            className="h-auto w-full min-w-[600px] overflow-visible"
            role="img"
            aria-label="Animated webhook instant push architecture flowchart"
          >
            {/* Node 1: Event Source */}
            <rect
              x="8"
              y="20"
              width="156"
              height="72"
              className={cn(
                "transition-colors duration-200",
                webhookStage >= 1
                  ? "fill-success-tint stroke-success"
                  : "fill-card stroke-border-strong"
              )}
              strokeWidth="1.5"
            />
            <text
              x="86"
              y="50"
              textAnchor="middle"
              className="fill-foreground font-mono text-[11px] font-semibold"
            >
              RAZORPAY / STRIPE
            </text>
            <text
              x="86"
              y="70"
              textAnchor="middle"
              className="fill-ink-faint font-mono text-[9.5px]"
            >
              {webhookStage >= 1 ? "payment.captured ⚡" : "Waiting for event"}
            </text>

            {/* Arrow 1 -> 2 */}
            <line
              x1="164"
              y1="56"
              x2="250"
              y2="56"
              className={webhookStage >= 2 ? "stroke-success" : "stroke-border-strong"}
              strokeWidth="2"
            />
            <polygon
              points="250,51 260,56 250,61"
              className={webhookStage >= 2 ? "fill-success" : "fill-ink-faint"}
            />

            {/* Node 2: POST + HMAC */}
            <rect
              x="260"
              y="20"
              width="184"
              height="72"
              className={cn(
                "transition-colors duration-200",
                webhookStage >= 2
                  ? "fill-success-tint stroke-success"
                  : "fill-card stroke-border-strong"
              )}
              strokeWidth="1.5"
            />
            <text
              x="352"
              y="50"
              textAnchor="middle"
              className="fill-foreground font-mono text-[11px] font-semibold"
            >
              POST /API/WEBHOOK
            </text>
            <text
              x="352"
              y="70"
              textAnchor="middle"
              className="fill-ink-faint font-mono text-[9.5px]"
            >
              {webhookStage >= 3 ? "HMAC Verified ✓" : "Verify Signature"}
            </text>

            {/* Arrow 2 -> 3 */}
            <line
              x1="444"
              y1="56"
              x2="546"
              y2="56"
              className={webhookStage >= 3 ? "stroke-success" : "stroke-border-strong"}
              strokeWidth="2"
            />
            <polygon
              points="546,51 556,56 546,61"
              className={webhookStage >= 3 ? "fill-success" : "fill-ink-faint"}
            />

            {/* Animated Signal Packet traveling across entire webhook pipeline */}
            {webhookStage >= 1 && webhookStage <= 4 ? (
              <motion.circle
                key={`wh-${eventsDelivered}-${webhookStage >= 1 ? "go" : "idle"}`}
                r="6"
                cy="56"
                initial={{ cx: 164 }}
                animate={{
                  cx:
                    webhookStage === 1
                      ? 175
                      : webhookStage === 2
                        ? 352
                        : webhookStage === 3
                          ? 510
                          : 560,
                }}
                transition={{ duration: 0.42, ease: "easeOut" }}
                className="fill-success"
              />
            ) : null}

            {/* Node 3: Your DB / Unlock */}
            <rect
              x="556"
              y="20"
              width="196"
              height="72"
              className={cn(
                "transition-colors duration-200",
                webhookStage === 4
                  ? "fill-success-tint stroke-success"
                  : "fill-card stroke-border-strong"
              )}
              strokeWidth="1.5"
            />
            <text
              x="654"
              y="50"
              textAnchor="middle"
              className="fill-foreground font-mono text-[11px] font-semibold"
            >
              UNLOCK PRO ACCESS
            </text>
            <text
              x="654"
              y="70"
              textAnchor="middle"
              className={cn(
                "font-mono text-[9.5px]",
                webhookStage === 4 ? "fill-success font-semibold" : "fill-ink-faint"
              )}
            >
              {webhookStage === 4 ? "Active in 42ms · 200 OK" : "Instant DB Update"}
            </text>
          </svg>
          </div>
        </div>
      </div>

      {/* Professor's Live Explanation Bar */}
      <div className="border-t border-border bg-bg-subtle/70 px-4 py-3">
        <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
          Classroom Walkthrough
        </p>
        <p className="mt-1 text-xs leading-relaxed text-foreground">{professorNote}</p>
      </div>
    </div>
  );
}

/* ============================================================================
 * Lab 2: Idempotency & Retries Interactive Failure Simulator
 * ============================================================================ */
function IdempotencyRetriesLab() {
  const [safeMode, setSafeMode] = useState(true);
  const [attempts, setAttempts] = useState(0);
  const [daysGranted, setDaysGranted] = useState(0);
  const [emailsSent, setEmailsSent] = useState(0);
  const [lastOutcome, setLastOutcome] = useState<"idle" | "committed" | "blocked" | "duplicated">(
    "idle"
  );
  const [packetSeq, setPacketSeq] = useState(0);

  const sendWebhookAttempt = () => {
    const nextAttempt = attempts + 1;
    setAttempts(nextAttempt);
    setPacketSeq((k) => k + 1);

    if (safeMode) {
      if (nextAttempt === 1) {
        setDaysGranted(30);
        setEmailsSent(1);
        setLastOutcome("committed");
      } else {
        // Idempotent: duplicate retry hits DB @unique constraint and returns 200 OK safely
        setLastOutcome("blocked");
      }
    } else {
      // Broken mode: every retry blindly adds 30 days & sends another email!
      setDaysGranted((d) => d + 30);
      setEmailsSent((e) => e + 1);
      setLastOutcome(nextAttempt === 1 ? "committed" : "duplicated");
    }
  };

  const switchMode = (nextSafe: boolean) => {
    setSafeMode(nextSafe);
    setAttempts(0);
    setDaysGranted(0);
    setEmailsSent(0);
    setLastOutcome("idle");
  };

  const reset = () => {
    setAttempts(0);
    setDaysGranted(0);
    setEmailsSent(0);
    setLastOutcome("idle");
  };

  const explanation =
    lastOutcome === "idle"
      ? "Click 'Send Payment Webhook' once — then click it 2 or 3 more times to simulate network retries. Toggle between 'With Idempotency' and 'Without Idempotency' to see the difference!"
      : lastOutcome === "committed"
        ? "Attempt #1 (order_1042): First time seeing this Order ID. Database writes status='paid', grants +30 days, sends 1 welcome email, and returns 200 OK."
        : lastOutcome === "blocked"
          ? `Attempt #${attempts} (Network Retry): Our DB @unique guard immediately recognizes order_1042 is ALREADY paid! Side effects are skipped, days stay safely at +30d, and we return 200 OK so Razorpay stops retrying.`
          : `BUG ON ATTEMPT #${attempts}! Without an Idempotency Key, the retry ran the exact same code again — user now has +${daysGranted} days and ${emailsSent} duplicate emails for a single ₹199 payment!`;

  return (
    <div className="my-7 border border-border-strong bg-card">
      {/* Header + Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-bg-subtle px-4 py-2.5">
        <div className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground">
          <ShieldCheck className="size-3.5 shrink-0 text-success" aria-hidden="true" />
          <span>Interactive Retry Simulator // Click Retry Multiple Times</span>
        </div>

        <div className="grid w-full grid-cols-2 border border-border bg-card p-0.5 font-mono text-[10px] uppercase tracking-[0.1em] sm:inline-flex sm:w-auto">
          <button
            type="button"
            onClick={() => switchMode(true)}
            className={cn(
              "px-2.5 py-1 font-semibold transition-colors",
              safeMode
                ? "bg-foreground text-background"
                : "text-ink-muted hover:text-foreground"
            )}
          >
            ✓ With Idempotency
          </button>
          <button
            type="button"
            onClick={() => switchMode(false)}
            className={cn(
              "px-2.5 py-1 font-semibold transition-colors",
              !safeMode
                ? "bg-error text-white"
                : "text-ink-muted hover:text-foreground"
            )}
          >
            ✗ Without (Broken)
          </button>
        </div>
      </div>

      {/* Controls + Live State Counters */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={sendWebhookAttempt}
            className="inline-flex min-h-8 items-center gap-1.5 border border-foreground bg-foreground px-3.5 py-1.5 text-left font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-background transition-colors hover:bg-transparent hover:text-foreground"
          >
            <RefreshCw className="size-3 shrink-0" aria-hidden="true" />
            <span>
              {attempts === 0
                ? "1. Send Payment Webhook"
                : `Simulate Retry #${attempts + 1} (Same order_1042)`}
            </span>
          </button>
          {attempts > 0 ? (
            <button
              type="button"
              onClick={reset}
              className="inline-flex h-8 items-center gap-1 border border-border bg-card px-2.5 font-mono text-[10px] uppercase text-ink-muted hover:border-foreground hover:text-foreground"
            >
              <RotateCcw className="size-3" aria-hidden="true" />
              <span>Reset</span>
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.1em]">
          <span className="border border-border bg-bg-subtle px-2 py-1 text-ink-muted">
            Webhooks Received: <strong className="text-foreground">{attempts}</strong>
          </span>
          <span
            className={cn(
              "border px-2 py-1 font-semibold",
              daysGranted > 30
                ? "border-error/50 bg-error/10 text-error"
                : daysGranted === 30
                  ? "border-success/50 bg-success-tint text-success"
                  : "border-border bg-bg-subtle text-ink-muted"
            )}
          >
            Pro Days: +{daysGranted}d
          </span>
          <span
            className={cn(
              "border px-2 py-1 font-semibold",
              emailsSent > 1
                ? "border-error/50 bg-error/10 text-error"
                : emailsSent === 1
                  ? "border-success/50 bg-success-tint text-success"
                  : "border-border bg-bg-subtle text-ink-muted"
            )}
          >
            Emails Sent: {emailsSent}
          </span>
        </div>
      </div>

      {/* Animated SVG Architecture Pipeline */}
      <div className="overflow-x-auto bg-background p-3 pb-4 sm:p-5">
        <svg
          viewBox="0 0 760 170"
          className="h-auto w-full min-w-[600px] overflow-visible"
          role="img"
          aria-label="Interactive idempotency and retry architecture pipeline"
        >
          {/* Node 1: Razorpay Sender */}
          <rect
            x="8"
            y="34"
            width="148"
            height="76"
            className="fill-card stroke-border-strong"
            strokeWidth="1.5"
          />
          <text
            x="82"
            y="64"
            textAnchor="middle"
            className="fill-foreground font-mono text-[11px] font-semibold"
          >
            RAZORPAY
          </text>
          <text
            x="82"
            y="84"
            textAnchor="middle"
            className="fill-ink-faint font-mono text-[9.5px]"
          >
            order_1042 (×{attempts})
          </text>

          {/* Line 1 -> 2 */}
          <line x1="156" y1="72" x2="218" y2="72" className="stroke-border-strong" strokeWidth="2" />
          <polygon points="218,67 228,72 218,77" className="fill-ink-faint" />

          {/* Node 2: Webhook API */}
          <rect
            x="228"
            y="34"
            width="140"
            height="76"
            className="fill-card stroke-border-strong"
            strokeWidth="1.5"
          />
          <text
            x="298"
            y="64"
            textAnchor="middle"
            className="fill-foreground font-mono text-[11px] font-semibold"
          >
            WEBHOOK API
          </text>
          <text
            x="298"
            y="84"
            textAnchor="middle"
            className="fill-ink-faint font-mono text-[9.5px]"
          >
            HMAC Valid ✓
          </text>

          {/* Line 2 -> 3 */}
          <line x1="368" y1="72" x2="424" y2="72" className="stroke-border-strong" strokeWidth="2" />
          <polygon points="424,67 434,72 424,77" className="fill-ink-faint" />

          {/* Node 3: Idempotency Guard */}
          <rect
            x="434"
            y="28"
            width="148"
            height="88"
            className={cn(
              "transition-colors duration-200",
              !safeMode
                ? "fill-error/10 stroke-error/60"
                : lastOutcome === "blocked"
                  ? "fill-warning-tint stroke-warning"
                  : lastOutcome === "committed"
                    ? "fill-success-tint stroke-success"
                    : "fill-card stroke-border-strong"
            )}
            strokeWidth="1.8"
            strokeDasharray={safeMode ? undefined : "5 4"}
          />
          <text
            x="508"
            y="58"
            textAnchor="middle"
            className="fill-foreground font-mono text-[10.5px] font-semibold"
          >
            {safeMode ? "DB @UNIQUE GUARD" : "NO GUARD (SKIPPED)"}
          </text>
          <text
            x="508"
            y="78"
            textAnchor="middle"
            className="fill-ink-faint font-mono text-[9px]"
          >
            {safeMode ? "order_1042 seen?" : "Processes blindly!"}
          </text>
          <text
            x="508"
            y="98"
            textAnchor="middle"
            className={cn(
              "font-mono text-[9px] font-semibold",
              lastOutcome === "blocked"
                ? "fill-warning"
                : lastOutcome === "duplicated"
                  ? "fill-error"
                  : "fill-success"
            )}
          >
            {lastOutcome === "blocked"
              ? "YES → IGNORE (200 OK)"
              : lastOutcome === "committed"
                ? "NO → COMMIT ONCE"
                : lastOutcome === "duplicated"
                  ? "DOUBLE WRITE!"
                  : safeMode
                    ? "Transaction Lock"
                    : "Unsafe Handler"}
          </text>

          {/* Line 3 -> 4 (Commit path) */}
          <line
            x1="582"
            y1="72"
            x2="626"
            y2="72"
            className={
              lastOutcome === "duplicated"
                ? "stroke-error"
                : lastOutcome === "committed"
                  ? "stroke-success"
                  : "stroke-border-strong"
            }
            strokeWidth="2"
          />
          <polygon
            points="626,67 636,72 626,77"
            className={
              lastOutcome === "duplicated"
                ? "fill-error"
                : lastOutcome === "committed"
                  ? "fill-success"
                  : "fill-ink-faint"
            }
          />

          {/* Deflected Retry Return Path (Safe Mode) */}
          {safeMode ? (
            <>
              <path
                d="M 508 116 L 508 148 L 82 148 L 82 118"
                fill="none"
                className={
                  lastOutcome === "blocked" ? "stroke-warning" : "stroke-border"
                }
                strokeWidth="1.5"
                strokeDasharray="5 5"
              />
              <polygon
                points="77,120 82,110 87,120"
                className={lastOutcome === "blocked" ? "fill-warning" : "fill-border-strong"}
              />
              <text
                x="295"
                y="141"
                textAnchor="middle"
                className={cn(
                  "font-mono text-[9.5px]",
                  lastOutcome === "blocked" ? "fill-warning font-semibold" : "fill-ink-faint"
                )}
              >
                Duplicate Deflected Safely → Return 200 OK (Stop Retries)
              </text>
            </>
          ) : null}

          {/* Node 4: Database / User Ledger */}
          <rect
            x="636"
            y="34"
            width="116"
            height="76"
            className={cn(
              "transition-colors duration-200",
              lastOutcome === "duplicated"
                ? "fill-error/10 stroke-error"
                : daysGranted === 30
                  ? "fill-success-tint stroke-success"
                  : "fill-card stroke-border-strong"
            )}
            strokeWidth="1.5"
          />
          <text
            x="694"
            y="62"
            textAnchor="middle"
            className="fill-foreground font-mono text-[10.5px] font-semibold"
          >
            USER LEDGER
          </text>
          <text
            x="694"
            y="84"
            textAnchor="middle"
            className={cn(
              "font-mono text-[10px] font-semibold",
              daysGranted > 30
                ? "fill-error"
                : daysGranted === 30
                  ? "fill-success"
                  : "fill-ink-faint"
            )}
          >
            +{daysGranted}d · {emailsSent} mail
          </text>

          {/* Animated Packet Pulse */}
          {packetSeq > 0 ? (
            <motion.circle
              key={packetSeq}
              r="6"
              initial={{ cx: 156, cy: 72, opacity: 1 }}
              animate={
                lastOutcome === "blocked"
                  ? { cx: [156, 508, 508, 120], cy: [72, 72, 148, 148], opacity: [1, 1, 1, 0.2] }
                  : { cx: [156, 300, 508, 660], cy: [72, 72, 72, 72], opacity: [1, 1, 1, 0.3] }
              }
              transition={{ duration: 0.95, ease: "easeInOut" }}
              className={
                lastOutcome === "duplicated"
                  ? "fill-error"
                  : lastOutcome === "blocked"
                    ? "fill-warning"
                    : "fill-success"
              }
            />
          ) : null}
        </svg>
      </div>

      {/* Professor's Classroom Explanation */}
      <div
        className={cn(
          "flex items-start gap-2.5 border-t border-border px-4 py-3",
          lastOutcome === "duplicated" ? "bg-error/10" : "bg-bg-subtle/70"
        )}
      >
        {lastOutcome === "duplicated" ? (
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-error" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
        )}
        <div>
          <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
            Professor&apos;s Note
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-foreground">{explanation}</p>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * Lab 3: Transformer Self-Attention & Next-Token Prediction Interactive Lab
 * ============================================================================ */
type AttentionScenario = {
  id: "river" | "finance";
  label: string;
  meaningTag: string;
  tokens: string[];
  /// Attention weights matrix: weights[queryIndex][keyIndex] in 0..1
  weights: number[][];
  predictions: { token: string; prob: number; highlight?: boolean }[];
  notes: Record<number, string>;
};

const TRANSFORMER_SCENARIOS: Record<"river" | "finance", AttentionScenario> = {
  river: {
    id: "river",
    label: "Context A · River Bank",
    meaningTag: "GEOGRAPHY / NATURE",
    tokens: ["The", "bank", "by", "the", "river", "will"],
    weights: [
      [0.45, 0.35, 0.05, 0.05, 0.08, 0.02],
      [0.06, 0.16, 0.08, 0.04, 0.62, 0.04],
      [0.05, 0.36, 0.12, 0.05, 0.38, 0.04],
      [0.08, 0.14, 0.12, 0.18, 0.44, 0.04],
      [0.04, 0.56, 0.12, 0.06, 0.18, 0.04],
      [0.04, 0.42, 0.06, 0.04, 0.34, 0.1],
    ],
    predictions: [
      { token: "flood", prob: 64, highlight: true },
      { token: "overflow", prob: 21 },
      { token: "erode", prob: 11 },
      { token: "approve", prob: 1 },
    ],
    notes: {
      1: "Look at the thick emerald arc from 'bank' → 'river' (62%)! Because Self-Attention mixes 62% of 'river' into the vector for 'bank', the model now knows 'bank' means muddy riverbank — NOT a financial institution.",
      4: "'river' attends strongly back to 'bank' (56%), locking both tokens into a shared geography meaning inside the residual stream.",
      5: "The final token 'will' gathers context from 'bank' (42%) and 'river' (34%) so the Softmax output head predicts 'flood' (64%) instead of 'approve' (1%).",
    },
  },
  finance: {
    id: "finance",
    label: "Context B · Money Bank",
    meaningTag: "FINANCE / LENDING",
    tokens: ["The", "bank", "on", "my", "home", "loan"],
    weights: [
      [0.44, 0.38, 0.04, 0.04, 0.04, 0.06],
      [0.04, 0.12, 0.02, 0.02, 0.22, 0.58],
      [0.05, 0.34, 0.12, 0.07, 0.16, 0.26],
      [0.04, 0.16, 0.08, 0.16, 0.28, 0.28],
      [0.03, 0.24, 0.05, 0.14, 0.18, 0.36],
      [0.03, 0.48, 0.04, 0.08, 0.25, 0.12],
    ],
    predictions: [
      { token: "approved", prob: 62, highlight: true },
      { token: "rejected", prob: 22 },
      { token: "charged", prob: 12 },
      { token: "flooded", prob: 1 },
    ],
    notes: {
      1: "Same exact word 'bank' — completely different meaning! Now Self-Attention shoots a 58% arc to 'loan' and 22% to 'home', steering 'bank' into the financial vector neighborhood.",
      5: "'loan' pulls heavily from 'bank' (48%) and 'home' (25%), setting up the final token vector to predict 'approved' (62%) with high confidence.",
    },
  },
};

function TransformerAttentionLab() {
  const [scenarioId, setScenarioId] = useState<"river" | "finance">("river");
  const [queryIdx, setQueryIdx] = useState<number>(1); // Focus on "bank" by default
  const [passStage, setPassStage] = useState<0 | 1 | 2 | 3 | 4>(0);

  const scenario = TRANSFORMER_SCENARIOS[scenarioId];
  const rowWeights = scenario.weights[queryIdx] ?? scenario.weights[1]!;

  // Compute evenly spaced X centers for 6 tokens inside a 760px SVG viewBox
  const tokenCenterX = (idx: number) => 70 + idx * 124;

  const runForwardPass = () => {
    setPassStage(1);
    setTimeout(() => setPassStage(2), 480);
    setTimeout(() => setPassStage(3), 1020);
    setTimeout(() => setPassStage(4), 1560);
  };

  const switchScenario = (next: "river" | "finance") => {
    setScenarioId(next);
    setQueryIdx(1);
    setPassStage(0);
  };

  const defaultTokenNote = `Query token '${scenario.tokens[queryIdx]}' computes Q·Kᵀ dot products against every word in the sentence. Its strongest context link is '${
    scenario.tokens[
      rowWeights.reduce((best, val, idx) => (val > rowWeights[best]! ? idx : best), 0)
    ]
  }' (${Math.round(Math.max(...rowWeights) * 100)}%).`;

  const professorNote =
    passStage === 1
      ? "Stage 1 — Tokenize & Embed: Each word is mapped to a 4,096-number meaning vector + Positional Encoding so the Transformer knows word order."
      : passStage === 2
        ? `Stage 2 — Q · Kᵀ / √d Scoring: '${scenario.tokens[queryIdx]}' sends its Query vector across all 6 Keys to score contextual relevance in parallel.`
        : passStage === 3
          ? "Stage 3 — Weighted Value Blend: Softmax turns raw scores into percentages summing to 100%, then blends each word's Value vector accordingly."
          : passStage === 4
            ? `Stage 4 — Next-Token Prediction: The enriched final vector passes through the FFN + Softmax Head, predicting '${scenario.predictions[0]?.token}' at ${scenario.predictions[0]?.prob}% probability!`
            : (scenario.notes[queryIdx] ?? defaultTokenNote);

  return (
    <div className="my-7 border border-border-strong bg-card">
      {/* Lab Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-bg-subtle px-4 py-2.5">
        <div className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground">
          <Zap className="size-3.5 shrink-0 text-success" aria-hidden="true" />
          <span>Interactive Self-Attention Lab // Why &quot;Bank&quot; Changes Meaning</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex border border-border bg-card p-0.5 font-mono text-[10px] uppercase tracking-[0.08em]">
            <button
              type="button"
              onClick={() => switchScenario("river")}
              className={cn(
                "px-2.5 py-1 font-semibold transition-colors",
                scenarioId === "river"
                  ? "bg-foreground text-background"
                  : "text-ink-muted hover:text-foreground"
              )}
            >
              River Bank
            </button>
            <button
              type="button"
              onClick={() => switchScenario("finance")}
              className={cn(
                "px-2.5 py-1 font-semibold transition-colors",
                scenarioId === "finance"
                  ? "bg-foreground text-background"
                  : "text-ink-muted hover:text-foreground"
              )}
            >
              Money Bank
            </button>
          </div>

          <button
            type="button"
            onClick={runForwardPass}
            className="inline-flex h-7 items-center gap-1.5 border border-foreground bg-foreground px-3 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-background transition-colors hover:bg-transparent hover:text-foreground"
          >
            <Play className="size-2.5" aria-hidden="true" />
            <span>Run Forward Pass</span>
          </button>
        </div>
      </div>

      {/* Pipeline Step Indicator Strip */}
      <div className="grid grid-cols-2 gap-px border-b border-border bg-border font-mono text-[9.5px] uppercase tracking-[0.12em] sm:grid-cols-4">
        {[
          { step: 1, label: "01 · Embed + Pos" },
          { step: 2, label: "02 · Q·Kᵀ / √d" },
          { step: 3, label: "03 · Attention Mix" },
          { step: 4, label: "04 · Softmax Output" },
        ].map((item) => (
          <div
            key={item.step}
            className={cn(
              "px-3 py-2 text-center transition-colors",
              passStage === item.step
                ? "bg-success-tint font-semibold text-success"
                : passStage > item.step
                  ? "bg-card text-foreground"
                  : "bg-background text-ink-faint"
            )}
          >
            {item.label}
          </div>
        ))}
      </div>

      {/* Interactive SVG Attention Arc Visualizer */}
      <div className="bg-background p-4 sm:p-5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.12em]">
          <span className="text-ink-muted">
            Click any word below to inspect its{" "}
            <strong className="text-foreground">Query (Q) → Key (K)</strong> attention arcs
          </span>
          <span className="border border-success/40 bg-success-tint px-2 py-0.5 text-[9.5px] font-semibold text-success">
            Resolved Meaning: {scenario.meaningTag}
          </span>
        </div>

        <div className="overflow-x-auto pb-1">
        <svg
          viewBox="0 0 760 198"
          className="h-auto w-full min-w-[620px] overflow-visible"
          role="img"
          aria-label="Interactive self-attention arcs showing how each token attends to surrounding words"
        >
          {/* Attention Bezier Arcs from active queryIdx to every keyIdx */}
          {rowWeights.map((weight, keyIdx) => {
            const x1 = tokenCenterX(queryIdx);
            const x2 = tokenCenterX(keyIdx);
            const dist = Math.abs(keyIdx - queryIdx);
            const isStrong = weight >= 0.3;

            if (keyIdx === queryIdx) {
              // Self-attention loop above active token
              return (
                <g key={`self-${keyIdx}`}>
                  <path
                    d={`M ${x1 - 14} 122 C ${x1 - 24} 78, ${x1 + 24} 78, ${x1 + 14} 122`}
                    fill="none"
                    className="stroke-border-strong"
                    strokeWidth={1.5 + weight * 3}
                    strokeDasharray="3 3"
                  />
                  <text
                    x={x1}
                    y={86}
                    textAnchor="middle"
                    className="fill-ink-faint font-mono text-[9px]"
                  >
                    {Math.round(weight * 100)}%
                  </text>
                </g>
              );
            }

            const midX = (x1 + x2) / 2;
            const arcY = Math.max(18, 114 - dist * 22);
            const strokeWidth = 1 + weight * 6;

            return (
              <g key={`arc-${scenarioId}-${queryIdx}-${keyIdx}`}>
                <motion.path
                  d={`M ${x1} 122 Q ${midX} ${arcY} ${x2} 122`}
                  fill="none"
                  initial={{ pathLength: 0, opacity: 0.2 }}
                  animate={{ pathLength: 1, opacity: Math.max(0.22, Math.min(1, weight * 1.6)) }}
                  transition={{ duration: 0.45, ease: "easeOut" }}
                  className={isStrong ? "stroke-success" : "stroke-warning/70"}
                  strokeWidth={strokeWidth}
                />
                {weight >= 0.12 ? (
                  <g>
                    <rect
                      x={midX - 18}
                      y={(arcY + 122) / 2 - 14}
                      width="36"
                      height="16"
                      className={
                        isStrong
                          ? "fill-success-tint stroke-success"
                          : "fill-card stroke-border-strong"
                      }
                      strokeWidth="1"
                    />
                    <text
                      x={midX}
                      y={(arcY + 122) / 2 - 3}
                      textAnchor="middle"
                      className={cn(
                        "font-mono text-[9px] font-semibold",
                        isStrong ? "fill-success" : "fill-ink-muted"
                      )}
                    >
                      {Math.round(weight * 100)}%
                    </text>
                  </g>
                ) : null}
              </g>
            );
          })}

          {/* Clickable Token Nodes */}
          {scenario.tokens.map((word, idx) => {
            const cx = tokenCenterX(idx);
            const isQuery = idx === queryIdx;
            const weight = rowWeights[idx] ?? 0;
            const isStrongKey = !isQuery && weight >= 0.3;

            return (
              <g
                key={`${scenarioId}-${word}-${idx}`}
                onClick={() => {
                  setQueryIdx(idx);
                  setPassStage(0);
                }}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    setQueryIdx(idx);
                    setPassStage(0);
                  }
                }}
              >
                <rect
                  x={cx - 48}
                  y="124"
                  width="96"
                  height="52"
                  className={cn(
                    "transition-colors",
                    isQuery
                      ? "fill-foreground stroke-foreground"
                      : isStrongKey
                        ? "fill-success-tint stroke-success"
                        : "fill-card stroke-border-strong hover:stroke-foreground"
                  )}
                  strokeWidth={isQuery || isStrongKey ? 2 : 1.3}
                />
                <text
                  x={cx}
                  y="147"
                  textAnchor="middle"
                  className={cn(
                    "font-mono text-[12px] font-semibold",
                    isQuery ? "fill-background" : "fill-foreground"
                  )}
                >
                  {word}
                </text>
                <text
                  x={cx}
                  y="165"
                  textAnchor="middle"
                  className={cn(
                    "font-mono text-[8.5px] uppercase",
                    isQuery
                      ? "fill-background/75"
                      : isStrongKey
                        ? "fill-success font-semibold"
                        : "fill-ink-faint"
                  )}
                >
                  {isQuery ? "ACTIVE Q" : `K · ${Math.round(weight * 100)}%`}
                </text>
              </g>
            );
          })}
        </svg>
        </div>

        {/* Live Softmax Next-Token Probability Distribution */}
        <div className="mt-4 border border-border bg-card p-3.5">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.12em]">
            <span className="font-semibold text-foreground">
              Softmax Next-Token Probabilities
            </span>
            <span className="text-ink-faint">
              Prompt: &quot;{scenario.tokens.join(" ")} ___&quot;
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {scenario.predictions.map((pred) => (
              <div key={pred.token} className="flex items-center gap-2.5 font-mono text-[11px]">
                <span
                  className={cn(
                    "w-20 shrink-0 truncate",
                    pred.highlight ? "font-semibold text-success" : "text-ink-muted"
                  )}
                >
                  {pred.token}
                </span>
                <div className="h-3 flex-1 bg-bg-subtle">
                  <motion.div
                    key={`${scenarioId}-${pred.token}-${passStage === 4 ? "done" : "base"}`}
                    initial={{ width: 0 }}
                    animate={{ width: `${pred.prob}%` }}
                    transition={{ duration: 0.5, ease: "easeOut" }}
                    className={cn(
                      "h-full",
                      pred.highlight ? "bg-success" : "bg-border-strong"
                    )}
                  />
                </div>
                <span
                  className={cn(
                    "w-9 text-right tabular-nums",
                    pred.highlight ? "font-semibold text-success" : "text-ink-faint"
                  )}
                >
                  {pred.prob}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Professor's Classroom Explanation */}
      <div className="border-t border-border bg-bg-subtle/70 px-4 py-3">
        <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
          Classroom Walkthrough
        </p>
        <p className="mt-1 text-xs leading-relaxed text-foreground">{professorNote}</p>
      </div>
    </div>
  );
}

/* ============================================================================
 * Generic Interactive Concept Flowchart (Auto-generated for any future article)
 * ============================================================================ */
function GenericOutlineFlowLab({
  title,
  outline,
}: {
  title: string;
  outline: string[];
}) {
  const steps = outline.length > 0 ? outline : [title];
  const [activeStep, setActiveStep] = useState(0);

  return (
    <div className="my-7 border border-border-strong bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-bg-subtle px-4 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground">
        <span className="inline-flex min-w-0 items-center gap-2">
          <Zap className="size-3.5 shrink-0 text-success" aria-hidden="true" />
          Concept Architecture Roadmap
        </span>
        <span className="shrink-0 whitespace-nowrap text-ink-faint">
          Step {String(activeStep + 1).padStart(2, "0")} /{" "}
          {String(steps.length).padStart(2, "0")}
        </span>
      </div>
      <div className="grid grid-cols-1 gap-2 p-4 sm:grid-cols-2 xl:grid-cols-4">
        {steps.map((step, idx) => {
          const isActive = idx === activeStep;
          return (
            <button
              key={step}
              type="button"
              onClick={() => setActiveStep(idx)}
              className={cn(
                "flex min-w-0 flex-col items-start border p-3 text-left transition-colors",
                isActive
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-background text-ink-muted hover:border-foreground/50 hover:text-foreground"
              )}
            >
              <span
                className={cn(
                  "font-mono text-[9px] font-semibold uppercase tracking-[0.14em]",
                  isActive ? "text-background/70" : "text-ink-faint"
                )}
              >
                STAGE {String(idx + 1).padStart(2, "0")}
              </span>
              <span className="mt-1 break-words text-xs font-medium">{step}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Picks the bespoke interactive simulator for known Automation lessons,
 * or renders a clean interactive stage flowchart from any future article's outline.
 */
export function LearningInteractiveFlowchart({
  slug,
  title,
  outline,
}: {
  slug: string;
  title: string;
  outline: string[];
}) {
  if (slug.includes("webhooks-vs-polling")) {
    return <WebhooksVsPollingLab />;
  }
  if (slug.includes("idempotency-and-retries")) {
    return <IdempotencyRetriesLab />;
  }
  if (slug.includes("transformer")) {
    return <TransformerAttentionLab />;
  }
  return <GenericOutlineFlowLab title={title} outline={outline} />;
}
