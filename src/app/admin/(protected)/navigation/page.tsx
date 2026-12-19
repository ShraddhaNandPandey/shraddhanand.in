import { guardAdminPage } from "@/lib/admin/page-guard";
import type { Metadata } from "next";
import { db } from "@/lib/adapters/db";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { NavigationEditor, type NavItemRow } from "@/components/admin/NavigationEditor";

export const metadata: Metadata = { title: "Navigation" };
export const dynamic = "force-dynamic";

const LOCATION_LABELS: Record<string, string> = {
  header: "Main navigation",
  "footer-explore": "Footer — Explore",
  "footer-services": "Footer — Services",
  "footer-legal": "Footer — Legal",
};

/** Navigation module (v2 §9.2 #16). */
export default async function AdminNavigationPage() {
  const pageGuard = await guardAdminPage();
  if ("screen" in pageGuard) return pageGuard.screen;
  const items = await db.navigationItem.findMany({ orderBy: [{ location: "asc" }, { sortOrder: "asc" }] });
  const rows: NavItemRow[] = items.map((item) => ({
    id: item.id,
    label: item.label,
    href: item.href,
    location: item.location,
    locationLabel: LOCATION_LABELS[item.location] ?? item.location,
    isVisible: item.isVisible,
    isExternal: item.isExternal,
  }));

  return (
    <>
      <AdminPageHeader
        title="Navigation"
        description="Order and visibility of the public main navigation and footer links. Hidden links disappear from the public site immediately; order changes revalidate instantly."
      />
      <NavigationEditor items={rows} />
    </>
  );
}
