import { NextResponse } from "next/server";
import { assertTrustedOrigin } from "@/lib/adapters/request-context";
import { signOutSubscriberSession } from "@/lib/learning-auth";

/**
 * POST /api/learning/auth/logout
 * Revokes the subscriber's current session row and clears `shr_sub_session`.
 */
export async function POST(request: Request) {
  const originCheck = assertTrustedOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json(
      { ok: false, error: originCheck.reason ?? "Untrusted origin." },
      { status: 403 }
    );
  }

  await signOutSubscriberSession();
  return NextResponse.json({ ok: true });
}
