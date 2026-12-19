import { CommandPalette } from "@/components/layout/CommandPalette";
import { Footer } from "@/components/layout/Footer";
import { FooterBar } from "@/components/layout/FooterBar";
import { FooterGate, FooterBarGate } from "@/components/layout/FooterGate";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { PageTransitionShell } from "@/components/layout/PageTransitionShell";
import { PageViewTracker } from "@/components/layout/PageViewTracker";
import { PublicNav } from "@/components/layout/PublicNav";
import { SiteDronePilot } from "@/components/public/SiteDronePilot";
import { BrandMark } from "@/components/brand/BrandMark";
import {
  getNavigation,
  getPublishedProjects,
  getPublishedResearch,
  getRuntimeSettings,
  getSiteIdentity,
  type NavItem,
} from "@/lib/content-db";
import { ANONYMOUS_LEARNING_VIEWER } from "@/lib/learning-access";
import { getPublishedLearningFeed } from "@/lib/learning-db";

/**
 * Public layout shell (v2 §6.1): sticky nav, responsive container,
 * footer (sticky-bottom compliant via flex + mt-auto), command palette.
 * Skip-to-content for keyboard users (§4.10).
 */
export default async function PublicLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [rawNavItems, identity, settings, projects, research, learningFeed] = await Promise.all([
    getNavigation("header"),
    getSiteIdentity(),
    getRuntimeSettings(),
    getPublishedProjects(),
    getPublishedResearch(),
    getPublishedLearningFeed(ANONYMOUS_LEARNING_VIEWER),
  ]);

  const cleanedNav = rawNavItems.filter(
    (item: NavItem) => item.href !== "/blog" && item.href !== "/ai-assistant"
  );
  const hasLearningNav = cleanedNav.some((item: NavItem) => item.href === "/learning");
  const navItems: NavItem[] = hasLearningNav
    ? cleanedNav
    : [
      ...cleanedNav.slice(0, -1),
      { label: "Learning", href: "/learning", isExternal: false },
      ...cleanedNav.slice(-1),
    ];

  const paletteEntries = [
    ...navItems.map((item: NavItem) => ({ label: item.label, href: item.href, type: "Page" as const })),
    { label: "Services", href: "/services", type: "Page" as const },
    { label: "Resume", href: "/resume", type: "Page" as const },
    { label: "Orbital Flight Sim", href: "/flight", type: "Page" as const },
    { label: "Privacy Policy", href: "/privacy-policy", type: "Page" as const },
    { label: "Terms and Conditions", href: "/terms", type: "Page" as const },
    ...projects.map((project) => ({ label: project.title, href: `/projects/${project.slug}`, type: "Project" as const })),
    ...research.map((entry) => ({ label: entry.title, href: `/research/${entry.slug}`, type: "Research" as const })),
    ...learningFeed.entries.map((note) => ({ label: note.title, href: `/learning/${note.slug}`, type: "Page" as const })),
  ];

  if (settings.maintenanceMode) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-bg-tint px-6 text-center">
        <BrandMark variant="mark" size={48} />
        <div>
          <h1 className="font-heading text-h3 text-foreground">Back shortly</h1>
          <p className="mx-auto mt-3 max-w-md text-body text-ink-muted">
            The site is in maintenance mode. It will be back online very soon — in the meantime you can reach me by email.
          </p>
        </div>
        <a href={`mailto:${settings.contactEmail}`} className="inline-flex min-h-11 max-w-full items-center break-all text-sm font-medium text-brand-600 underline-offset-2 hover:underline dark:text-brand-300">
          {settings.contactEmail}
        </a>
        <PageViewTracker />
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <PublicNav
        items={navItems}
        learningViewer={learningFeed.viewer}
        learningItems={learningFeed.entries.map((note) => ({
          slug: note.slug,
          title: note.title,
          topic: note.topic,
          dayNumber: note.dayNumber,
          accessTier: note.accessTier,
          tags: note.tags,
          isBookmarked: note.isBookmarked,
        }))}
      />
      <main id="main-content" className="w-full min-w-0 flex-1">
        <PageTransitionShell>{children}</PageTransitionShell>
      </main>
      <FooterGate>
        <Footer />
      </FooterGate>
      <FooterBarGate>
        <FooterBar />
      </FooterBarGate>
      <CommandPalette entries={paletteEntries} email={identity.email} />
      <MobileBottomNav />
      <SiteDronePilot />
      <PageViewTracker />
    </div>
  );
}
