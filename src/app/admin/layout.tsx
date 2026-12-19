import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { template: "%s — SHRADDHANAND. Admin", default: "Admin" },
  robots: { index: false, follow: false },
};

/**
 * Shared admin wrapper — intentionally minimal: the guarded chrome lives in
 * the (protected) layout so /admin/login and /admin/setup render standalone.
 */
export default function AdminRootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
