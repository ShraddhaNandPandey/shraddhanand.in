import { db } from "@/lib/adapters/db";
import { createFirstAdmin, createSession, sessionCookieAttributes, adminExists } from "@/lib/adapters/auth";
import { rateLimit } from "@/lib/adapters/ratelimit";
import { absoluteUrl, assertTrustedOrigin, attributeRequest } from "@/lib/adapters/request-context";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * One-time first-admin setup route (AD-05 R1) — a plain route handler so the
 * HTTP semantics are exact:
 *  - Before the first admin exists: branded HTML form (GET) + atomic POST.
 *  - After the first admin exists: HTTP 410 Gone, permanently, for every
 *    method — the token is consumed because creation requires an empty
 *    AdminUser table inside the same transaction that validates it.
 *  - Rate-limited with uniform error responses (no token-validity oracle).
 *  - No default credentials exist anywhere; the token comes from the
 *    environment and is never logged, stored or echoed.
 */

const BRAND = { primary: "#6425D8", hover: "#521BB0", tint: "#F0ECFF", ink: "#17152A", muted: "#69677A", border: "#E8E5F0" };

function page(title: string, body: string, status = 200): NextResponse {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<title>${title} — SHRADDHANAND. Admin</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
         background: ${BRAND.tint}; color: ${BRAND.ink}; display: flex; min-height: 100vh; align-items: center; justify-content: center; padding: 24px; }
  .card { background: #fff; border: 1px solid ${BRAND.border}; border-radius: 24px; box-shadow: 0 24px 60px rgba(50, 16, 106, .10);
          width: 100%; max-width: 440px; padding: 40px 36px; }
  .mark { width: 44px; height: 44px; border-radius: 12px; background: linear-gradient(135deg, ${BRAND.primary}, #8257E8);
          color: #fff; font-weight: 700; font-size: 20px; display: flex; align-items: center; justify-content: center; margin-bottom: 18px; }
  h1 { font-size: 22px; margin: 0 0 6px; }
  p.lead { color: ${BRAND.muted}; font-size: 14px; line-height: 1.6; margin: 0 0 24px; }
  label { display: block; font-size: 13px; font-weight: 600; margin: 14px 0 6px; }
  input { width: 100%; height: 44px; border: 1px solid ${BRAND.border}; border-radius: 10px; padding: 0 12px; font-size: 14px; outline: none; }
  input:focus { border-color: ${BRAND.primary}; box-shadow: 0 0 0 3px rgba(100, 37, 216, .15); }
  button { margin-top: 22px; width: 100%; height: 48px; border: 0; border-radius: 10px; background: ${BRAND.primary};
           color: #fff; font-size: 15px; font-weight: 600; cursor: pointer; }
  button:hover { background: ${BRAND.hover}; }
  .alert { border-radius: 10px; padding: 12px 14px; font-size: 13px; line-height: 1.5; margin-bottom: 8px; }
  .alert.error { background: #FEF2F2; color: #991B1B; border: 1px solid #FECACA; }
  .hint { color: ${BRAND.muted}; font-size: 12px; line-height: 1.5; margin-top: 16px; }
  .gone { text-align: center; }
  .gone .mark { margin: 0 auto 18px; }
  a { color: ${BRAND.primary}; }
</style>
</head>
<body><div class="card">${body}</div></body></html>`;
  return new NextResponse(html, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}

function formPage(error?: string, status = 200): NextResponse {
  const errorHtml = error ? `<div class="alert error" role="alert">${error}</div>` : "";
  return page(
    "Set up the first admin",
    `<div class="mark" aria-hidden="true">S</div>
     <h1>Set up the first admin</h1>
     <p class="lead">Create the owner account for the SHRADDHANAND. admin panel. This one-time setup requires the single-use token from the deployment environment (<code>ADMIN_SETUP_TOKEN</code>). The route is permanently disabled after the first admin is created.</p>
     ${errorHtml}
     <form method="post" action="/admin/setup" novalidate>
       <label for="setup_token">Setup token</label>
       <input id="setup_token" name="setup_token" type="password" autocomplete="off" required />
       <label for="name">Your name</label>
       <input id="name" name="name" type="text" autocomplete="name" required maxlength="80" />
       <label for="email">Admin email</label>
       <input id="email" name="email" type="email" autocomplete="email" required maxlength="254" />
       <label for="password">Password (minimum 12 characters)</label>
       <input id="password" name="password" type="password" autocomplete="new-password" required minlength="12" />
       <button type="submit">Create admin account</button>
       <p class="hint">Passwords are hashed with scrypt. Sessions are HttpOnly, Secure, host-only cookies with server-side revocation.</p>
     </form>`,
    status,
  );
}

function gonePage(): NextResponse {
  return page(
    "Setup unavailable",
    `<div class="gone">
       <div class="mark" aria-hidden="true">S</div>
       <h1>Setup is no longer available</h1>
       <p class="lead">The first admin account has already been created, so this one-time setup route is permanently disabled (HTTP 410). Use the sign-in page to access the admin panel.</p>
       <p class="hint"><a href="/admin/login">Go to sign-in →</a></p>
     </div>`,
    410
  );
}

export async function GET() {
  if (await adminExists()) return gonePage();
  // Unauthenticated discovery of the form grants nothing without the token.
  return formPage();
}

export async function POST(request: Request) {
  if (await adminExists()) return gonePage();

  if (!assertTrustedOrigin(request).ok) {
    return formPage("Request origin rejected. Please open setup from the site itself.", 403);
  }

  const ctx = attributeRequest(request);
  const clientKey = ctx.clientIp ?? "unattributed";
  if (!rateLimit(`setup:${clientKey}`, 5, 10 * 60 * 1000).ok) {
    return formPage("Too many attempts. Please wait 10 minutes and try again.", 429);
  }

  let form: URLSearchParams;
  try {
    form = new URLSearchParams(await request.text());
  } catch {
    return formPage("Invalid submission.", 400);
  }
  const setupToken = (form.get("setup_token") || "").trim();
  const name = (form.get("name") || "").trim();
  const emailRaw = (form.get("email") || "").trim();
  const password = form.get("password") || "";

  // Uniform validation errors — never reveal whether the token or a field was the problem.
  const email = emailRaw.toLowerCase();
  if (!setupToken || !name || name.length > 80 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || password.length < 12 || password.length > 200) {
    return formPage("Please complete every field. The password must be at least 12 characters.", 422);
  }

  const result = await createFirstAdmin({ setupToken, name, email, password });
  if (!result.ok) {
    if (result.reason === "exists") return gonePage();
    if (result.reason === "weak_password") return formPage("The password must be at least 12 characters.", 422);
    return formPage("Setup failed — check the token and fields, then try again.", 403);
  }

  // Start the owner session immediately.
  await createSession(result.admin.id, { ipAddress: ctx.clientIp, userAgent: ctx.userAgent });
  await db.auditLog.create({
    data: {
      actorAdminId: result.admin.id,
      actorLabel: result.admin.email,
      action: "auth.login",
      entityType: "AdminUser",
      entityId: result.admin.id,
      metadataJson: JSON.stringify({ via: "setup" }),
    },
  });

  const cookieAttrs = sessionCookieAttributes();
  const response = NextResponse.redirect(absoluteUrl("/admin"), 303);
  const store = await cookies();
  const value = store.get("shr_session")?.value;
  if (value) {
    // createSession already staged the cookie via next/headers; mirror it
    // explicitly onto this redirect response for HTTP-exact semantics.
    response.cookies.set("shr_session", value, cookieAttrs);
  }
  return response;
}
