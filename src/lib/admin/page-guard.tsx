import { BrandMark } from "@/components/brand/BrandMark";
import { Button } from "@/components/ui/button";
import { getSession, type SessionInfo } from "@/lib/adapters/auth";
import Link from "next/link";

/**
 * Page-level admin guard (AD-05, defense in depth).
 *
 * The App Router renders pages CONCURRENTLY with layouts, so a layout-level
 * check alone cannot keep guarded content out of a response whose session
 * was revoked mid-window: the page's RSC payload may still be produced.
 * Every admin page therefore calls guardAdminPage() first and renders the
 * branded "session ended" screen instead of ANY content when there is no
 * valid session. Server actions and route handlers keep their independent
 * requireAdmin() gates — never relying on hidden UI.
 */

function SessionEndedScreen() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-bg-tint px-6 text-center">
      <BrandMark size={48} />
      <div>
        <h1 className="font-heading text-h3 text-foreground">Your session has ended</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-ink-muted">
          Sign in again to continue managing the site. Sessions expire after 7 days, on password change, or when revoked in the Security module.
        </p>
      </div>
      <Button asChild className="h-11 px-5">
        <Link href="/admin/login">Sign in</Link>
      </Button>
    </div>
  );
}

export type PageGuard = { session: SessionInfo } | { screen: React.JSX.Element };

export async function guardAdminPage(): Promise<PageGuard> {
  const session = await getSession();
  if (!session) return { screen: SessionEndedScreen() };
  return { session };
}
