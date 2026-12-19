import Link from "next/link";
import { BrandMark } from "@/components/brand/BrandMark";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminTopbarActions } from "@/components/admin/AdminTopbarActions";
import { db } from "@/lib/adapters/db";
import { getSession } from "@/lib/adapters/auth";

export const dynamic = "force-dynamic";

/**
 * Guarded admin layout (AD-05): every /admin/* page under this group resolves
 * the session server-side before rendering anything. Authorization inside
 * server actions and route handlers is enforced independently by
 * requireAdmin() — hiding UI here is a UX redirect, never the security
 * mechanism.
 */
export default async function ProtectedAdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await getSession();
  // No redirect here: this dev server streams the shell before layout
  // redirects resolve (200 + payload — the same notFound() behavior Phase 2
  // documented). Rendering an inline "session expired" screen instead
  // guarantees guarded data is NEVER included in any unauthenticated
  // response. The middleware already 307s cookieless/bad-signature requests
  // before any render; this branch catches revoked/expired sessions.
  if (!session) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-bg-tint px-6 text-center">
        <BrandMark size={48} />
        <div>
          <h1 className="font-heading text-h3 text-foreground">Your session has ended</h1>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-ink-muted">
            Sign in again to continue managing the site. Sessions expire after 7 days or on password change.
          </p>
        </div>
        <Button asChild className="h-11 px-5">
          <Link href="/admin/login">Sign in</Link>
        </Button>
      </div>
    );
  }

  const profile = await db.profile.findUnique({ where: { id: "profile" } });
  const employmentEnabled =
    profile?.employmentStatus === "actively_seeking" || profile?.employmentStatus === "open_to_opportunities";
  const freelanceEnabled =
    profile?.freelanceStatus === "available" || profile?.freelanceStatus === "limited";

  return (
    <AdminShell
      adminEmail={session.admin.email}
      adminName={session.admin.name}
      topbarActions={<AdminTopbarActions employmentEnabled={employmentEnabled} freelanceEnabled={freelanceEnabled} />}
    >
      {children}
      <Toaster position="bottom-right" richColors closeButton />
    </AdminShell>
  );
}
