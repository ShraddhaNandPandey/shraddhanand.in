/**
 * Single source of truth for public site identity and copy.
 *
 * Every string here is either verbatim from the Master Prompt v2.0 Fact Freeze
 * (§3.1, §3.2, §3.4, §7.1A) or an owner-supplied value reconciled verbatim in
 * PROJECT-PLACEHOLDERS.md §A2 (email PH-10, LinkedIn PH-09).
 * Nothing may be invented or embellished. After Phase 4 these values become
 * admin-editable through the Profile / Homepage / Availability modules.
 */

export const SITE = {
  brandName: "SHRADDHANAND.",
  legalName: "Shraddha Nand Pandey",
  identityLine: "AI Engineer | Researcher | Software Developer",
  tagline: "Building Intelligent Systems for Real-World Impact.",
  intro:
    "I'm Shraddha Nand Pandey, an AI Engineer focused on LLMs, RAG, Document Intelligence and practical software solutions for enterprise and real-world problems.",
  bioTwoLine:
    "AI Engineer building practical intelligent systems with LLMs, RAG and Document Intelligence. I explore, I engineer, I build.",
  email: "shraddhanand1155@gmail.com",
  linkedin: "https://www.linkedin.com/in/shraddha-nand-pandey",
  copyright: `© ${new Date().getFullYear()} Shraddha Nand Pandey`,
} as const;

/**
 * Availability — initial state from Fact Freeze §3.4. Two independent,
 * admin-controlled settings from Phase 4 (Availability module, PH-21).
 */
export const AVAILABILITY = [
  {
    id: "employment",
    label: "Actively Seeking Job Opportunities",
    tone: "success" as const,
  },
  {
    id: "freelance",
    label: "Available for Freelance Projects",
    tone: "brand" as const,
  },
] as const;

/** Global navigation — order per v2 §6.4; admin-managed from Phase 4. */
export const NAV_ITEMS = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about" },
  { label: "Projects", href: "/projects" },
  { label: "Research", href: "/research" },
  { label: "Experience", href: "/experience" },
  { label: "Learning", href: "/learning" },
  { label: "Contact", href: "/contact" },
] as const;

/** Footer link columns per v2 §7.1K. */
export const FOOTER_COLUMNS = [
  {
    heading: "Explore",
    links: [
      { label: "About", href: "/about" },
      { label: "Projects", href: "/projects" },
      { label: "Research", href: "/research" },
      { label: "Experience", href: "/experience" },
      { label: "Daily Learning", href: "/learning" },
      { label: "Flight Simulator", href: "/flight" },
    ],
  },
  {
    heading: "Services",
    links: [
      { label: "Services", href: "/services" },
      { label: "Resume", href: "/resume" },
      { label: "Contact", href: "/contact" },
    ],
  },
  {
    heading: "Legal",
    links: [
      { label: "Privacy Policy", href: "/privacy-policy" },
      { label: "Terms and Conditions", href: "/terms" },
    ],
  },
] as const;

/** Trust strip facts — Fact Freeze only (role title + institution + degree). */
export const TRUST_STRIP = [
  { icon: "building" as const, text: "Computer Engineer Apprentice — Mazagon Dock Shipbuilders Ltd." },
  { icon: "graduation" as const, text: "B.Tech in Information Technology — MAKAUT" },
] as const;

/** Floating hero technology chips per v2 §7.1A (LLM, RAG, Python, Next.js). */
export const HERO_TECH_CHIPS = ["LLM", "RAG", "Python", "Next.js"] as const;

/** Admin sidebar groups per v2 §9.1 — all 22 modules (Dashboard..Security). */
export const ADMIN_NAV = [
  {
    heading: "Content",
    items: [
      { label: "Dashboard", href: "/admin" },
      { label: "Profile", href: "/admin/profile" },
      { label: "Homepage", href: "/admin/homepage" },
      { label: "Projects", href: "/admin/projects" },
      { label: "Experience", href: "/admin/experience" },
      { label: "Education", href: "/admin/education" },
      { label: "Skills", href: "/admin/skills" },
      { label: "Research", href: "/admin/research" },
      { label: "Daily Learning", href: "/admin/learning" },
      { label: "Services", href: "/admin/services" },
      { label: "Testimonials", href: "/admin/testimonials" },
      { label: "FAQ", href: "/admin/faq" },
      { label: "Resume", href: "/admin/resume" },
    ],
  },
  {
    heading: "Communication",
    items: [
      { label: "Inquiries", href: "/admin/inquiries" },
      { label: "Media", href: "/admin/media" },
    ],
  },
  {
    heading: "Configuration",
    items: [
      { label: "Navigation", href: "/admin/navigation" },
      { label: "SEO", href: "/admin/seo" },
      { label: "Availability", href: "/admin/availability" },
      { label: "Analytics", href: "/admin/analytics" },
      { label: "Settings", href: "/admin/settings" },
      { label: "Security", href: "/admin/security" },
    ],
  },
] as const;
