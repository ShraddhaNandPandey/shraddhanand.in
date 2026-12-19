"use client";

import { Briefcase, ChevronDown, Languages, Sparkles } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

type HinglishGuide = {
  headline: string;
  intro: string;
  points: { label: string; text: string }[];
  tldr: string;
};

type InterviewQA = {
  question: string;
  level: "Fundamental" | "System Design" | "Senior / Prod";
  answer: string;
  proTip: string;
};

type LessonExtrasData = {
  hinglish: HinglishGuide;
  interviews: InterviewQA[];
};

function getLessonExtras(slug: string): LessonExtrasData | null {
  if (slug.includes("transformer")) {
    return {
      hinglish: {
        headline: "Transformer ko bilkul simple Hinglish mein samjho",
        intro:
          "Pehle ke AI models (RNN/LSTM) ek sentence ko ek-ek word karke left se right padhte the — lamba paragraph aate hi shuru ke words bhool jaate the. Transformer ne game change kar diya:",
        points: [
          {
            label: "Parallel Reading + Position",
            text: "Transformer poora sentence ek saath padhta hai (GPU super fast chalta hai). Aur kyunki sab words ek saath aate hain, har word ke saath Positional Encoding (order number) chipka dete hain taaki 'Dog bites man' aur 'Man bites dog' mix na ho.",
          },
          {
            label: "Self-Attention (Q, K, V ka magic)",
            text: "Har word baaki sab words ko dekh kar poochhta hai: 'Mera exact matlab kya hai?' Jaise 'The bank by the river' mein 'bank' word 'river' pe zyada focus (attention) karta hai, aur 'bank on my home loan' mein 'loan' pe! Query = tera sawaal, Key = dusre word ka tag, Value = uska asli matlab.",
          },
          {
            label: "Residual + MLP (Dimag & Memory)",
            text: "Attention context samajhta hai, aur uske baad FFN/MLP layer har token pe apni stored world-knowledge lagata hai. Residual skip connection (`x + layer(x)`) purani information ko 100 layers deep jaane par bhi khone nahi deta.",
          },
          {
            label: "Next-Token Loop + KV Cache",
            text: "End mein Softmax 1 lakh words ko % score deta hai aur sabse best agla word choose karta hai. Production mein purane words ke Key & Value ko KV Cache mein save rakhte hain taaki har naye word par poora prompt dobara calculate na karna pade.",
          },
        ],
        tldr: "Ek line mein: Transformer = Sab words ek saath padho + Self-Attention se context jodo + har step par sabse accurate agla token predict karo!",
      },
      interviews: [
        {
          question: "Why did Transformers replace RNNs and LSTMs for modern LLMs?",
          level: "Fundamental",
          answer:
            "RNNs process tokens strictly sequentially (token t waits for t-1), which blocks GPU parallelization during training and causes vanishing/forgetting gradients over long distances. Transformers process all tokens in parallel using Self-Attention, giving every word a direct O(1) hop to any other word regardless of distance.",
          proTip:
            "Mention both training speed (parallel matrix multiplications on GPUs) and long-range dependency capture — interviewers love hearing both hardware and modeling reasons.",
        },
        {
          question:
            "Explain Query (Q), Key (K), and Value (V) in Self-Attention — and why do we divide by √d_k?",
          level: "Fundamental",
          answer:
            "Each token's embedding is linearly projected into three vectors: Query (what information this token is looking for), Key (what label/content this token advertises), and Value (the actual representation to pass forward). We compute Softmax((Q · Kᵀ) / √d_k) · V. Dividing by √d_k prevents dot-product magnitudes from growing huge when vector dimension d_k is large, which would push Softmax into flat regions with near-zero gradients.",
          proTip:
            "Be ready to write the variance intuition: if Q and K entries have variance 1, their dot product has variance d_k, so dividing by √d_k restores unit variance.",
        },
        {
          question:
            "Why is Positional Encoding required in Transformers, and why do modern LLMs prefer RoPE over sinusoidal encoding?",
          level: "System Design",
          answer:
            "Self-Attention is permutation-equivariant — without position signals, it treats input tokens like an unordered set. Classic Transformers add fixed sine/cosine vectors to embeddings. Modern LLMs (Llama, Mistral, Gemini) use RoPE (Rotary Position Embeddings), which rotates Q and K vectors by position-dependent angles so the dot product naturally encodes relative distance between tokens and extrapolates better to longer contexts.",
          proTip:
            "Highlight 'relative distance' vs 'absolute index' — that is the exact engineering reason RoPE wins for long-context LLMs.",
        },
        {
          question:
            "What is Causal Masking, and how does a Decoder-Only LLM (GPT/Claude) differ from an Encoder-Only model (BERT)?",
          level: "System Design",
          answer:
            "Causal Masking sets upper-triangular attention scores (future positions) to -∞ before Softmax so token i can only attend to tokens ≤ i. Decoder-Only models use causal masking for autoregressive text generation (predicting the next token). Encoder-Only models like BERT use bidirectional attention (every word sees both left and right), making them ideal for embeddings, classification, and search rather than open-ended generation.",
          proTip:
            "Note that during training, causal masking still allows a Decoder-Only model to compute loss on all N token positions in a single parallel forward pass.",
        },
        {
          question:
            "What is a KV Cache in LLM inference, how does it speed up generation, and what is the tradeoff?",
          level: "Senior / Prod",
          answer:
            "During autoregressive decoding, previously generated tokens never change their Key and Value vectors because of causal masking. Instead of recomputing K and V for the entire prompt on every generated word, we cache them in GPU VRAM and only compute Q, K, V for the single newest token. The tradeoff is VRAM memory consumption, which scales linearly with batch size × sequence length × layers.",
          proTip:
            "Bonus senior point: mention Grouped-Query Attention (GQA) and PagedAttention (vLLM) as the two main techniques used in production to shrink KV Cache memory pressure.",
        },
        {
          question:
            "Self-Attention has O(n²) time and memory complexity. How do production LLMs serve 128k+ token context windows?",
          level: "Senior / Prod",
          answer:
            "Naive attention materializes an N × N matrix in slow GPU HBM memory. Production systems use FlashAttention (IO-aware tiling that computes exact attention inside fast on-chip SRAM without storing the full N × N matrix in HBM), Grouped-Query Attention (fewer KV heads), sliding-window / sparse attention patterns, and KV quantization (FP8/INT8).",
          proTip:
            "Emphasize that FlashAttention computes the exact same mathematical output — it is a memory-hierarchy (SRAM vs HBM) systems optimization, not an approximation.",
        },
      ],
    };
  }

  if (slug.includes("webhooks-vs-polling")) {
    return {
      hinglish: {
        headline: "Webhooks vs. Polling ko simple Hinglish mein samjho",
        intro:
          "Jab do apps (jaise tumhari website aur Razorpay) ko aapas mein baat karni hoti hai, toh sirf do tareeke hote hain:",
        points: [
          {
            label: "Polling = Baar-baar poochhna",
            text: "Tumhara server har 5 second mein Razorpay ko call karta hai: 'Kya payment aaya? Nahi? Theek hai, 5 second baad phir poochhunga.' 99% calls khali jaate hain — CPU, bandwidth aur API rate limit sab waste!",
          },
          {
            label: "Webhook = Doorbell (Instant Push)",
            text: "Tum Razorpay ko apna ek URL (`/api/webhook`) de dete ho. Jaise hi customer UPI se ₹199 pay karta hai, Razorpay khud tumhare server ko HTTP POST bhej kar bolta hai: 'Payment ho gaya, Pro unlock kar do!' Zero wasted calls aur instant speed.",
          },
          {
            label: "HMAC Signature = Security Guard",
            text: "Kyunki webhook URL public hota hai, koi hacker bhi fake POST bhej sakta hai. Isliye hum shared secret se HMAC-SHA256 signature verify karte hain — match hua toh hi database update hoga.",
          },
        ],
        tldr: "Ek line mein: Polling = khud bahar jaakar mailbox check karna; Webhook = postman ka ghar ki doorbell bajana jab letter aaye!",
      },
      interviews: [
        {
          question: "When would you choose Polling over Webhooks in a real production system?",
          level: "Fundamental",
          answer:
            "Choose Polling when your client sits behind a strict corporate firewall/NAT with no public inbound URL, when the third-party API does not support webhooks, or when you want complete control over your ingestion rate during traffic spikes without getting DDoS'd by a burst of webhook deliveries.",
          proTip:
            "Interviewers ask this to make sure you don't blindly say 'Webhooks are always better.' Mention rate-control and firewall constraints!",
        },
        {
          question: "How do you secure a public Webhook endpoint against spoofed or replayed requests?",
          level: "System Design",
          answer:
            "Verify the provider's cryptographic HMAC-SHA256 signature computed over the raw request body using a timing-safe comparison (`crypto.timingSafeEqual`). To block replay attacks, also validate the webhook timestamp header (reject payloads older than ~5 minutes) and deduplicate event IDs in your database.",
          proTip:
            "Always mention verifying against the RAW request body bytes — parsing JSON and re-stringifying breaks HMAC signatures.",
        },
        {
          question: "What happens if your Webhook handler takes 15 seconds to process a payment?",
          level: "Senior / Prod",
          answer:
            "Most webhook providers time out after 3–5 seconds, treat the request as failed, and schedule automatic retries — causing duplicate processing and backlog storms. Best practice is to verify the signature, enqueue the raw event into a durable queue (or DB table), immediately return HTTP 200 OK in <200ms, and process asynchronously in a worker.",
          proTip:
            "The magic phrase here is: 'Acknowledge fast (<200ms), process asynchronously with idempotency.'",
        },
        {
          question: "How do you handle missed Webhooks if your server had 10 minutes of downtime?",
          level: "Senior / Prod",
          answer:
            "Rely on the provider's exponential-backoff retry schedule first, AND run a periodic low-frequency reconciliation job (polling the provider's list-payments API once every hour or on user checkout return) to catch any permanently dropped events.",
          proTip:
            "Production payment systems combine both: Webhooks for real-time speed + Reconciliation polling for 100% reliability.",
        },
      ],
    };
  }

  if (slug.includes("idempotency-and-retries")) {
    return {
      hinglish: {
        headline: "Idempotency & Retries ko simple Hinglish mein samjho",
        intro:
          "Internet reliable nahi hota — kabhi network drop hota hai, kabhi timeout. Isliye payment gateways (Razorpay/Stripe) same webhook 2–5 baar dobara bhej sakte hain:",
        points: [
          {
            label: "Problem kya hoti hai?",
            text: "Agar tumhare code ne same `order_1042` ko 3 baar process kar diya, toh user ne sirf ₹199 diya hoga lekin usse +90 days Pro aur 3 welcome emails chali jayengi — ya double charge ho jayega!",
          },
          {
            label: "Idempotency ka simple rule",
            text: "Ek operation ko 1 baar chalao ya 10 baar — final result EXACT same rehna chahiye. Jaise lift ka button: 5 baar dabao tab bhi lift ek hi aayegi.",
          },
          {
            label: "Production Fix = DB @unique Guard + 200 OK",
            text: "Har payment ka unique `order_id` database mein `@unique` constraint ke saath save karo. Pehli baar aaye toh commit karo (+30d). Dobara aaye toh DB turant pehchan leta hai, duplicate side-effects skip karta hai, aur provider ko `200 OK` bhej deta hai taaki woh retry band kar de.",
          },
        ],
        tldr: "Ek line mein: Har retry ke liye unique ID lock lagao — pehli baar kaam karo, duplicate par bina kuch tode `200 OK` bol do!",
      },
      interviews: [
        {
          question: "What is Idempotency in distributed systems, and why isn't an in-memory Set enough?",
          level: "Fundamental",
          answer:
            "An operation is idempotent if executing it multiple times produces the exact same system state as executing it once. An in-memory Set fails as soon as you run multiple server instances (horizontal scaling) or restart a container — the idempotency key must live in a shared durable store (PostgreSQL `@unique` table or Redis with atomic SETNX).",
          proTip:
            "Mention race conditions too: two identical retries arriving 2ms apart will both pass an `if (!exists)` check unless enforced atomically by a DB `@unique` constraint or transaction lock.",
        },
        {
          question: "When you detect a duplicate webhook retry, should you return HTTP 409 Conflict or HTTP 200 OK?",
          level: "System Design",
          answer:
            "Return HTTP 200 OK. Webhook senders interpret 4xx/5xx responses as delivery failures and will keep retrying for hours (and may even auto-disable your webhook endpoint). Returning 200 OK tells the provider 'We already safely processed this event — stop retrying.'",
          proTip:
            "Contrast webhooks (return 200 OK) with client-facing REST APIs (where returning the original cached 200/201 response for the same Idempotency-Key header is standard, like Stripe does).",
        },
        {
          question: "Explain Exponential Backoff with Jitter — why is Jitter critical during outages?",
          level: "Senior / Prod",
          answer:
            "Exponential backoff increases wait times between retries (e.g., 1s, 2s, 4s, 8s). Adding Jitter (random delay variance) spreads out retry waves across clients. Without jitter, thousands of failed clients all retry at the exact same second (a 'Thundering Herd'), immediately crashing a recovering server again.",
          proTip:
            "Always combine retries with a maximum retry cap and a Dead-Letter Queue (DLQ) so poison messages don't loop forever.",
        },
        {
          question: "How do you prevent double-sending an email when a DB transaction succeeds but the email API times out?",
          level: "Senior / Prod",
          answer:
            "Use the Transactional Outbox pattern: inside the same DB transaction that marks the payment as `paid`, insert a row into an `outbox_emails` table with a unique `event_id`. A background worker picks up pending outbox rows and passes the same idempotency key to the email provider.",
          proTip:
            "Bringing up the Transactional Outbox pattern immediately signals strong senior backend architecture maturity.",
        },
      ],
    };
  }

  return null;
}

export function LearningHinglishBox({ slug }: { slug: string }) {
  const extras = getLessonExtras(slug);
  if (!extras) return null;

  const { hinglish } = extras;

  return (
    <section
      id="hinglish-explainer"
      aria-labelledby="hinglish-heading"
      className="my-7 scroll-mt-24 border border-brand-500/40 bg-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-bg-subtle px-4 py-2.5">
        <div className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground">
          <Languages className="size-3.5 shrink-0 text-brand-600 dark:text-brand-300" aria-hidden="true" />
          <span id="hinglish-heading">Hinglish Explainer // Simple Classroom Version</span>
        </div>
        <span className="border border-border-strong bg-card px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
          Hindi + English
        </span>
      </div>

      <div className="p-4 sm:p-5">
        <h2 className="font-heading text-base font-semibold uppercase tracking-[0.02em] text-foreground sm:text-lg">
          {hinglish.headline}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">{hinglish.intro}</p>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {hinglish.points.map((pt, idx) => (
            <div
              key={pt.label}
              className="min-w-0 break-words border border-border bg-background p-3.5"
            >
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-foreground">
                {String(idx + 1).padStart(2, "0")} · {pt.label}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{pt.text}</p>
            </div>
          ))}
        </div>

        <div className="mt-4 border-l-2 border-success bg-success-tint/50 px-3.5 py-2.5">
          <p className="text-xs font-medium leading-relaxed text-foreground">
            {hinglish.tldr}
          </p>
        </div>
      </div>
    </section>
  );
}

export function LearningInterviewPrep({ slug }: { slug: string }) {
  const extras = getLessonExtras(slug);
  const [openIndices, setOpenIndices] = useState<Record<number, boolean>>({ 0: true });

  if (!extras || extras.interviews.length === 0) return null;

  const { interviews } = extras;
  const allExpanded = interviews.every((_, idx) => Boolean(openIndices[idx]));

  const toggleIndex = (idx: number) => {
    setOpenIndices((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const toggleAll = () => {
    if (allExpanded) {
      setOpenIndices({});
    } else {
      const next: Record<number, boolean> = {};
      interviews.forEach((_, idx) => {
        next[idx] = true;
      });
      setOpenIndices(next);
    }
  };

  return (
    <section
      id="interview-questions"
      aria-labelledby="interview-heading"
      className="mt-8 scroll-mt-24 border border-border-strong bg-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-bg-subtle px-4 py-3">
        <div className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground">
          <Briefcase className="size-3.5 shrink-0 text-warning" aria-hidden="true" />
          <span id="interview-heading">
            Interview Prep // Top {interviews.length} Questions Asked on This Topic
          </span>
        </div>

        <button
          type="button"
          onClick={toggleAll}
          className="border border-border bg-card px-2.5 py-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] text-ink-muted transition-colors hover:border-foreground hover:text-foreground"
        >
          {allExpanded ? "Collapse All" : "Expand All Answers"}
        </button>
      </div>

      <div className="divide-y divide-border">
        {interviews.map((item, idx) => {
          const isOpen = Boolean(openIndices[idx]);
          return (
            <div key={item.question} className="bg-card">
              <button
                type="button"
                onClick={() => toggleIndex(idx)}
                aria-expanded={isOpen}
                className="flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-bg-subtle/60"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.12em]">
                    <span className="font-semibold text-ink-faint">
                      Q{String(idx + 1).padStart(2, "0")}
                    </span>
                    <span
                      className={cn(
                        "border px-1.5 py-0.5 text-[8.5px] font-semibold",
                        item.level === "Senior / Prod"
                          ? "border-warning/40 bg-warning-tint text-warning"
                          : item.level === "System Design"
                            ? "border-brand-500/40 bg-bg-subtle text-foreground"
                            : "border-success/40 bg-success-tint text-success"
                      )}
                    >
                      {item.level}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-semibold leading-snug text-foreground">
                    {item.question}
                  </p>
                </div>
                <ChevronDown
                  className={cn(
                    "mt-1 size-4 shrink-0 text-ink-muted transition-transform duration-200",
                    isOpen ? "rotate-180 text-foreground" : ""
                  )}
                  aria-hidden="true"
                />
              </button>

              {isOpen ? (
                <div className="border-t border-border/60 bg-background px-4 py-3.5">
                  <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-success">
                    Model Answer
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                    {item.answer}
                  </p>

                  <div className="mt-3 flex items-start gap-2 border border-border bg-bg-subtle/70 px-3 py-2.5">
                    <Sparkles className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" />
                    <p className="text-xs leading-relaxed text-foreground">
                      <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.1em] text-warning">
                        Interviewer Tip:{" "}
                      </span>
                      {item.proTip}
                    </p>
                  </div>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
