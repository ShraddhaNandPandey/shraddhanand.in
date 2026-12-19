import { db } from "@/lib/adapters/db";

/**
 * AD-07 `email` adapter — console implementation in the sandbox (formats the
 * transactional email AND persists a durable MessageLog row); `resend`
 * activates in production via RESEND_API_KEY + EMAIL_FROM. One durable log
 * for both modes.
 */

export type EmailTemplate =
  | "inquiry-received"
  | "inquiry-notification"
  | "inquiry-reply"
  | "learning-otp"
  | "learning-activated"
  | "learning-digest";

export type EmailPayload = {
  to: string;
  subject: string;
  lines: string[];
  inquiryId?: string;
};

type SendResult = {
  status: "sent" | "logged-only" | "failed";
  providerMessageId?: string;
  error?: string;
};

function render(template: EmailTemplate, payload: EmailPayload): string {
  const header = {
    "inquiry-received": "Thank you for reaching out",
    "inquiry-notification": "New portfolio inquiry",
    "inquiry-reply": "A reply to your inquiry",
    "learning-otp": "Your Daily Learning sign-in code",
    "learning-activated": "Welcome to Daily Learning Pro",
    "learning-digest": "New Daily Learning Concept",
  }[template];
  return [header, "=".repeat(header.length), "", ...payload.lines, "", "— SHRADDHANAND."].join("\n");
}

async function sendWithResend(template: EmailTemplate, payload: EmailPayload): Promise<SendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    return { status: "failed", error: "Resend not configured (missing RESEND_API_KEY or EMAIL_FROM)." };
  }
  try {
    const cleanSubject = payload.subject.replace(/[\r\n]+/g, " ").trim();
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [payload.to],
        subject: cleanSubject,
        text: render(template, payload),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      const body = await response.text();
      return { status: "failed", error: `Resend HTTP ${response.status}: ${body.slice(0, 200)}` };
    }
    const data = (await response.json()) as { id?: string };
    return { status: "sent", providerMessageId: data.id };
  } catch (error) {
    return { status: "failed", error: error instanceof Error ? error.message : "Unknown Resend error" };
  }
}

/**
 * Send a transactional email. Never throws for delivery failures — the
 * inquiry pipeline must not break on email problems; failures are recorded
 * in MessageLog and surfaced to the admin CRM.
 */
export async function send(template: EmailTemplate, payload: EmailPayload): Promise<SendResult> {
  const useResend = Boolean(process.env.RESEND_API_KEY) && Boolean(process.env.EMAIL_FROM);
  let result: SendResult;

  const cleanSubject = payload.subject.replace(/[\r\n]+/g, " ").trim();
  if (useResend) {
    result = await sendWithResend(template, { ...payload, subject: cleanSubject });
  } else {
    // Console adapter — full transparency in dev.log, status `logged-only`.
    console.log(`[email:${template}] To: ${payload.to} | Subject: ${cleanSubject}`);
    for (const line of payload.lines) {
      if (line) console.log(`  ${line}`);
    }
    result = { status: "logged-only" };
  }

  try {
    await db.messageLog.create({
      data: {
        template,
        recipient: payload.to,
        subject: cleanSubject,
        inquiryId: payload.inquiryId ?? null,
        provider: useResend ? "resend" : "console",
        status: result.status,
        providerMessageId: result.providerMessageId ?? null,
        error: result.error ?? null,
        sentAt: result.status === "sent" ? new Date() : null,
      },
    });
  } catch (err) {
    console.error("[email] Failed to persist MessageLog:", err);
  }

  return result;
}

export const email = { send };
