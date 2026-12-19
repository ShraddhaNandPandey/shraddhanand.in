"use server";

import { createHash } from "node:crypto";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/adapters/db";
import {
  changePassword,
  clearSessionCookie,
  getSession,
  signIn,
  signOutCurrentSession,
  revokeSessionById,
  UnauthorizedError,
} from "@/lib/adapters/auth";
import { rateLimit } from "@/lib/adapters/ratelimit";
import { attributeRequest, requestContextForAudit, safeRedirectTarget } from "@/lib/adapters/request-context";

export type AuthFormState = { error?: string; ok?: boolean; message?: string };

async function requestFromHeaders(): Promise<Request> {
  const h = await headers();
  const forwarded = new Headers();
  for (const key of ["host", "x-forwarded-for", "x-forwarded-proto", "x-forwarded-host", "user-agent", "accept-language", "origin", "referer"]) {
    const value = h.get(key);
    if (value) forwarded.set(key, value);
  }
  return new Request("http://internal.local/", { headers: forwarded, method: "POST" });
}

const credentialsSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(200),
});

export async function signInAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const request = await requestFromHeaders();
  const ctx = attributeRequest(request);
  const clientKey =
    ctx.clientIp ??
    `ua:${createHash("sha256")
      .update(`${ctx.userAgent ?? ""}|${request.headers.get("accept-language") ?? ""}`)
      .digest("hex")
      .slice(0, 16)}`;
  if (!rateLimit(`login:${clientKey}`, 8, 10 * 60 * 1000).ok) {
    return { error: "Too many sign-in attempts. Please wait 10 minutes and try again." };
  }

  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: "Please enter a valid email address and password." };
  }

  const nextPath = safeRedirectTarget(String(formData.get("next") || ""), "/admin");
  const result = await signIn(parsed.data.email, parsed.data.password, {
    ipAddress: ctx.clientIp,
    userAgent: ctx.userAgent,
  });
  if (!result.ok) {
    return { error: "Invalid email or password." };
  }

  await db.auditLog.create({
    data: {
      actorAdminId: result.admin.id,
      actorLabel: result.admin.email,
      action: "auth.login",
      entityType: "AdminUser",
      entityId: result.admin.id,
      metadataJson: JSON.stringify({ session: "created" }),
      requestContextJson: requestContextForAudit(request),
    },
  });

  redirect(nextPath);
}

export async function signOutAction(): Promise<void> {
  try {
    const session = await getSession();
    if (!session) throw new UnauthorizedError();
    await signOutCurrentSession(session.sessionId);
    await db.auditLog.create({
      data: {
        actorAdminId: session.admin.id,
        actorLabel: session.admin.email,
        action: "auth.logout",
        entityType: "AdminSession",
        entityId: session.sessionId,
        metadataJson: JSON.stringify({ via: "user-initiated" }),
      },
    });
  } catch (err) {
    if (!(err instanceof UnauthorizedError)) throw err;
  }
  redirect("/admin/login");
}

export async function changePasswordAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  let admin;
  let sessionId: string;
  try {
    const session = await getSession();
    if (!session) throw new UnauthorizedError();
    admin = session.admin;
    sessionId = session.sessionId;
  } catch {
    return { error: "Your session has expired. Please sign in again." };
  }

  const currentPassword = String(formData.get("current_password") || "");
  const newPassword = String(formData.get("new_password") || "");
  const confirmPassword = String(formData.get("confirm_password") || "");
  if (newPassword.length < 12 || newPassword.length > 200) {
    return { error: "The new password must be between 12 and 200 characters." };
  }
  if (newPassword !== confirmPassword) {
    return { error: "The new passwords do not match." };
  }
  const result = await changePassword(admin.id, currentPassword, newPassword, sessionId);
  if (!result.ok) {
    return result.reason === "invalid_current"
      ? { error: "The current password is incorrect." }
      : { error: "The new password must be between 12 and 200 characters." };
  }
  return { ok: true, message: "Password changed. All other sessions were revoked." };
}

export type RevokeSessionResult = { ok: boolean; error?: string };

export async function revokeSessionAction(formData: FormData): Promise<RevokeSessionResult> {
  let session;
  try {
    session = await getSession();
    if (!session) throw new UnauthorizedError();
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return { ok: false, error: "Your session has expired. Please sign in again." };
    }
    throw err;
  }
  const targetId = String(formData.get("sessionId") || "");
  if (!targetId) return { ok: false, error: "Missing session ID." };
  const ok = await revokeSessionById(targetId, session.admin.id, "admin_revoked");
  if (!ok) return { ok: false, error: "Session not found." };
  if (targetId === session.sessionId) {
    await clearSessionCookie();
  }
  await db.auditLog.create({
    data: {
      actorAdminId: session.admin.id,
      actorLabel: session.admin.email,
      action: "auth.session_revoked",
      entityType: "AdminSession",
      entityId: targetId,
      metadataJson: JSON.stringify({ by: session.admin.email }),
    },
  });
  return { ok: true };
}
