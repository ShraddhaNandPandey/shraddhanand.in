import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BrandMark } from "@/components/brand/BrandMark";
import { LoginForm } from "@/components/admin/LoginForm";
import { getSession } from "@/lib/adapters/auth";
import { safeRedirectTarget } from "@/lib/adapters/request-context";

export const metadata: Metadata = {
  title: "Sign in — SHRADDHANAND. Admin",
  robots: { index: false, follow: false },
};

/**
 * Admin sign-in (AD-05). Authenticated visitors are sent to the dashboard;
 * the `next` parameter is validated through the AD-05 redirect guard.
 */
export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  const rawNext = Array.isArray(next) ? next[0] : next;
  const session = await getSession();
  if (session) {
    redirect(safeRedirectTarget(rawNext, "/admin"));
  }
  const nextPath = safeRedirectTarget(rawNext, "/admin");

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg-tint px-6 py-12">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-e3 sm:p-10">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <BrandMark variant="mark" size={48} />
          <div>
            <h1 className="font-heading text-xl font-semibold text-foreground">Sign in to SHRADDHANAND. Admin</h1>
            <p className="mt-1 text-sm text-ink-muted">Owner access to the content management system.</p>
          </div>
        </div>
        <LoginForm nextPath={nextPath} />
      </div>
    </div>
  );
}
