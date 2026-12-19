import { db } from "@/lib/adapters/db";
import { fromJson, toStringArray } from "@/lib/serialize";
import { AVAILABILITY, SITE } from "@/lib/site";
import { PROJECTS } from "@/lib/content/projects";
import { RESEARCH } from "@/lib/content/research";
import { ROLES, EDUCATION, ACTIVITIES } from "@/lib/content/experience";
import { SKILL_GROUPS, EXPERTISE_AREAS, SERVICES as STATIC_SERVICES } from "@/lib/content/skills";
import { SUGGESTED_QUESTIONS } from "@/lib/content/ai";
import { NAV_ITEMS, FOOTER_COLUMNS } from "@/lib/site";
import type { BlogPost, Project, ResearchEntry, Role, Education, Service, CaseStudySection, CaseStudy } from "@/lib/content/types";

/**
 * DB-backed content layer (Phase 4 §11 integration).
 *
 * Public pages read CMS-managed data through these loaders. Every loader
 * falls back to the Phase 2 static Fact Freeze modules when the database is
 * unavailable or a query fails — the website never breaks because of a data
 * problem, and no content is ever invented: the fallback IS the Fact Freeze.
 *
 * Visibility rules enforced here (§11): published-only content, drafts
 * private, soft-deleted rows excluded, homepage sections honor
 * enable/disable + order, navigation honors visibility + order, testimonials
 * require consent.
 */

/* ------------------------------- identity ------------------------------- */

type StaticSite = typeof SITE;

export type SiteIdentity = {
  brandName: string;
  legalName: string;
  identityLine: string;
  tagline: string;
  intro: string;
  bioTwoLine: string;
  email: string;
  linkedin: string;
  copyright: string;
  employmentLabel: string;
  freelanceLabel: string;
  photoStatus: string;
};

const STATIC_IDENTITY: SiteIdentity = {
  ...((SITE as unknown) as Omit<StaticSite, never>),
  employmentLabel: AVAILABILITY[0].label,
  freelanceLabel: AVAILABILITY[1].label,
  photoStatus: "pending",
} as SiteIdentity;

export async function getSiteIdentity(): Promise<SiteIdentity> {
  try {
    const profile = await db.profile.findUnique({ where: { id: "profile" } });
    if (!profile) return STATIC_IDENTITY;
    return {
      brandName: profile.brandName,
      legalName: profile.professionalName,
      identityLine: profile.identityLine,
      tagline: profile.tagline,
      intro: profile.intro,
      bioTwoLine: profile.bioTwoLine,
      email: profile.email,
      linkedin: profile.linkedinUrl ?? "",
      copyright: `© ${new Date().getFullYear()} ${profile.professionalName}`,
      employmentLabel: profile.employmentLabel,
      freelanceLabel: profile.freelanceLabel,
      photoStatus: profile.photoStatus,
    };
  } catch {
    return STATIC_IDENTITY;
  }
}

export async function getAvailability(): Promise<{ id: string; label: string; tone: "success" | "brand" | "muted" }[]> {
  const identity = await getSiteIdentity();
  const employmentTone =
    identity.employmentLabel.toLowerCase().includes("seeking") || identity.employmentLabel.toLowerCase().includes("open")
      ? "success" : "muted";
  const freelanceTone =
    identity.freelanceLabel.toLowerCase().includes("available") && !identity.freelanceLabel.toLowerCase().includes("unavailable")
      ? "brand" : "muted";
  return [
    { id: "employment", label: identity.employmentLabel, tone: employmentTone },
    { id: "freelance", label: identity.freelanceLabel, tone: freelanceTone },
  ];
}

/* ------------------------------ navigation ------------------------------ */

export type NavItem = { label: string; href: string; isExternal: boolean };

export async function getNavigation(location: "header" | "footer-explore" | "footer-services" | "footer-legal"): Promise<NavItem[]> {
  try {
    const rows = await db.navigationItem.findMany({ where: { location, isVisible: true }, orderBy: { sortOrder: "asc" } });
    if (rows.length === 0 && location === "header") {
      return NAV_ITEMS.map((item) => ({ label: item.label, href: item.href, isExternal: false }));
    }
    return rows.map((row) => ({ label: row.label, href: row.href, isExternal: row.isExternal }));
  } catch {
    if (location === "header") return NAV_ITEMS.map((item) => ({ label: item.label, href: item.href, isExternal: false }));
    const column = FOOTER_COLUMNS.find((c) =>
      (c.heading === "Explore" && location === "footer-explore") ||
      (c.heading === "Services" && location === "footer-services") ||
      (c.heading === "Legal" && location === "footer-legal")
    );
    return column ? column.links.map((link) => ({ label: link.label, href: link.href, isExternal: false })) : [];
  }
}

export async function getFooterColumns(): Promise<{ heading: string; links: NavItem[] }[]> {
  const [explore, services, legal] = await Promise.all([
    getNavigation("footer-explore"),
    getNavigation("footer-services"),
    getNavigation("footer-legal"),
  ]);
  return [
    { heading: "Explore", links: explore },
    { heading: "Services", links: services },
    { heading: "Legal", links: legal },
  ];
}

/* --------------------------- homepage sections --------------------------- */

export type HomeSectionState = {
  key: string;
  title: string;
  description: string;
  isEnabled: boolean;
  order: number;
  config: Record<string, unknown>;
};

export async function getHomeSections(): Promise<HomeSectionState[]> {
  try {
    const rows = await db.homeSection.findMany({ orderBy: { sortOrder: "asc" } });
    if (rows.length === 0) throw new Error("empty");
    return rows.map((row, index) => ({
      key: row.key,
      title: row.title,
      description: row.description ?? "",
      isEnabled: row.isEnabled,
      order: index,
      config: fromJson<Record<string, unknown>>(row.configJson, {}),
    }));
  } catch {
    return [];
  }
}

/* ------------------------------- projects ------------------------------- */

function mapProject(row: Record<string, unknown>): Project {
  const caseStudyRaw = fromJson<Partial<CaseStudy>>(String(row.caseStudyJson ?? "{}"), {});
  const pending = fromJson<string[]>(String(row.pendingSectionsJson ?? "[]"), []);
  const pendingSection = (section: Partial<CaseStudySection> | undefined, key: string): CaseStudySection =>
    pending.includes(key)
      ? { heading: section?.heading ?? key, paragraphs: [], pending: true }
      : { heading: section?.heading ?? key, paragraphs: section?.paragraphs ?? [], bullets: section?.bullets };
  return {
    slug: String(row.slug),
    title: String(row.title),
    category: String(row.category) as Project["category"],
    status: (row.status as Project["status"]) ?? undefined,
    summary: String(row.summary),
    technologies: fromJson<string[]>(String(row.technologiesJson ?? "[]"), []),
    confidential: Boolean(row.confidential),
    featured: Boolean(row.featured),
    cover: String(row.coverKind ?? "documents") as Project["cover"],
    caseStudy: {
      overview: caseStudyRaw.overview ?? [],
      problem: pendingSection(caseStudyRaw.problem, "problem"),
      objectives: pendingSection(caseStudyRaw.objectives, "objectives"),
      approach: pendingSection(caseStudyRaw.approach, "approach"),
      technology: caseStudyRaw.technology ?? [],
      workflow: caseStudyRaw.workflow,
      challenges: pendingSection(caseStudyRaw.challenges, "challenges"),
      results: pendingSection(caseStudyRaw.results, "results"),
      links: caseStudyRaw.links,
    },
  };
}

export async function getPublishedProjects(): Promise<Project[]> {
  try {
    const rows = await db.project.findMany({
      where: { deletedAt: null, publicationStatus: "published" },
      orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
    });
    if (rows.length === 0) {
      const total = await db.project.count();
      if (total === 0) return PROJECTS;
      return [];
    }
    return rows.map((row) => mapProject(row as unknown as Record<string, unknown>));
  } catch {
    return PROJECTS;
  }
}

export async function getProjectBySlug(slug: string): Promise<Project | undefined> {
  try {
    const row = await db.project.findFirst({ where: { slug, deletedAt: null, publicationStatus: "published" } });
    if (!row) {
      const count = await db.project.count();
      if (count === 0) return PROJECTS.find((project) => project.slug === slug);
      return undefined;
    }
    return mapProject(row as unknown as Record<string, unknown>);
  } catch {
    return PROJECTS.find((project) => project.slug === slug);
  }
}

/* ------------------------------- research ------------------------------- */

function mapResearch(row: Record<string, unknown>): ResearchEntry {
  return {
    slug: String(row.slug),
    title: String(row.title),
    areas: fromJson<string[]>(String(row.areasJson ?? "[]"), []),
    summary: String(row.summary),
    publicationLabel: row.isIndependent ? "Independent Research" : "Published Research",
    categories: fromJson<string[]>(String(row.categoriesJson ?? "[]"), []),
    cover: String(row.coverKind ?? "spectrum") as ResearchEntry["cover"],
    detail: {
      overview: fromJson<string[]>(String(row.overviewJson ?? "[]"), []),
      objectives: { text: String(row.objectivesText ?? ""), pending: Boolean(row.objectivesPending) },
      methodology: { text: String(row.methodologyText ?? ""), pending: Boolean(row.methodologyPending) },
      results: { text: String(row.resultsText ?? ""), pending: Boolean(row.resultsPending) },
      limitations: { text: String(row.limitationsText ?? ""), pending: Boolean(row.limitationsPending) },
    },
  };
}

export async function getPublishedResearch(): Promise<ResearchEntry[]> {
  try {
    const rows = await db.research.findMany({ where: { deletedAt: null, publicationStatus: "published" }, orderBy: { updatedAt: "desc" } });
    if (rows.length === 0) {
      const total = await db.research.count();
      if (total === 0) return RESEARCH;
      return [];
    }
    return rows.map((row) => mapResearch(row as unknown as Record<string, unknown>));
  } catch {
    return RESEARCH;
  }
}

export async function getResearchBySlug(slug: string): Promise<ResearchEntry | undefined> {
  try {
    const row = await db.research.findFirst({ where: { slug, deletedAt: null, publicationStatus: "published" } });
    if (!row) {
      const count = await db.research.count();
      if (count === 0) return RESEARCH.find((entry) => entry.slug === slug);
      return undefined;
    }
    return mapResearch(row as unknown as Record<string, unknown>);
  } catch {
    return RESEARCH.find((entry) => entry.slug === slug);
  }
}

/* --------------------------- experience/education --------------------------- */

function mapRole(row: Record<string, unknown>): Role {
  return {
    title: String(row.title),
    organization: String(row.organization),
    location: String(row.location ?? ""),
    period: String(row.period),
    responsibilities: fromJson<string[]>(String(row.responsibilitiesJson ?? "[]"), []),
    tags: fromJson<string[]>(String(row.tagsJson ?? "[]"), []),
    current: Boolean(row.isCurrent),
  };
}

export async function getRoles(): Promise<Role[]> {
  try {
    const rows = await db.experience.findMany({ where: { deletedAt: null, isVisible: true }, orderBy: { sortOrder: "asc" } });
    if (rows.length === 0) {
      const total = await db.experience.count();
      return total === 0 ? ROLES : [];
    }
    return rows.map((row) => mapRole(row as unknown as Record<string, unknown>));
  } catch {
    return ROLES;
  }
}

export async function getEducationEntries(): Promise<Education[]> {
  try {
    const rows = await db.education.findMany({ where: { deletedAt: null, isVisible: true }, orderBy: { sortOrder: "asc" } });
    if (rows.length === 0) {
      const total = await db.education.count();
      return total === 0 ? EDUCATION : [];
    }
    return rows.map((row) => ({
      degree: String(row.degree),
      institution: String(row.institution),
      board: (row.board as string | null) ?? undefined,
      period: String(row.period),
      score: String(row.score),
      scoreLabel: String(row.scoreLabel),
    }));
  } catch {
    return EDUCATION;
  }
}

export function getActivities() {
  // PH-04 — owner-supplied verbatim; dates/official names remain pending and
  // are therefore omitted (register rule 1). Managed outside the CMS until
  // the missing fields arrive.
  return ACTIVITIES;
}

/* --------------------------------- skills --------------------------------- */

export async function getSkillGroups(): Promise<{ name: string; skills: string[] }[]> {
  try {
    const categories = await db.skillCategory.findMany({
      where: { isVisible: true },
      orderBy: { sortOrder: "asc" },
      include: { skills: { where: { isVisible: true }, orderBy: { sortOrder: "asc" } } },
    });
    if (categories.length === 0) {
      const total = await db.skillCategory.count();
      return total === 0
        ? SKILL_GROUPS.map((group) => ({ name: group.name, skills: [...group.skills] }))
        : [];
    }
    return categories.map((category) => ({ name: category.name, skills: category.skills.map((skill) => skill.name) }));
  } catch {
    return SKILL_GROUPS.map((group) => ({ name: group.name, skills: [...group.skills] }));
  }
}

export function getExpertiseAreas() {
  return EXPERTISE_AREAS;
}

/* -------------------------- services/testimonials -------------------------- */

export async function getServices(): Promise<Service[]> {
  try {
    const rows = await db.service.findMany({ where: { deletedAt: null, isVisible: true, publicationStatus: "published" }, orderBy: { sortOrder: "asc" } });
    if (rows.length === 0) {
      const total = await db.service.count();
      return total === 0 ? STATIC_SERVICES : [];
    }
    return rows.map((row) => ({
      slug: String(row.slug),
      name: String(row.name),
      description: String(row.description),
      deliverables: fromJson<string[]>(String(row.deliverablesJson ?? "[]"), []),
      technologies: fromJson<string[]>(String(row.technologiesJson ?? "[]"), []),
    }));
  } catch {
    return STATIC_SERVICES;
  }
}

export type TestimonialView = {
  authorName: string;
  authorRole: string | null;
  authorOrg: string | null;
  quote: string;
};

/** Only genuine, CONSENTED testimonials are ever returned (v2 §9.2 #11). */
export async function getConsentedTestimonials(): Promise<TestimonialView[]> {
  try {
    const rows = await db.testimonial.findMany({
      where: { deletedAt: null, isVisible: true, publicationStatus: "published", consentGiven: true },
      orderBy: { sortOrder: "asc" },
    });
    return rows.map((row) => ({
      authorName: String(row.authorName),
      authorRole: (row.authorRole as string | null) ?? null,
      authorOrg: (row.authorOrg as string | null) ?? null,
      quote: String(row.quote),
    }));
  } catch {
    return [];
  }
}

export type FaqView = { question: string; answer: string; category: string | null };

export async function getPublishedFaqs(): Promise<FaqView[]> {
  try {
    const rows = await db.fAQ.findMany({
      where: { deletedAt: null, isVisible: true, publicationStatus: "published" },
      orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
    });
    return rows.map((row) => ({
      question: String(row.question),
      answer: String(row.answer),
      category: (row.category as string | null) ?? null,
    }));
  } catch {
    return [];
  }
}

/* ---------------------------------- blog ---------------------------------- */

function mapPost(row: Record<string, unknown>, categoryName: string | null, tags: string[]): BlogPost {
  return {
    slug: String(row.slug),
    title: String(row.title),
    category: categoryName ?? "Uncategorized",
    tags,
    excerpt: String(row.excerpt),
    publishedAt: row.publishedAt ? new Date(row.publishedAt as string).toISOString() : new Date().toISOString(),
    updatedAt: row.updatedAt ? new Date(row.updatedAt as string).toISOString() : undefined,
    blocks: fromJson<BlogPost["blocks"]>(String(row.blocksJson ?? "[]"), []),
  };
}

export async function getPublishedPosts(): Promise<BlogPost[]> {
  try {
    const rows = await db.blogPost.findMany({
      where: { deletedAt: null, status: "published", publishedAt: { lte: new Date() } },
      orderBy: { publishedAt: "desc" },
      include: { category: { select: { name: true } }, tags: { include: { tag: { select: { name: true } } } } },
    });
    return rows.map((row) =>
      mapPost(row as unknown as Record<string, unknown>, row.category?.name ?? null, row.tags.map((t) => t.tag.name))
    );
  } catch {
    return [];
  }
}

export async function getPostBySlug(slug: string): Promise<BlogPost | undefined> {
  try {
    const row = await db.blogPost.findFirst({
      where: { slug, deletedAt: null, status: "published", publishedAt: { lte: new Date() } },
      include: { category: { select: { name: true } }, tags: { include: { tag: { select: { name: true } } } } },
    });
    if (!row) return undefined;
    return mapPost(row as unknown as Record<string, unknown>, row.category?.name ?? null, row.tags.map((t) => t.tag.name));
  } catch {
    return undefined;
  }
}

/* ------------------------------ AI + settings ------------------------------ */

export async function getSuggestedQuestions(): Promise<string[]> {
  try {
    const config = await db.aIConfiguration.findUnique({ where: { id: "ai" } });
    if (!config) return [...SUGGESTED_QUESTIONS];
    const questions = fromJson<string[]>(config.suggestedQuestionsJson, []);
    return questions.length > 0 ? questions : [...SUGGESTED_QUESTIONS];
  } catch {
    return [...SUGGESTED_QUESTIONS];
  }
}

export async function getAssistantEnabled(): Promise<boolean> {
  try {
    const config = await db.aIConfiguration.findUnique({ where: { id: "ai" } });
    return Boolean(config?.enabled);
  } catch {
    return false;
  }
}

/** Public-facing assistant configuration (widget + full page) — no secrets. */
export async function getAssistantPublicConfig(): Promise<{
  enabled: boolean;
  welcomeMessage: string | null;
  suggestedQuestions: string[];
}> {
  try {
    const config = await db.aIConfiguration.findUnique({ where: { id: "ai" } });
    const parsedQuestions = config
      ? toStringArray(config.suggestedQuestionsJson)
      : [];
    return {
      enabled: Boolean(config?.enabled),
      welcomeMessage: config?.welcomeMessage ?? null,
      suggestedQuestions: parsedQuestions.length > 0 ? parsedQuestions : [...SUGGESTED_QUESTIONS],
    };
  } catch {
    return { enabled: false, welcomeMessage: null, suggestedQuestions: [...SUGGESTED_QUESTIONS] };
  }
}

export type SeoSettings = {
  siteDescription: string;
  sitemapEnabled: boolean;
  overrides: Record<string, { title?: string; description?: string; sitemap?: boolean }>;
};

export async function getSeoSettings(): Promise<SeoSettings> {
  try {
    const settings = await db.siteSettings.findUnique({ where: { id: "site" } });
    if (!settings) throw new Error("empty");
    return {
      siteDescription: settings.siteDescription,
      sitemapEnabled: settings.sitemapEnabled,
      overrides: fromJson<SeoSettings["overrides"]>(settings.seoOverridesJson, {}),
    };
  } catch {
    return { siteDescription: SITE.intro, sitemapEnabled: true, overrides: {} };
  }
}

export type RuntimeSettings = {
  maintenanceMode: boolean;
  contactFormEnabled: boolean;
  contactEmail: string;
  copyright: string;
};

export async function getRuntimeSettings(): Promise<RuntimeSettings> {
  try {
    const settings = await db.siteSettings.findUnique({ where: { id: "site" } });
    if (!settings) throw new Error("empty");
    return {
      maintenanceMode: settings.maintenanceMode,
      contactFormEnabled: settings.contactFormEnabled,
      contactEmail: settings.contactEmail,
      copyright: settings.copyright,
    };
  } catch {
    return { maintenanceMode: false, contactFormEnabled: true, contactEmail: SITE.email, copyright: SITE.copyright };
  }
}

export async function getActiveResumeVersion(): Promise<{ downloadUrl: string; uploadedAt: string } | null> {
  try {
    const version = await db.resumeVersion.findFirst({ where: { isActive: true }, orderBy: { activatedAt: "desc" } });
    if (!version) return null;
    return {
      downloadUrl: `/api/media/${version.storageKey}`,
      uploadedAt: version.activatedAt?.toISOString() ?? version.createdAt.toISOString(),
    };
  } catch {
    return null;
  }
}
