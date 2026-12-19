import { NextResponse } from "next/server";
import { db } from "@/lib/adapters/db";
import { email } from "@/lib/adapters/email";
import { rateLimit } from "@/lib/adapters/ratelimit";
import {
  assertTrustedOrigin,
  attributeRequest,
  configuredOriginUrl,
} from "@/lib/adapters/request-context";
import {
  CONTACT_RATE_LIMIT,
  CONTACT_TIME_TRAP_MS,
  contactSubmissionSchema,
} from "@/lib/validation/contact";

export const runtime = "nodejs";

/**
 * Contact pipeline (v2 §7.10; Phase 3 DoD) — Zod → Origin/CSRF check → rate
 * limit → honeypot + time-trap → persist Inquiry → console/resend email +
 * durable MessageLog rows. Never leaks whether a failure was spam-filtering
 * or validation to keep the abuse surface uniform.
 */
export async function POST(request: Request) {
  const origin = assertTrustedOrigin(request);
  if (!origin.ok) {
    return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  }

  const ctx = attributeRequest(request);
  const ip = ctx.clientIp ?? "unattributed";
  const limit = rateLimit(`contact:${ip}`, CONTACT_RATE_LIMIT, 10 * 60 * 1000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many messages sent recently. Please try again later." },
      { status: 429, headers: { "Retry-After": String(Math.ceil(limit.retryAfterMs / 1000)) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = contactSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }
  const data = parsed.data;

  // Honeypot — bots that fill the invisible field are silently rejected.
  if (data.company_website && data.company_website.length > 0) {
    return NextResponse.json({ error: "Validation failed." }, { status: 422 });
  }
  // Time-trap — human filling takes seconds; scripted submits under 3s are rejected.
  if (
    typeof data.form_loaded_at === "number" &&
    data.form_loaded_at > 0 &&
    Date.now() - data.form_loaded_at < CONTACT_TIME_TRAP_MS
  ) {
    return NextResponse.json({ error: "Validation failed." }, { status: 422 });
  }

  // Settings gate — the owner can disable the form from the admin panel.
  const settings = await db.siteSettings.findUnique({ where: { id: "site" } });
  if (settings && !settings.contactFormEnabled) {
    return NextResponse.json(
      { error: "The contact form is currently disabled. Please reach out by email instead." },
      { status: 503 }
    );
  }

  const inquiry = await db.inquiry.create({
    data: {
      name: data.name,
      email: data.email.toLowerCase(),
      organization: data.organization || null,
      pathway: data.pathway,
      topic: data.topic,
      subject: data.subject,
      message: data.message,
      referenceUrl: data.reference || null,
      status: "new",
      sourceIp: ctx.clientIp, // stored only when attribution is trustworthy
      userAgent: ctx.userAgent?.slice(0, 300) ?? null,
      referrer: request.headers.get("referer")?.slice(0, 300) ?? null,
    },
  });

  // Admin notification + sender confirmation (console adapter in sandbox;
  // each send persists a durable MessageLog row — AD-07).
  const adminEmail = settings?.contactEmail ?? `admin@${configuredOriginUrl().hostname}`;
  await email.send("inquiry-notification", {
    to: adminEmail,
    subject: `New ${data.pathway} inquiry: ${data.subject}`,
    lines: [
      `From: ${data.name} <${data.email}>${data.organization ? ` (${data.organization})` : ""}`,
      `Pathway: ${data.pathway} · Topic: ${data.topic}`,
      `Reference: ${data.reference || "—"}`,
      "",
      data.message,
    ],
    inquiryId: inquiry.id,
  });
  await email.send("inquiry-received", {
    to: data.email,
    subject: `Thank you for reaching out — "${data.subject}"`,
    lines: [
      `Hi ${data.name},`,
      "",
      "Thank you for your inquiry. It has been received and you will hear back shortly.",
      "",
      `Your message: "${data.subject}"`,
    ],
    inquiryId: inquiry.id,
  });

  await db.analyticsEvent.create({
    data: { eventType: "contact_submit", path: "/contact", metaJson: JSON.stringify({ pathway: data.pathway }) },
  });

  return NextResponse.json(
    { ok: true, message: "Your inquiry has been received." },
    { status: 201 }
  );
}
