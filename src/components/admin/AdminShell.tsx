"use client";

import {
  BarChart3,
  BookOpen,
  BotMessageSquare,
  ChevronLeft,
  Database,
  Eye,
  FileQuestion,
  FileText,
  FolderKanban,
  Globe,
  GraduationCap,
  Home,
  Image as ImageIcon,
  LayoutDashboard,
  Link2,
  type LucideIcon,
  Mail,
  Menu,
  MessagesSquare,
  Quote,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  UserRound,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useState } from "react";
import { BrandMark } from "@/components/brand/BrandMark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ADMIN_NAV } from "@/lib/site";
import { cn } from "@/lib/utils";

/**
 * AdminShell — branded admin chrome (v2 §9.1): collapsible sidebar with the
 * 22 modules grouped Content / Communication / Configuration, topbar with
 * module search, availability quick-toggles and "view site" link, identity
 * with logout. The guard lives in the (protected) layout; this shell is UX
 * only and never performs authorization.
 */

const MODULE_ICONS: Record<string, LucideIcon> = {
  Dashboard: LayoutDashboard,
  Profile: UserRound,
  Homepage: Home,
  Projects: FolderKanban,
  Experience: MessagesSquare,
  Education: GraduationCap,
  Skills: Sparkles,
  Research: FileText,
  "Daily Learning": BookOpen,
  Blog: FileQuestion,
  Services: Database,
  Testimonials: Quote,
  FAQ: FileQuestion,
  Resume: FileText,
  Inquiries: Mail,
  Media: ImageIcon,
  "AI Assistant": BotMessageSquare,
  Navigation: Link2,
  SEO: Globe,
  Availability: Users,
  Analytics: BarChart3,
  Settings: Settings,
  Security: ShieldCheck,
};

function isActive(href: string, pathname: string): boolean {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function ModuleLink({
  label,
  href,
  collapsed,
  active,
  onNavigate,
}: {
  label: string;
  href: string;
  collapsed: boolean;
  active: boolean;
  onNavigate?: () => void;
}) {
  const Icon = MODULE_ICONS[label] ?? Database;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          href={href}
          onClick={onNavigate}
          aria-current={active ? "page" : undefined}
          className={cn(
            "flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium text-sidebar-foreground/80 outline-none transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-[3px] focus-visible:ring-sidebar-ring/50",
            collapsed && "justify-center px-2",
            active && "bg-sidebar-accent text-sidebar-accent-foreground"
          )}
        >
          <Icon className="size-4.5 shrink-0 text-brand-600" aria-hidden="true" />
          {!collapsed ? <span className="flex-1 truncate">{label}</span> : null}
        </Link>
      </TooltipTrigger>
      {collapsed ? <TooltipContent side="right">{label}</TooltipContent> : null}
    </Tooltip>
  );
}

function SidebarBody({
  collapsed,
  pathname,
  onNavigate,
  filter,
}: {
  collapsed: boolean;
  pathname: string;
  onNavigate?: () => void;
  filter?: string;
}) {
  const normalizedFilter = filter?.trim().toLowerCase();
  return (
    <TooltipProvider delayDuration={0}>
      <nav aria-label="Admin modules" className="flex flex-col gap-1 overflow-y-auto px-3 pb-6 branded-scrollbar">
        {ADMIN_NAV.map((group) => {
          const items = normalizedFilter
            ? group.items.filter((item) => item.label.toLowerCase().includes(normalizedFilter))
            : group.items;
          if (items.length === 0) return null;
          return (
            <div key={group.heading} className="mt-3 first:mt-1">
              {!collapsed ? (
                <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-faint">
                  {group.heading}
                </p>
              ) : (
                <div className="mx-2 mb-2 border-t border-sidebar-border" />
              )}
              {items.map((item) => (
                <ModuleLink
                  key={item.label}
                  label={item.label}
                  href={item.href}
                  collapsed={collapsed}
                  active={isActive(item.href, pathname)}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          );
        })}
      </nav>
    </TooltipProvider>
  );
}

export function AdminShell({
  children,
  adminEmail,
  adminName,
  topbarActions,
}: {
  children: React.ReactNode;
  adminEmail: string;
  adminName: string;
  topbarActions?: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moduleFilter, setModuleFilter] = useState("");
  const pathname = usePathname();

  const searchHint = useMemo(
    () => (moduleFilter ? "Modules matching your filter" : "Type to filter modules"),
    [moduleFilter]
  );

  return (
    <div className="flex min-h-screen bg-bg-subtle">
      {/* Desktop sidebar */}
      <aside
        aria-label="Admin sidebar"
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-250 lg:flex",
          collapsed ? "w-[72px]" : "w-[280px]"
        )}
      >
        <div className={cn("flex items-center gap-2 border-b border-sidebar-border px-4 py-4", collapsed && "justify-center px-2")}>
          <Link href="/" aria-label="View public site" className="rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-sidebar-ring/50">
            <BrandMark variant="mark" size={32} />
          </Link>
          {!collapsed ? (
            <span className="font-heading text-sm font-semibold text-sidebar-foreground">
              SHRADDHANAND. Admin
            </span>
          ) : null}
        </div>
        <SidebarBody collapsed={collapsed} pathname={pathname} filter={moduleFilter} />
        <div className="border-t border-sidebar-border p-3">
          <Button
            variant="ghost"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="h-11 w-full justify-start gap-3 text-sidebar-foreground/80"
          >
            <ChevronLeft
              className={cn("size-4.5 transition-transform duration-250", collapsed && "rotate-180")}
              aria-hidden="true"
            />
            {!collapsed ? "Collapse" : null}
          </Button>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-40 border-b border-border bg-card/90 backdrop-blur-md">
          <div className="flex h-16 items-center gap-2 px-4 sm:gap-3 lg:px-6">
            {/* Mobile menu */}
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Open admin menu" className="size-11 lg:hidden">
                  <Menu className="size-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 gap-0 bg-sidebar p-0">
                <SheetHeader className="border-b border-sidebar-border px-4 py-4">
                  <SheetTitle asChild>
                    <div className="flex items-center gap-2">
                      <BrandMark variant="mark" size={28} />
                      <span className="font-heading text-sm font-semibold">Admin</span>
                    </div>
                  </SheetTitle>
                  <SheetDescription className="sr-only">Admin module navigation</SheetDescription>
                </SheetHeader>
                <SidebarBody collapsed={false} pathname={pathname} onNavigate={() => setMobileOpen(false)} filter={moduleFilter} />
              </SheetContent>
            </Sheet>

            <div className="relative hidden min-w-0 max-w-md flex-1 sm:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
              <Input
                type="search"
                value={moduleFilter}
                onChange={(event) => setModuleFilter(event.target.value)}
                placeholder={searchHint}
                aria-label="Filter admin modules"
                className="h-11 pl-9"
              />
            </div>

            <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-4">
              {topbarActions}
              <Button variant="outline" asChild className="h-11 px-2.5 sm:px-4">
                <Link href="/" aria-label="View public site">
                  <Eye className="size-4" aria-hidden="true" />
                  <span className="hidden min-[380px]:inline">View site</span>
                </Link>
              </Button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8">
          <div className="mx-auto w-full max-w-[1200px]">{children}</div>
        </main>

        <footer className="border-t border-border bg-card px-4 py-3 lg:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-ink-muted">
              Signed in as <span className="font-medium text-ink">{adminName}</span> ({adminEmail})
            </p>
            <p className="text-xs text-ink-faint">SHRADDHANAND. Admin — all mutations are audit-logged.</p>
          </div>
        </footer>
      </div>
    </div>
  );
}
