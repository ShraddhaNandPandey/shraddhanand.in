"use client";

import { motion } from "framer-motion";
import { Cpu, Layers, ShieldCheck, Zap } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

type BlueprintNodeInfo = {
  id: string;
  label: string;
  role: string;
  detail: string;
  metric: string;
};

/* ============================================================================
 * Blueprint 1: Webhooks vs. Polling — 100% Coded SVG Architecture Diagram
 * ============================================================================ */
const WEBHOOK_NODES: Record<string, BlueprintNodeInfo> = {
  cron: {
    id: "cron",
    label: "Polling Client (Cron / Timer)",
    role: "Repeatedly asks on a fixed schedule",
    detail:
      "Your server runs a background loop every 5 seconds asking 'Has anything changed?'. Even at 3:00 AM with zero customers, it still fires 17,280 requests a day.",
    metric: "~99% empty responses",
  },
  pollServer: {
    id: "pollServer",
    label: "External API (Polling Target)",
    role: "Answers empty 204 checks all day",
    detail:
      "The external server has to authenticate and answer every single check, draining your API rate-limit quota and adding unnecessary database reads.",
    metric: "2–5s detection delay",
  },
  eventSource: {
    id: "eventSource",
    label: "Event Source (Razorpay / Stripe)",
    role: "Emits JSON only when something real happens",
    detail:
      "Zero traffic while idle. The millisecond a user completes a ₹199 UPI payment, the provider creates a signed JSON event (payment.captured) and pushes it out.",
    metric: "0 wasted calls",
  },
  hmacGate: {
    id: "hmacGate",
    label: "POST /api/webhook + HMAC Guard",
    role: "Cryptographic signature verification",
    detail:
      "Because anyone on the internet can hit a public URL, your server hashes the raw request body with your shared secret and compares it against the X-Signature header.",
    metric: "HMAC-SHA256 verified",
  },
  dbCommit: {
    id: "dbCommit",
    label: "Database & Instant Activation",
    role: "Commits state & unlocks access immediately",
    detail:
      "Once verified, your server records the payment and unlocks Pro access in under 50 milliseconds — before the user even closes the checkout modal.",
    metric: "<50ms end-to-end",
  },
};

function WebhooksVsPollingBlueprint() {
  const [selectedId, setSelectedId] = useState<string>("hmacGate");
  const active = WEBHOOK_NODES[selectedId] ?? WEBHOOK_NODES.hmacGate;

  return (
    <div className="mt-6 border border-border-strong bg-card">
      {/* Top Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-bg-subtle px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.14em]">
        <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
          <Layers className="size-3.5 shrink-0 text-brand-600 dark:text-brand-300" aria-hidden="true" />
          System Architecture // Polling vs. Event-Driven Webhooks
        </span>
        <span className="text-[9px] text-ink-faint">Click any block to inspect</span>
      </div>

      {/* Pure Coded Blueprint Grid Canvas */}
      <div
        className="relative overflow-hidden bg-background p-4 sm:p-6"
        style={{
          backgroundImage:
            "linear-gradient(to right, color-mix(in srgb, var(--border) 45%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--border) 45%, transparent) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          {/* LEFT PANEL: POLLING */}
          <div className="min-w-0 border border-warning/40 bg-card/95 p-3 backdrop-blur-xs sm:p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2 font-mono text-[10px] uppercase tracking-[0.12em]">
              <span className="font-semibold text-warning">Pattern A · Polling (Pull)</span>
              <span className="border border-warning/35 bg-warning-tint px-1.5 py-0.5 text-[9px] text-warning">
                Inefficient
              </span>
            </div>

            <div className="overflow-x-auto pb-1">
              <svg
                viewBox="0 0 380 185"
                className="h-auto w-full min-w-[300px] overflow-visible"
                role="img"
                aria-label="Coded vector architecture diagram of Polling repeated request loop"
              >
                {/* Client Node */}
                <g
                  onClick={() => setSelectedId("cron")}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") setSelectedId("cron");
                  }}
                >
                  <rect
                    x="8"
                    y="32"
                    width="118"
                    height="84"
                    className={cn(
                      "transition-colors",
                      selectedId === "cron"
                        ? "fill-warning-tint stroke-warning"
                        : "fill-background stroke-border-strong hover:stroke-warning"
                    )}
                    strokeWidth={selectedId === "cron" ? 2 : 1.4}
                  />
                  <text
                    x="67"
                    y="56"
                    textAnchor="middle"
                    className="fill-warning font-mono text-[8.5px] font-semibold uppercase"
                  >
                    CLIENT APP
                  </text>
                  <text
                    x="67"
                    y="76"
                    textAnchor="middle"
                    className="fill-foreground font-mono text-[11px] font-semibold"
                  >
                    CRON LOOP
                  </text>
                  <text
                    x="67"
                    y="96"
                    textAnchor="middle"
                    className="fill-ink-faint font-mono text-[9px]"
                  >
                    Every 5s ↻
                  </text>
                </g>

                {/* Repeated Top Arrows */}
                <line
                  x1="126"
                  y1="56"
                  x2="246"
                  y2="56"
                  className="stroke-warning/70"
                  strokeWidth="1.5"
                  strokeDasharray="5 5"
                />
                <polygon points="246,51 255,56 246,61" className="fill-warning" />
                <text
                  x="190"
                  y="46"
                  textAnchor="middle"
                  className="fill-warning font-mono text-[8.5px]"
                >
                  GET /status?
                </text>

                {/* Animated continuous polling pulses */}
                <motion.circle
                  r="4"
                  cy="56"
                  className="fill-warning"
                  animate={{ cx: [130, 248], opacity: [0, 1, 1, 0] }}
                  transition={{ duration: 1.4, repeat: Infinity, ease: "linear" }}
                />
                <motion.circle
                  r="3.5"
                  cy="92"
                  className="fill-ink-muted"
                  animate={{ cx: [250, 130], opacity: [0, 1, 1, 0] }}
                  transition={{ duration: 1.4, delay: 0.7, repeat: Infinity, ease: "linear" }}
                />

                {/* Return Empty Arrow */}
                <line
                  x1="255"
                  y1="92"
                  x2="135"
                  y2="92"
                  className="stroke-border-strong"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />
                <polygon points="135,87 126,92 135,97" className="fill-ink-faint" />
                <text
                  x="190"
                  y="109"
                  textAnchor="middle"
                  className="fill-ink-faint font-mono text-[8.5px]"
                >
                  204 Empty (×99)
                </text>

                {/* Server Node */}
                <g
                  onClick={() => setSelectedId("pollServer")}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") setSelectedId("pollServer");
                  }}
                >
                  <rect
                    x="256"
                    y="32"
                    width="116"
                    height="84"
                    className={cn(
                      "transition-colors",
                      selectedId === "pollServer"
                        ? "fill-warning-tint stroke-warning"
                        : "fill-background stroke-border-strong hover:stroke-warning"
                    )}
                    strokeWidth={selectedId === "pollServer" ? 2 : 1.4}
                  />
                  <text
                    x="314"
                    y="56"
                    textAnchor="middle"
                    className="fill-ink-faint font-mono text-[8.5px] uppercase"
                  >
                    PROVIDER
                  </text>
                  <text
                    x="314"
                    y="76"
                    textAnchor="middle"
                    className="fill-foreground font-mono text-[11px] font-semibold"
                  >
                    API SERVER
                  </text>
                  <text
                    x="314"
                    y="96"
                    textAnchor="middle"
                    className="fill-ink-faint font-mono text-[9px]"
                  >
                    Mostly Idle
                  </text>
                </g>

                {/* Bottom Metric Bar inside SVG */}
                <rect
                  x="8"
                  y="138"
                  width="364"
                  height="36"
                  className="fill-bg-subtle stroke-border"
                  strokeWidth="1"
                />
                <text
                  x="190"
                  y="160"
                  textAnchor="middle"
                  className="fill-warning font-mono text-[9.5px] font-semibold"
                >
                  BURNS CPU &amp; RATE LIMITS · DELAYED BY TIMER
                </text>
              </svg>
            </div>
          </div>

          {/* RIGHT PANEL: WEBHOOKS */}
          <div className="min-w-0 border border-success/45 bg-card/95 p-3 backdrop-blur-xs sm:p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2 font-mono text-[10px] uppercase tracking-[0.12em]">
              <span className="font-semibold text-success">Pattern B · Webhook (Push)</span>
              <span className="border border-success/40 bg-success-tint px-1.5 py-0.5 text-[9px] text-success">
                Real-Time
              </span>
            </div>

            <div className="overflow-x-auto pb-1">
              <svg
                viewBox="0 0 380 185"
                className="h-auto w-full min-w-[300px] overflow-visible"
                role="img"
                aria-label="Coded vector architecture diagram of event-driven Webhook instant push"
              >
                {/* Step 1: Event Source */}
                <g
                  onClick={() => setSelectedId("eventSource")}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") setSelectedId("eventSource");
                  }}
                >
                  <rect
                    x="6"
                    y="32"
                    width="102"
                    height="84"
                    className={cn(
                      "transition-colors",
                      selectedId === "eventSource"
                        ? "fill-success-tint stroke-success"
                        : "fill-background stroke-border-strong hover:stroke-success"
                    )}
                    strokeWidth={selectedId === "eventSource" ? 2 : 1.4}
                  />
                  <text
                    x="57"
                    y="56"
                    textAnchor="middle"
                    className="fill-success font-mono text-[8px] font-semibold"
                  >
                    01 · EVENT
                  </text>
                  <text
                    x="57"
                    y="75"
                    textAnchor="middle"
                    className="fill-foreground font-mono text-[10.5px] font-semibold"
                  >
                    RAZORPAY
                  </text>
                  <text
                    x="57"
                    y="95"
                    textAnchor="middle"
                    className="fill-ink-faint font-mono text-[8.5px]"
                  >
                    UPI Paid ⚡
                  </text>
                </g>

                {/* Arrow 1 -> 2 */}
                <line x1="108" y1="74" x2="132" y2="74" className="stroke-success" strokeWidth="1.8" />
                <polygon points="132,69 140,74 132,79" className="fill-success" />

                {/* Step 2: HMAC Webhook Endpoint */}
                <g
                  onClick={() => setSelectedId("hmacGate")}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") setSelectedId("hmacGate");
                  }}
                >
                  <rect
                    x="140"
                    y="32"
                    width="104"
                    height="84"
                    className={cn(
                      "transition-colors",
                      selectedId === "hmacGate"
                        ? "fill-success-tint stroke-success"
                        : "fill-background stroke-border-strong hover:stroke-success"
                    )}
                    strokeWidth={selectedId === "hmacGate" ? 2 : 1.4}
                  />
                  <text
                    x="192"
                    y="56"
                    textAnchor="middle"
                    className="fill-success font-mono text-[8px] font-semibold"
                  >
                    02 · VERIFY
                  </text>
                  <text
                    x="192"
                    y="75"
                    textAnchor="middle"
                    className="fill-foreground font-mono text-[10px] font-semibold"
                  >
                    HMAC GUARD
                  </text>
                  <text
                    x="192"
                    y="95"
                    textAnchor="middle"
                    className="fill-ink-faint font-mono text-[8.5px]"
                  >
                    POST /webhook
                  </text>
                </g>

                {/* Arrow 2 -> 3 */}
                <line x1="244" y1="74" x2="266" y2="74" className="stroke-success" strokeWidth="1.8" />
                <polygon points="266,69 274,74 266,79" className="fill-success" />

                {/* Step 3: DB Commit */}
                <g
                  onClick={() => setSelectedId("dbCommit")}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") setSelectedId("dbCommit");
                  }}
                >
                  <rect
                    x="274"
                    y="32"
                    width="100"
                    height="84"
                    className={cn(
                      "transition-colors",
                      selectedId === "dbCommit"
                        ? "fill-success-tint stroke-success"
                        : "fill-background stroke-border-strong hover:stroke-success"
                    )}
                    strokeWidth={selectedId === "dbCommit" ? 2 : 1.4}
                  />
                  <text
                    x="324"
                    y="56"
                    textAnchor="middle"
                    className="fill-success font-mono text-[8px] font-semibold"
                  >
                    03 · ACTION
                  </text>
                  <text
                    x="324"
                    y="75"
                    textAnchor="middle"
                    className="fill-foreground font-mono text-[10.5px] font-semibold"
                  >
                    UNLOCK PRO
                  </text>
                  <text
                    x="324"
                    y="95"
                    textAnchor="middle"
                    className="fill-ink-faint font-mono text-[8.5px]"
                  >
                    200 OK · 42ms
                  </text>
                </g>

                {/* Smooth single glowing packet gliding across the webhook pipeline */}
                <motion.circle
                  r="4.5"
                  cy="74"
                  className="fill-success"
                  animate={{ cx: [108, 192, 274], opacity: [0, 1, 1, 0] }}
                  transition={{ duration: 2.1, repeat: Infinity, repeatDelay: 0.7, ease: "easeInOut" }}
                />

                {/* Bottom Metric Bar inside SVG */}
                <rect
                  x="6"
                  y="138"
                  width="368"
                  height="36"
                  className="fill-success-tint/60 stroke-success/40"
                  strokeWidth="1"
                />
                <text
                  x="190"
                  y="160"
                  textAnchor="middle"
                  className="fill-success font-mono text-[9.5px] font-semibold"
                >
                  0 WASTED CALLS · INSTANT PUSH · PRODUCTION STANDARD
                </text>
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Node Inspector Callout */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-t border-border bg-bg-subtle px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em]">
            <Zap className="size-3 text-success" aria-hidden="true" />
            <span className="font-semibold text-foreground">{active.label}</span>
            <span className="text-ink-faint">— {active.role}</span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">{active.detail}</p>
        </div>
        <span className="shrink-0 border border-border-strong bg-card px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-foreground">
          {active.metric}
        </span>
      </div>
    </div>
  );
}

/* ============================================================================
 * Blueprint 2: Idempotency & Retries — 100% Coded SVG Architecture Diagram
 * ============================================================================ */
const IDEMPOTENCY_NODES: Record<string, BlueprintNodeInfo> = {
  retries: {
    id: "retries",
    label: "Network Retry Storm (3× Same Payload)",
    role: "At-least-once delivery guarantee",
    detail:
      "Payment gateways guarantee 'at-least-once' delivery. If your server takes 6 seconds to reply or a Wi-Fi packet drops, Razorpay automatically resends the exact same order_1042 payload.",
    metric: "3× incoming deliveries",
  },
  gateway: {
    id: "gateway",
    label: "Webhook API Handler",
    role: "Validates signature & extracts Idempotency Key",
    detail:
      "Your endpoint verifies the HMAC signature first, then pulls the stable unique key (providerOrderId = order_1042) before touching any user balance or sending email.",
    metric: "Key: order_1042",
  },
  guard: {
    id: "guard",
    label: "DB @unique Idempotency Guard",
    role: "Atomic database lock prevents double-writes",
    detail:
      "Inside a single DB transaction, we check/insert the @unique key. Attempt #1 wins the lock and commits. Attempts #2 and #3 hit the existing key and immediately short-circuit.",
    metric: "100% race-condition safe",
  },
  deflect: {
    id: "deflect",
    label: "Safe Duplicate Deflection (200 OK)",
    role: "Tells sender 'Already handled — stop retrying'",
    detail:
      "Never return 500 on a duplicate retry! Returning 200 OK tells Razorpay the payment is safely recorded so it immediately cancels future retries.",
    metric: "HTTP 200 OK · 0 side effects",
  },
  ledger: {
    id: "ledger",
    label: "User Ledger & Email Commit",
    role: "Executes side effects strictly ONCE",
    detail:
      "Whether the webhook arrives 1 time or 10 times, the user receives exactly +30 Pro days and 1 welcome receipt email — never double-credited or spammed.",
    metric: "1× write · +30d · 1 mail",
  },
};

function IdempotencyBlueprint() {
  const [selectedId, setSelectedId] = useState<string>("guard");
  const active = IDEMPOTENCY_NODES[selectedId] ?? IDEMPOTENCY_NODES.guard;

  return (
    <div className="mt-6 border border-border-strong bg-card">
      {/* Top Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-bg-subtle px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.14em]">
        <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
          <ShieldCheck className="size-3.5 shrink-0 text-success" aria-hidden="true" />
          System Architecture // 3× Network Retries → @unique Guard → 1× Safe Write
        </span>
        <span className="text-[9px] text-ink-faint">Click any block to inspect</span>
      </div>

      {/* Pure Coded Blueprint Grid Canvas */}
      <div
        className="relative overflow-hidden bg-background p-4 sm:p-6"
        style={{
          backgroundImage:
            "linear-gradient(to right, color-mix(in srgb, var(--border) 45%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--border) 45%, transparent) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      >
        <div className="overflow-x-auto border border-border bg-card/95 p-2.5 pb-3 backdrop-blur-xs sm:p-4">
          <svg
            viewBox="0 0 780 215"
            className="h-auto w-full min-w-[640px] overflow-visible"
            role="img"
            aria-label="Coded vector architecture blueprint of Idempotency Key filtering 3 webhook retries into 1 safe database write"
          >
            {/* Left Group: 3 Retry Packets */}
            <g
              onClick={() => setSelectedId("retries")}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") setSelectedId("retries");
              }}
            >
              <rect
                x="8"
                y="16"
                width="148"
                height="36"
                className={cn(
                  "transition-colors",
                  selectedId === "retries"
                    ? "fill-success-tint stroke-success"
                    : "fill-background stroke-success/60 hover:stroke-success"
                )}
                strokeWidth="1.4"
              />
              <text x="82" y="38" textAnchor="middle" className="fill-foreground font-mono text-[9.5px] font-semibold">
                #1 · order_1042 (NEW)
              </text>

              <rect
                x="8"
                y="64"
                width="148"
                height="36"
                className={cn(
                  "transition-colors",
                  selectedId === "retries"
                    ? "fill-warning-tint stroke-warning"
                    : "fill-background stroke-warning/60 hover:stroke-warning"
                )}
                strokeWidth="1.4"
                strokeDasharray="4 3"
              />
              <text x="82" y="86" textAnchor="middle" className="fill-warning font-mono text-[9.5px]">
                #2 · order_1042 (RETRY)
              </text>

              <rect
                x="8"
                y="112"
                width="148"
                height="36"
                className={cn(
                  "transition-colors",
                  selectedId === "retries"
                    ? "fill-warning-tint stroke-warning"
                    : "fill-background stroke-warning/60 hover:stroke-warning"
                )}
                strokeWidth="1.4"
                strokeDasharray="4 3"
              />
              <text x="82" y="134" textAnchor="middle" className="fill-warning font-mono text-[9.5px]">
                #3 · order_1042 (RETRY)
              </text>
            </g>

            {/* Funnel Lines to Gateway */}
            <path d="M 156 34 L 195 34 L 195 82 L 222 82" fill="none" className="stroke-success" strokeWidth="1.6" />
            <line x1="156" y1="82" x2="222" y2="82" className="stroke-warning/75" strokeWidth="1.5" strokeDasharray="4 4" />
            <path d="M 156 130 L 195 130 L 195 82 L 222 82" fill="none" className="stroke-warning/75" strokeWidth="1.5" strokeDasharray="4 4" />
            <polygon points="222,77 230,82 222,87" className="fill-foreground" />

            {/* Node 2: Webhook API */}
            <g
              onClick={() => setSelectedId("gateway")}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") setSelectedId("gateway");
              }}
            >
              <rect
                x="230"
                y="40"
                width="126"
                height="84"
                className={cn(
                  "transition-colors",
                  selectedId === "gateway"
                    ? "fill-bg-subtle stroke-foreground"
                    : "fill-background stroke-border-strong hover:stroke-foreground"
                )}
                strokeWidth={selectedId === "gateway" ? 2 : 1.5}
              />
              <text x="293" y="64" textAnchor="middle" className="fill-ink-faint font-mono text-[8.5px]">
                STEP 01
              </text>
              <text x="293" y="84" textAnchor="middle" className="fill-foreground font-mono text-[10.5px] font-semibold">
                WEBHOOK API
              </text>
              <text x="293" y="103" textAnchor="middle" className="fill-ink-faint font-mono text-[8.5px]">
                HMAC + Extract Key
              </text>
            </g>

            {/* Arrow 2 -> 3 */}
            <line x1="356" y1="82" x2="404" y2="82" className="stroke-foreground" strokeWidth="1.8" />
            <polygon points="404,77 412,82 404,87" className="fill-foreground" />

            {/* Node 3: Central DB @unique Shield */}
            <g
              onClick={() => setSelectedId("guard")}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") setSelectedId("guard");
              }}
            >
              <rect
                x="412"
                y="30"
                width="164"
                height="104"
                className={cn(
                  "transition-colors",
                  selectedId === "guard"
                    ? "fill-success-tint stroke-success"
                    : "fill-background stroke-success/70 hover:stroke-success"
                )}
                strokeWidth={selectedId === "guard" ? 2.2 : 1.6}
              />
              <text x="494" y="54" textAnchor="middle" className="fill-success font-mono text-[8.5px] font-semibold">
                IDEMPOTENCY SHIELD
              </text>
              <text x="494" y="76" textAnchor="middle" className="fill-foreground font-mono text-[11px] font-semibold">
                DB @UNIQUE LOCK
              </text>
              <text x="494" y="96" textAnchor="middle" className="fill-ink-faint font-mono text-[9px]">
                Seen order_1042?
              </text>
              <text x="494" y="116" textAnchor="middle" className="fill-success font-mono text-[8.5px] font-semibold">
                NO → WRITE · YES → SKIP
              </text>
            </g>

            {/* Arrow 3 -> 4 (Single Clean Commit) */}
            <line x1="576" y1="82" x2="626" y2="82" className="stroke-success" strokeWidth="2" />
            <polygon points="626,77 635,82 626,87" className="fill-success" />
            <text x="604" y="72" textAnchor="middle" className="fill-success font-mono text-[8.5px] font-semibold">
              1× ONLY
            </text>

            {/* Node 4: Ledger Commit */}
            <g
              onClick={() => setSelectedId("ledger")}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") setSelectedId("ledger");
              }}
            >
              <rect
                x="635"
                y="40"
                width="137"
                height="84"
                className={cn(
                  "transition-colors",
                  selectedId === "ledger"
                    ? "fill-success-tint stroke-success"
                    : "fill-background stroke-border-strong hover:stroke-success"
                )}
                strokeWidth={selectedId === "ledger" ? 2 : 1.5}
              />
              <text x="703" y="64" textAnchor="middle" className="fill-success font-mono text-[8.5px] font-semibold">
                SAFE COMMIT
              </text>
              <text x="703" y="84" textAnchor="middle" className="fill-foreground font-mono text-[10.5px] font-semibold">
                USER LEDGER
              </text>
              <text x="703" y="103" textAnchor="middle" className="fill-success font-mono text-[9px] font-semibold">
                +30d · 1 Email ✓
              </text>
            </g>

            {/* Deflected Duplicate Return Path */}
            <g
              onClick={() => setSelectedId("deflect")}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") setSelectedId("deflect");
              }}
            >
              <path
                d="M 494 134 L 494 184 L 230 184"
                fill="none"
                className={selectedId === "deflect" ? "stroke-warning" : "stroke-warning/75"}
                strokeWidth="1.6"
                strokeDasharray="5 5"
              />
              <polygon points="232,179 223,184 232,189" className="fill-warning" />
              <rect
                x="230"
                y="166"
                width="248"
                height="32"
                className={cn(
                  "transition-colors",
                  selectedId === "deflect"
                    ? "fill-warning-tint stroke-warning"
                    : "fill-bg-subtle stroke-warning/50 hover:stroke-warning"
                )}
                strokeWidth="1.2"
              />
              <text
                x="354"
                y="186"
                textAnchor="middle"
                className="fill-warning font-mono text-[9px] font-semibold"
              >
                #2 &amp; #3 DEFLECTED → RETURN 200 OK
              </text>
            </g>

            {/* Animated Signal Packets: #1 green goes through, #2 amber bounces down */}
            <motion.circle
              r="4.5"
              cy="82"
              className="fill-success"
              animate={{ cx: [195, 494, 635], opacity: [0, 1, 1, 0] }}
              transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 1.4, ease: "easeInOut" }}
            />
            <motion.circle
              r="4"
              className="fill-warning"
              animate={{
                cx: [195, 494, 494, 240],
                cy: [82, 82, 184, 184],
                opacity: [0, 1, 1, 1, 0],
              }}
              transition={{
                duration: 2.2,
                delay: 1.8,
                repeat: Infinity,
                repeatDelay: 1.4,
                ease: "easeInOut",
              }}
            />
          </svg>
        </div>
      </div>

      {/* Interactive Node Inspector Callout */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-t border-border bg-bg-subtle px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em]">
            <ShieldCheck className="size-3 text-success" aria-hidden="true" />
            <span className="font-semibold text-foreground">{active.label}</span>
            <span className="text-ink-faint">— {active.role}</span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">{active.detail}</p>
        </div>
        <span className="shrink-0 border border-border-strong bg-card px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-foreground">
          {active.metric}
        </span>
      </div>
    </div>
  );
}

/* ============================================================================
 * Blueprint 3: Transformer Architecture — 100% Coded SVG Decoder Pipeline
 * ============================================================================ */
const TRANSFORMER_NODES: Record<string, BlueprintNodeInfo> = {
  tokens: {
    id: "tokens",
    label: "01 · Tokenization (BPE)",
    role: "Splits raw text into integer token IDs",
    detail:
      "Transformers never read raw letters. A tokenizer chops text into sub-word chunks (e.g., 'Transformer' → [4182, 1963]) so rare words and code share a compact 50k–100k vocabulary.",
    metric: "Vocab: ~100k IDs",
  },
  embedding: {
    id: "embedding",
    label: "02 · Token Embeddings + Positional Encoding",
    role: "Maps IDs to meaning vectors + word order",
    detail:
      "Each token ID becomes a dense vector (e.g. 4,096 numbers). Because Attention processes all words in parallel instead of left-to-right, Positional Encoding (RoPE / Sine waves) stamps each word's exact position.",
    metric: "d_model: 4,096",
  },
  attention: {
    id: "attention",
    label: "03 · Multi-Head Self-Attention (Q·Kᵀ / √d)",
    role: "Every token looks at every other token for context",
    detail:
      "Each word projects into Query (what I'm looking for), Key (what I offer), and Value (my actual content). Multiple heads run in parallel — one tracks pronouns, another tracks grammar, another tracks facts.",
    metric: "O(n²) Context Mix",
  },
  residual: {
    id: "residual",
    label: "04 · Residual Skip + LayerNorm",
    role: "Gradient highway that enables 100+ deep layers",
    detail:
      "Instead of replacing a vector completely, each block adds a small refinement (x + Sublayer(x)) and normalizes scale. Without skip connections, deep models suffer vanishing gradients.",
    metric: "x + Sublayer(x)",
  },
  ffn: {
    id: "ffn",
    label: "05 · Feed-Forward Network (MLP)",
    role: "Stores world knowledge & transforms each token",
    detail:
      "After Attention gathers context across words, the MLP thinks privately on each token position — expanding 4× wider (e.g. 4,096 → 16,384) with GELU/SwiGLU non-linearity to retrieve learned facts.",
    metric: "4× Hidden Width",
  },
  softmax: {
    id: "softmax",
    label: "06 · Linear Head + Softmax Sampling",
    role: "Scores all 100k vocabulary words → picks next token",
    detail:
      "The final hidden vector is projected to vocabulary size and passed through Softmax to produce probabilities summing to 100%. One token is chosen, appended to the prompt, and the loop repeats.",
    metric: "1 Token / Forward Pass",
  },
};

function TransformerBlueprint() {
  const [selectedId, setSelectedId] = useState<string>("attention");
  const active = TRANSFORMER_NODES[selectedId] ?? TRANSFORMER_NODES.attention;

  return (
    <div className="mt-6 border border-border-strong bg-card">
      {/* Top Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-bg-subtle px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.14em]">
        <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
          <Cpu className="size-3.5 shrink-0 text-success" aria-hidden="true" />
          System Architecture // Decoder-Only Transformer Block (N× Layers)
        </span>
        <span className="text-[9px] text-ink-faint">Click any layer to inspect</span>
      </div>

      {/* Pure Coded Blueprint Grid Canvas */}
      <div
        className="relative overflow-hidden bg-background p-4 sm:p-6"
        style={{
          backgroundImage:
            "linear-gradient(to right, color-mix(in srgb, var(--border) 45%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--border) 45%, transparent) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      >
        <div className="overflow-x-auto border border-border bg-card/95 p-2.5 pb-3 backdrop-blur-xs sm:p-4">
          <svg
            viewBox="0 0 820 230"
            className="h-auto w-full min-w-[680px] overflow-visible"
            role="img"
            aria-label="Coded vector architecture diagram of a Transformer neural network from tokenization through multi-head self-attention, residual connections, feed-forward MLP, to softmax next-token prediction"
          >
            {/* Dashed N× Transformer Layer Enclosure */}
            <rect
              x="276"
              y="16"
              width="380"
              height="182"
              className="fill-bg-subtle/35 stroke-border-strong"
              strokeWidth="1.2"
              strokeDasharray="6 5"
            />
            <text
              x="288"
              y="33"
              className="fill-ink-faint font-mono text-[8.5px] font-semibold uppercase"
            >
              REPEATED ×N LAYERS (e.g. 32–96 BLOCKS)
            </text>

            {/* Residual Skip Connection Highway (Top Arch over Attention & FFN) */}
            <g
              onClick={() => setSelectedId("residual")}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") setSelectedId("residual");
              }}
            >
              <path
                d="M 284 116 L 284 54 L 466 54 L 466 106"
                fill="none"
                className={selectedId === "residual" ? "stroke-warning" : "stroke-warning/65"}
                strokeWidth={selectedId === "residual" ? 2 : 1.4}
                strokeDasharray="4 4"
              />
              <path
                d="M 466 116 L 466 54 L 642 54 L 642 106"
                fill="none"
                className={selectedId === "residual" ? "stroke-warning" : "stroke-warning/65"}
                strokeWidth={selectedId === "residual" ? 2 : 1.4}
                strokeDasharray="4 4"
              />
              <rect
                x="398"
                y="42"
                width="136"
                height="22"
                className={cn(
                  "transition-colors",
                  selectedId === "residual"
                    ? "fill-warning-tint stroke-warning"
                    : "fill-card stroke-warning/50 hover:stroke-warning"
                )}
                strokeWidth="1.1"
              />
              <text
                x="466"
                y="56"
                textAnchor="middle"
                className="fill-warning font-mono text-[8.5px] font-semibold"
              >
                + RESIDUAL &amp; NORM
              </text>
            </g>

            {/* Node 1: Tokens */}
            <g
              onClick={() => setSelectedId("tokens")}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") setSelectedId("tokens");
              }}
            >
              <rect
                x="6"
                y="76"
                width="104"
                height="80"
                className={cn(
                  "transition-colors",
                  selectedId === "tokens"
                    ? "fill-bg-subtle stroke-foreground"
                    : "fill-background stroke-border-strong hover:stroke-foreground"
                )}
                strokeWidth={selectedId === "tokens" ? 2 : 1.4}
              />
              <text x="58" y="98" textAnchor="middle" className="fill-ink-faint font-mono text-[8px]">
                01 · INPUT
              </text>
              <text x="58" y="118" textAnchor="middle" className="fill-foreground font-mono text-[10.5px] font-semibold">
                TOKENS
              </text>
              <text x="58" y="138" textAnchor="middle" className="fill-ink-faint font-mono text-[8.5px]">
                [418, 92, 17]
              </text>
            </g>

            {/* Arrow 1 -> 2 */}
            <line x1="110" y1="116" x2="130" y2="116" className="stroke-border-strong" strokeWidth="1.8" />
            <polygon points="130,111 138,116 130,121" className="fill-ink-muted" />

            {/* Node 2: Embeddings + Pos Encoding */}
            <g
              onClick={() => setSelectedId("embedding")}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") setSelectedId("embedding");
              }}
            >
              <rect
                x="138"
                y="76"
                width="120"
                height="80"
                className={cn(
                  "transition-colors",
                  selectedId === "embedding"
                    ? "fill-bg-subtle stroke-foreground"
                    : "fill-background stroke-border-strong hover:stroke-foreground"
                )}
                strokeWidth={selectedId === "embedding" ? 2 : 1.4}
              />
              <text x="198" y="98" textAnchor="middle" className="fill-ink-faint font-mono text-[8px]">
                02 · VECTORS
              </text>
              <text x="198" y="118" textAnchor="middle" className="fill-foreground font-mono text-[10px] font-semibold">
                EMBED + POS
              </text>
              <text x="198" y="138" textAnchor="middle" className="fill-ink-faint font-mono text-[8.5px]">
                Meaning + Order
              </text>
            </g>

            {/* Arrow 2 -> 3 */}
            <line x1="258" y1="116" x2="294" y2="116" className="stroke-success" strokeWidth="1.8" />
            <polygon points="294,111 302,116 294,121" className="fill-success" />

            {/* Node 3: Multi-Head Self-Attention */}
            <g
              onClick={() => setSelectedId("attention")}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") setSelectedId("attention");
              }}
            >
              <rect
                x="302"
                y="76"
                width="148"
                height="96"
                className={cn(
                  "transition-colors",
                  selectedId === "attention"
                    ? "fill-success-tint stroke-success"
                    : "fill-background stroke-success/70 hover:stroke-success"
                )}
                strokeWidth={selectedId === "attention" ? 2.2 : 1.6}
              />
              <text x="376" y="97" textAnchor="middle" className="fill-success font-mono text-[8px] font-semibold">
                03 · CORE ENGINE
              </text>
              <text x="376" y="116" textAnchor="middle" className="fill-foreground font-mono text-[10.5px] font-semibold">
                SELF-ATTENTION
              </text>
              <text x="376" y="135" textAnchor="middle" className="fill-ink-faint font-mono text-[8.5px]">
                Softmax(Q·Kᵀ / √d)·V
              </text>
              <text x="376" y="155" textAnchor="middle" className="fill-success font-mono text-[8px] font-semibold">
                MULTI-HEAD CONTEXT
              </text>
            </g>

            {/* Arrow 3 -> 4 */}
            <line x1="450" y1="116" x2="484" y2="116" className="stroke-success" strokeWidth="1.8" />
            <polygon points="484,111 492,116 484,121" className="fill-success" />

            {/* Node 4: Feed-Forward MLP */}
            <g
              onClick={() => setSelectedId("ffn")}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") setSelectedId("ffn");
              }}
            >
              <rect
                x="492"
                y="76"
                width="136"
                height="96"
                className={cn(
                  "transition-colors",
                  selectedId === "ffn"
                    ? "fill-success-tint stroke-success"
                    : "fill-background stroke-border-strong hover:stroke-success"
                )}
                strokeWidth={selectedId === "ffn" ? 2 : 1.5}
              />
              <text x="560" y="97" textAnchor="middle" className="fill-ink-faint font-mono text-[8px]">
                04 · KNOWLEDGE
              </text>
              <text x="560" y="116" textAnchor="middle" className="fill-foreground font-mono text-[10.5px] font-semibold">
                FFN / MLP
              </text>
              <text x="560" y="135" textAnchor="middle" className="fill-ink-faint font-mono text-[8.5px]">
                SwiGLU · 4× Width
              </text>
              <text x="560" y="155" textAnchor="middle" className="fill-ink-faint font-mono text-[8px]">
                Per-Token Reasoning
              </text>
            </g>

            {/* Arrow 4 -> 5 */}
            <line x1="628" y1="116" x2="672" y2="116" className="stroke-success" strokeWidth="1.8" />
            <polygon points="672,111 680,116 672,121" className="fill-success" />

            {/* Node 5: Linear + Softmax Output */}
            <g
              onClick={() => setSelectedId("softmax")}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") setSelectedId("softmax");
              }}
            >
              <rect
                x="680"
                y="76"
                width="134"
                height="80"
                className={cn(
                  "transition-colors",
                  selectedId === "softmax"
                    ? "fill-success-tint stroke-success"
                    : "fill-background stroke-border-strong hover:stroke-success"
                )}
                strokeWidth={selectedId === "softmax" ? 2 : 1.5}
              />
              <text x="747" y="98" textAnchor="middle" className="fill-success font-mono text-[8px] font-semibold">
                05 · OUTPUT
              </text>
              <text x="747" y="118" textAnchor="middle" className="fill-foreground font-mono text-[10.5px] font-semibold">
                SOFTMAX HEAD
              </text>
              <text x="747" y="138" textAnchor="middle" className="fill-success font-mono text-[8.5px] font-semibold">
                Next Token Prob %
              </text>
            </g>

            {/* Autoregressive Feedback Loop Arrow (Bottom) */}
            <path
              d="M 747 156 L 747 212 L 58 212 L 58 164"
              fill="none"
              className="stroke-border-strong"
              strokeWidth="1.3"
              strokeDasharray="5 5"
            />
            <polygon points="53,166 58,157 63,166" className="fill-ink-faint" />
            <text
              x="402"
              y="224"
              textAnchor="middle"
              className="fill-ink-faint font-mono text-[8.5px]"
            >
              AUTOREGRESSIVE LOOP: APPEND PREDICTED TOKEN → FEED BACK TO PREDICT NEXT WORD
            </text>

            {/* Animated Vector Token Gliding Across the Transformer Pipeline */}
            <motion.circle
              r="4.5"
              cy="116"
              className="fill-success"
              animate={{ cx: [110, 260, 376, 560, 680], opacity: [0, 1, 1, 1, 0] }}
              transition={{ duration: 2.8, repeat: Infinity, repeatDelay: 0.6, ease: "easeInOut" }}
            />
            {/* Animated Residual Pulse on Skip Highway */}
            <motion.circle
              r="3.2"
              className="fill-warning"
              animate={{
                cx: [284, 284, 466, 642, 642],
                cy: [116, 54, 54, 54, 112],
                opacity: [0, 1, 1, 1, 0],
              }}
              transition={{ duration: 2.8, delay: 0.8, repeat: Infinity, repeatDelay: 0.6, ease: "easeInOut" }}
            />
          </svg>
        </div>
      </div>

      {/* Interactive Layer Inspector Callout */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-t border-border bg-bg-subtle px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em]">
            <Cpu className="size-3 text-success" aria-hidden="true" />
            <span className="font-semibold text-foreground">{active.label}</span>
            <span className="text-ink-faint">— {active.role}</span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">{active.detail}</p>
        </div>
        <span className="shrink-0 border border-border-strong bg-card px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-foreground">
          {active.metric}
        </span>
      </div>
    </div>
  );
}

/* ============================================================================
 * Blueprint 4: Generic Coded Architecture Blueprint (For Future Lessons)
 * ============================================================================ */
function GenericConceptBlueprint({
  title,
  topic,
  outline,
}: {
  title: string;
  topic: string;
  outline: string[];
}) {
  const stages =
    outline.length > 0
      ? outline.slice(0, 4)
      : ["Core Concept", "How It Works", "Production Pattern", "Key Takeaway"];
  const [activeIdx, setActiveIdx] = useState(0);

  return (
    <div className="mt-6 border border-border-strong bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-bg-subtle px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.14em]">
        <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
          <Cpu className="size-3.5 shrink-0 text-brand-600 dark:text-brand-300" aria-hidden="true" />
          System Concept Blueprint // {topic}
        </span>
        <span className="text-[9px] text-ink-faint">Click stages to trace</span>
      </div>

      <div
        className="bg-background p-4 sm:p-5"
        style={{
          backgroundImage:
            "linear-gradient(to right, color-mix(in srgb, var(--border) 45%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--border) 45%, transparent) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      >
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          {stages.map((stage, idx) => (
            <button
              key={stage}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={cn(
                "flex min-w-0 flex-col border p-3.5 text-left transition-colors",
                activeIdx === idx
                  ? "border-foreground bg-card"
                  : "border-border bg-card/80 hover:border-border-strong"
              )}
            >
              <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
                STAGE {String(idx + 1).padStart(2, "0")}
              </span>
              <span className="mt-1.5 break-words text-xs font-semibold leading-snug text-foreground">
                {stage}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="border-t border-border bg-bg-subtle px-4 py-2.5 font-mono text-[10px] text-ink-muted">
        Focusing Stage {String(activeIdx + 1).padStart(2, "0")} of {stages.length} in{" "}
        <span className="font-semibold text-foreground">{title}</span>:{" "}
        <span className="text-foreground">{stages[activeIdx]}</span>
      </div>
    </div>
  );
}

/* ============================================================================
 * Public Entry Component
 * ============================================================================ */
export function LearningArchitectureBlueprint({
  slug,
  title,
  topic,
  outline,
}: {
  slug: string;
  title: string;
  topic: string;
  outline: string[];
}) {
  if (slug.includes("webhooks-vs-polling")) {
    return <WebhooksVsPollingBlueprint />;
  }
  if (slug.includes("idempotency-and-retries")) {
    return <IdempotencyBlueprint />;
  }
  if (slug.includes("transformer")) {
    return <TransformerBlueprint />;
  }
  return <GenericConceptBlueprint title={title} topic={topic} outline={outline} />;
}
