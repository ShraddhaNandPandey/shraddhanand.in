import { z } from "zod";
import { markdownToBlocks, readingMinutesFromBlocks } from "@/lib/markdown-blocks";

/**
 * Resource registry — the single configuration surface for the generic CMS
 * CRUD engine (v2 §9.1 unified table/form patterns). Every content module
 * declares: fields, Zod schema, transforms (provider-neutral TEXT-JSON
 * serialization), list columns, search fields, publication workflow and
 * revalidation targets. UI components and server actions are generic and
 * consume this registry — no module-specific interfaces.
 */

export type FieldType = "text" | "textarea" | "number" | "switch" | "select" | "tags" | "lines" | "markdown" | "slug";

export type FieldDef = {
  name: string;
  label: string;
  type: FieldType;
  group: string;
  required?: boolean;
  help?: string;
  placeholder?: string;
  options?: { value: string; label: string }[];
  /** Options resolved from the database at render time. */
  optionsSource?: "blogCategories" | "skillCategories";
  defaultValue?: string | number | boolean | string[];
  fullWidth?: boolean;
  maxLength?: number;
};

export type ResourceDef = {
  key: string;
  delegate: string; // Prisma delegate property (db.<delegate>)
  label: string;
  labelPlural: string;
  /** Public paths revalidated after every mutation (§11 cache invalidation). */
  publicPaths: string[];
  /** In-memory normalized search across these row fields. */
  searchFields: string[];
  /** Publication workflow field + allowed values (content & publication management, §9.2 #22). */
  statusField?: string;
  statusOptions?: string[];
  /** Slug source field for auto-slugs. */
  slugSource?: string;
  /** Row list column config. */
  list: { title: string; meta?: string; badge?: string; secondaryBadge?: string; date?: string; order?: string };
  /** Field editor ordering column (visibility/ordering per §8). */
  orderField?: string;
  /** False for models without soft-delete columns (e.g. Skill) — hard delete. */
  softDeletable?: boolean;
  /** True for models with a `publishedAt` DateTime column. */
  hasPublishedAt?: boolean;
  fields: FieldDef[];
  /** Strict server-side schema for the flat form record. */
  zod: z.ZodTypeAny;
  /** Transform a validated flat record into Prisma data (serialize JSON columns). */
  toData: (record: Record<string, unknown>, mode: "create" | "update") => Promise<Record<string, unknown>> | Record<string, unknown>;
  /** Build the editor's initial flat record from a DB row. */
  fromRow: (row: Record<string, unknown>) => Record<string, unknown>;
  /** Post-save hook (joins such as blog tags). */
  postSave?: (id: string, record: Record<string, unknown>) => Promise<void>;
  duplicateSuffix?: string;
};

/* ---------------------------------- helpers ---------------------------------- */

const arr = (value: unknown): string[] => {
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed.map(String);
    } catch {
      return [];
    }
  }
  return [];
};

function linesToParagraphs(value: string[]): string[] {
  return value.map((v) => v.trim()).filter(Boolean);
}

/** Parse a section textarea: blank line = new paragraph; "- " lines = bullets. */
function parseSection(text: string): { paragraphs: string[]; bullets?: string[] } {
  const paragraphs: string[] = [];
  let bullets: string[] | undefined;
  let current: string[] = [];
  for (const raw of text.replace(/\r\n/g, "\n").split("\n")) {
    const line = raw.trim();
    if (!line) {
      if (current.length) paragraphs.push(current.join(" "));
      current = [];
      continue;
    }
    if (line.startsWith("- ")) {
      if (current.length) paragraphs.push(current.join(" "));
      current = [];
      bullets = bullets ?? [];
      bullets.push(line.slice(2).trim());
      continue;
    }
    current.push(line);
  }
  if (current.length) paragraphs.push(current.join(" "));
  return { paragraphs, bullets };
}

function sectionToText(section: { paragraphs?: string[]; bullets?: string[] } | undefined): string {
  if (!section) return "";
  const parts: string[] = section.paragraphs ?? [];
  const bulletText = (section.bullets ?? []).map((b) => `- ${b}`);
  return [...parts.map((p) => (p.includes("\n") ? p : p)), ...(parts.length && bulletText.length ? [""] : []), ...bulletText].join("\n\n");
}

/* ---------------------------------- schemas ---------------------------------- */

const requiredText = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) => z.string().trim().max(max).optional().or(z.literal(""));
const boolFromForm = z.boolean();
const tagsFromForm = z.array(z.string().trim().min(1).max(60)).max(40);
const linesFromForm = z.array(z.string().max(600)).max(60);

/* ---------------------------------- registry ---------------------------------- */

export const RESOURCES: Record<string, ResourceDef> = {
  projects: {
    key: "projects",
    delegate: "project",
    label: "Project",
    labelPlural: "Projects",
    publicPaths: ["/", "/projects"],
    searchFields: ["title", "summary", "category"],
    statusField: "publicationStatus",
    statusOptions: ["draft", "published", "archived"],
    hasPublishedAt: true,
    slugSource: "title",
    list: { title: "title", meta: "category", badge: "publicationStatus", secondaryBadge: "featured" },
    orderField: "sortOrder",
    duplicateSuffix: "copy",
    fields: [
      { name: "title", label: "Title", type: "text", group: "Basics", required: true, maxLength: 160 },
      { name: "slug", label: "Slug", type: "slug", group: "Basics", required: true, help: "URL path under /projects/. Lowercase letters, numbers and dashes." },
      {
        name: "category", label: "Category", type: "select", group: "Basics", required: true,
        options: [
          "AI & Machine Learning", "LLM & RAG", "Document Intelligence", "Full-Stack Development",
          "Web Applications", "Research & Experiments", "Freelance Projects", "Professional Projects",
        ].map((v) => ({ value: v, label: v })),
      },
      {
        name: "status", label: "Status badge", type: "select", group: "Basics",
        help: "Optional. The badge renders only when set — never guess a project status.",
        options: ["", "Completed", "In Progress", "Research", "Private"].map((v) => ({ value: v, label: v || "— none —" })),
      },
      { name: "summary", label: "Summary", type: "textarea", group: "Basics", required: true, fullWidth: true, maxLength: 500, help: "Two-line description shown on cards." },
      { name: "technologies", label: "Technologies", type: "tags", group: "Basics", fullWidth: true, help: "Press Enter after each technology." },
      { name: "confidential", label: "Confidential project", type: "switch", group: "Basics", help: "Renders the restriction banner and marks the case study confidential." },
      { name: "featured", label: "Featured on the homepage", type: "switch", group: "Basics" },
      { name: "coverKind", label: "Branded cover", type: "select", group: "Basics", defaultValue: "documents", options: [
        { value: "documents", label: "Documents" }, { value: "gem", label: "Gem" }, { value: "spectrum", label: "Spectrum" }, { value: "article", label: "Article" },
      ] },
      { name: "overview", label: "Overview paragraphs", type: "lines", group: "Case study", fullWidth: true, help: "One paragraph per line." },
      { name: "problemText", label: "Problem statement", type: "textarea", group: "Case study", fullWidth: true, help: "Blank line starts a new paragraph; lines beginning with “- ” become bullets." },
      { name: "problemPending", label: "Render as pending placeholder", type: "switch", group: "Case study" },
      { name: "objectivesText", label: "Objectives", type: "textarea", group: "Case study", fullWidth: true, help: "Blank line starts a new paragraph; “- ” lines become bullets." },
      { name: "objectivesPending", label: "Render as pending placeholder", type: "switch", group: "Case study" },
      { name: "approachText", label: "Approach", type: "textarea", group: "Case study", fullWidth: true, help: "Blank line starts a new paragraph; “- ” lines become bullets." },
      { name: "approachPending", label: "Render as pending placeholder", type: "switch", group: "Case study" },
      { name: "workflow", label: "Workflow steps", type: "lines", group: "Case study", fullWidth: true },
      { name: "challengesText", label: "Challenges and engineering decisions", type: "textarea", group: "Case study", fullWidth: true, help: "Blank line starts a new paragraph; “- ” lines become bullets." },
      { name: "challengesPending", label: "Render as pending placeholder", type: "switch", group: "Case study" },
      { name: "resultsText", label: "Results and limitations", type: "textarea", group: "Case study", fullWidth: true, help: "Blank line starts a new paragraph; “- ” lines become bullets." },
      { name: "resultsPending", label: "Render as pending placeholder", type: "switch", group: "Case study" },
      { name: "seoTitle", label: "SEO title", type: "text", group: "SEO", maxLength: 70 },
      { name: "seoDescription", label: "SEO description", type: "textarea", group: "SEO", maxLength: 160 },
    ],
    zod: z.object({
      title: requiredText(160),
      slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, numbers and dashes").min(1).max(90),
      category: requiredText(60),
      status: z.string().trim().max(40).optional().or(z.literal("")),
      summary: requiredText(500),
      technologies: tagsFromForm,
      confidential: boolFromForm,
      featured: boolFromForm,
      coverKind: z.enum(["documents", "gem", "spectrum", "article"]),
      overview: linesFromForm,
      problemText: z.string().max(6000),
      problemPending: boolFromForm,
      objectivesText: z.string().max(6000),
      objectivesPending: boolFromForm,
      approachText: z.string().max(6000),
      approachPending: boolFromForm,
      workflow: linesFromForm,
      challengesText: z.string().max(6000),
      challengesPending: boolFromForm,
      resultsText: z.string().max(6000),
      resultsPending: boolFromForm,
      seoTitle: optionalText(70),
      seoDescription: optionalText(160),
    }),
    toData: (record) => {
      const caseStudy = {
        overview: linesToParagraphs(arr(record.overview)),
        problem: { heading: "Problem statement", ...parseSection(String(record.problemText ?? "")) },
        objectives: { heading: "Objectives", ...parseSection(String(record.objectivesText ?? "")) },
        approach: { heading: "Approach", ...parseSection(String(record.approachText ?? "")) },
        workflow: linesToParagraphs(arr(record.workflow)),
        technology: [], // managed with the media/case-study editor data below
        challenges: { heading: "Challenges and engineering decisions", ...parseSection(String(record.challengesText ?? "")) },
        results: { heading: "Results and limitations", ...parseSection(String(record.resultsText ?? "")) },
      };
      const pending = [
        ...(record.problemPending ? ["problem"] : []),
        ...(record.objectivesPending ? ["objectives"] : []),
        ...(record.approachPending ? ["approach"] : []),
        ...(record.challengesPending ? ["challenges"] : []),
        ...(record.resultsPending ? ["results"] : []),
      ];
      return {
        title: record.title,
        slug: record.slug,
        category: record.category,
        status: record.status ? String(record.status) : null,
        summary: record.summary,
        technologiesJson: JSON.stringify(arr(record.technologies)),
        confidential: record.confidential,
        featured: record.featured,
        coverKind: record.coverKind,
        caseStudyJson: JSON.stringify(caseStudy),
        pendingSectionsJson: JSON.stringify(pending),
        seoTitle: record.seoTitle || null,
        seoDescription: record.seoDescription || null,
      };
    },
    fromRow: (row) => {
      const caseStudy = JSON.parse(String(row.caseStudyJson || "{}")) as Record<string, unknown>;
      const pending = arr(row.pendingSectionsJson);
      const section = (key: string) => (caseStudy[key] ?? {}) as { paragraphs?: string[]; bullets?: string[] };
      return {
        title: row.title,
        slug: row.slug,
        category: row.category,
        status: row.status ?? "",
        summary: row.summary,
        technologies: arr(row.technologiesJson),
        confidential: row.confidential,
        featured: row.featured,
        coverKind: row.coverKind,
        overview: (caseStudy.overview as string[]) ?? [],
        problemText: sectionToText(section("problem")),
        problemPending: pending.includes("problem"),
        objectivesText: sectionToText(section("objectives")),
        objectivesPending: pending.includes("objectives"),
        approachText: sectionToText(section("approach")),
        approachPending: pending.includes("approach"),
        workflow: (caseStudy.workflow as string[]) ?? [],
        challengesText: sectionToText(section("challenges")),
        challengesPending: pending.includes("challenges"),
        resultsText: sectionToText(section("results")),
        resultsPending: pending.includes("results"),
        seoTitle: row.seoTitle ?? "",
        seoDescription: row.seoDescription ?? "",
      };
    },
  },

  experience: {
    key: "experience",
    delegate: "experience",
    label: "Role",
    labelPlural: "Experience",
    publicPaths: ["/", "/experience", "/about", "/resume"],
    searchFields: ["title", "organization", "period"],
    list: { title: "title", meta: "organization", badge: "isVisible", date: "period" },
    orderField: "sortOrder",
    fields: [
      { name: "title", label: "Role title", type: "text", group: "Role", required: true, maxLength: 140 },
      { name: "organization", label: "Organization", type: "text", group: "Role", required: true, maxLength: 140 },
      { name: "location", label: "Location", type: "text", group: "Role", maxLength: 80 },
      { name: "period", label: "Period (display)", type: "text", group: "Role", required: true, maxLength: 60, help: "Shown verbatim, e.g. “March 2026 – Present”. Employment dates are never changed without owner confirmation." },
      { name: "isCurrent", label: "Current role", type: "switch", group: "Role" },
      { name: "responsibilities", label: "Responsibilities", type: "lines", group: "Details", fullWidth: true, help: "One bullet per line — verbatim from the owner's material." },
      { name: "tags", label: "Tags", type: "tags", group: "Details", fullWidth: true },
      { name: "isVisible", label: "Visible on the public site", type: "switch", group: "Details", defaultValue: true },
    ],
    zod: z.object({
      title: requiredText(140),
      organization: requiredText(140),
      location: optionalText(80),
      period: requiredText(60),
      isCurrent: boolFromForm,
      responsibilities: linesFromForm,
      tags: tagsFromForm,
      isVisible: boolFromForm,
    }),
    toData: (record) => ({
      title: record.title,
      organization: record.organization,
      location: record.location || null,
      period: record.period,
      isCurrent: record.isCurrent,
      responsibilitiesJson: JSON.stringify(arr(record.responsibilities)),
      tagsJson: JSON.stringify(arr(record.tags)),
      isVisible: record.isVisible,
    }),
    fromRow: (row) => ({
      title: row.title,
      organization: row.organization,
      location: row.location ?? "",
      period: row.period,
      isCurrent: row.isCurrent,
      responsibilities: arr(row.responsibilitiesJson),
      tags: arr(row.tagsJson),
      isVisible: row.isVisible,
    }),
  },

  education: {
    key: "education",
    delegate: "education",
    label: "Education entry",
    labelPlural: "Education",
    publicPaths: ["/experience", "/about", "/resume", "/"],
    searchFields: ["degree", "institution", "period"],
    list: { title: "degree", meta: "institution", badge: "isVisible", date: "period" },
    orderField: "sortOrder",
    fields: [
      { name: "degree", label: "Degree / program", type: "text", group: "Entry", required: true, maxLength: 160 },
      { name: "institution", label: "Institution", type: "text", group: "Entry", required: true, maxLength: 160 },
      { name: "board", label: "Board / university short name", type: "text", group: "Entry", maxLength: 80 },
      { name: "period", label: "Period", type: "text", group: "Entry", required: true, maxLength: 60 },
      { name: "score", label: "Score", type: "text", group: "Entry", required: true, maxLength: 20 },
      {
        name: "scoreLabel", label: "Score label", type: "select", group: "Entry", required: true, defaultValue: "CGPA",
        options: [{ value: "CGPA", label: "CGPA" }, { value: "Percentage", label: "Percentage" }, { value: "Grade", label: "Grade" }],
      },
      { name: "isVisible", label: "Visible on the public site", type: "switch", group: "Entry", defaultValue: true },
    ],
    zod: z.object({
      degree: requiredText(160),
      institution: requiredText(160),
      board: optionalText(80),
      period: requiredText(60),
      score: requiredText(20),
      scoreLabel: requiredText(20),
      isVisible: boolFromForm,
    }),
    toData: (record) => ({
      degree: record.degree, institution: record.institution, board: record.board || null,
      period: record.period, score: record.score, scoreLabel: record.scoreLabel, isVisible: record.isVisible,
    }),
    fromRow: (row) => ({
      degree: row.degree, institution: row.institution, board: row.board ?? "",
      period: row.period, score: row.score, scoreLabel: row.scoreLabel, isVisible: row.isVisible,
    }),
  },

  skills: {
    key: "skills",
    delegate: "skill",
    softDeletable: false,
    label: "Skill",
    labelPlural: "Skills",
    publicPaths: ["/about", "/experience", "/resume", "/"],
    searchFields: ["name"],
    list: { title: "name", meta: "categoryId", badge: "isVisible" },
    orderField: "sortOrder",
    fields: [
      { name: "categoryId", label: "Group", type: "select", group: "Skill", required: true, optionsSource: "skillCategories" },
      { name: "name", label: "Skill", type: "text", group: "Skill", required: true, maxLength: 80 },
      { name: "description", label: "Description", type: "textarea", group: "Skill", maxLength: 300 },
      { name: "isVisible", label: "Visible on the public site", type: "switch", group: "Skill", defaultValue: true },
    ],
    zod: z.object({
      categoryId: z.string().min(1),
      name: requiredText(80),
      description: optionalText(300),
      isVisible: boolFromForm,
    }),
    toData: (record) => ({ categoryId: record.categoryId, name: record.name, description: record.description || null, isVisible: record.isVisible }),
    fromRow: (row) => ({ categoryId: row.categoryId, name: row.name, description: row.description ?? "", isVisible: row.isVisible }),
  },

  research: {
    key: "research",
    delegate: "research",
    label: "Research entry",
    labelPlural: "Research",
    publicPaths: ["/", "/research"],
    searchFields: ["title", "summary"],
    statusField: "publicationStatus",
    statusOptions: ["draft", "published", "archived"],
    hasPublishedAt: true,
    slugSource: "title",
    list: { title: "title", meta: "status", badge: "publicationStatus", secondaryBadge: "isIndependent" },
    fields: [
      { name: "title", label: "Title", type: "text", group: "Entry", required: true, maxLength: 200 },
      { name: "slug", label: "Slug", type: "slug", group: "Entry", required: true, help: "URL path under /research/." },
      {
        name: "status", label: "Status", type: "select", group: "Entry", required: true, defaultValue: "Idea",
        options: [{ value: "Idea", label: "Idea" }, { value: "In Progress", label: "In Progress" }, { value: "Completed", label: "Completed" }, { value: "Published", label: "Published" }],
        help: "“Published” requires a formal Publication record — never claim it without evidence.",
      },
      { name: "isIndependent", label: "Independent research", type: "switch", group: "Entry", defaultValue: true, help: "On when the work is independent (not formally published)." },
      { name: "summary", label: "Summary", type: "textarea", group: "Entry", required: true, fullWidth: true, maxLength: 600 },
      { name: "areas", label: "Areas of work", type: "tags", group: "Entry", fullWidth: true, help: "Verbatim keywords." },
      { name: "categories", label: "Categories", type: "tags", group: "Entry", fullWidth: true },
      { name: "coverKind", label: "Branded cover", type: "select", group: "Entry", defaultValue: "spectrum", options: [
        { value: "documents", label: "Documents" }, { value: "gem", label: "Gem" }, { value: "spectrum", label: "Spectrum" }, { value: "article", label: "Article" },
      ] },
      { name: "overview", label: "Overview paragraphs", type: "lines", group: "Detail sections", fullWidth: true },
      { name: "objectivesText", label: "Objectives", type: "textarea", group: "Detail sections", fullWidth: true },
      { name: "objectivesPending", label: "Render as pending placeholder", type: "switch", group: "Detail sections", defaultValue: true },
      { name: "methodologyText", label: "Methodology", type: "textarea", group: "Detail sections", fullWidth: true },
      { name: "methodologyPending", label: "Render as pending placeholder", type: "switch", group: "Detail sections", defaultValue: true },
      { name: "resultsText", label: "Results", type: "textarea", group: "Detail sections", fullWidth: true, help: "Never invent experimental results." },
      { name: "resultsPending", label: "Render as pending placeholder", type: "switch", group: "Detail sections", defaultValue: true },
      { name: "limitationsText", label: "Limitations", type: "textarea", group: "Detail sections", fullWidth: true },
      { name: "limitationsPending", label: "Render as pending placeholder", type: "switch", group: "Detail sections", defaultValue: true },
      { name: "seoTitle", label: "SEO title", type: "text", group: "SEO", maxLength: 70 },
      { name: "seoDescription", label: "SEO description", type: "textarea", group: "SEO", maxLength: 160 },
    ],
    zod: z.object({
      title: requiredText(200),
      slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).min(1).max(90),
      status: z.enum(["Idea", "In Progress", "Completed", "Published"]),
      isIndependent: boolFromForm,
      summary: requiredText(600),
      areas: tagsFromForm,
      categories: tagsFromForm,
      coverKind: z.enum(["documents", "gem", "spectrum", "article"]),
      overview: linesFromForm,
      objectivesText: z.string().max(6000),
      objectivesPending: boolFromForm,
      methodologyText: z.string().max(6000),
      methodologyPending: boolFromForm,
      resultsText: z.string().max(6000),
      resultsPending: boolFromForm,
      limitationsText: z.string().max(6000),
      limitationsPending: boolFromForm,
      seoTitle: optionalText(70),
      seoDescription: optionalText(160),
    }),
    toData: (record) => ({
      title: record.title, slug: record.slug, status: record.status, isIndependent: record.isIndependent,
      summary: record.summary, areasJson: JSON.stringify(arr(record.areas)), categoriesJson: JSON.stringify(arr(record.categories)),
      coverKind: record.coverKind, overviewJson: JSON.stringify(linesToParagraphs(arr(record.overview))),
      objectivesText: record.objectivesText || null, objectivesPending: record.objectivesPending,
      methodologyText: record.methodologyText || null, methodologyPending: record.methodologyPending,
      resultsText: record.resultsText || null, resultsPending: record.resultsPending,
      limitationsText: record.limitationsText || null, limitationsPending: record.limitationsPending,
      seoTitle: record.seoTitle || null, seoDescription: record.seoDescription || null,
      // Guard: a formally "Published" status cannot coexist with the independent flag.
      ...(record.status === "Published" ? { isIndependent: false } : {}),
    }),
    fromRow: (row) => ({
      title: row.title, slug: row.slug, status: row.status, isIndependent: row.isIndependent,
      summary: row.summary, areas: arr(row.areasJson), categories: arr(row.categoriesJson), coverKind: row.coverKind,
      overview: arr(row.overviewJson),
      objectivesText: row.objectivesText ?? "", objectivesPending: row.objectivesPending,
      methodologyText: row.methodologyText ?? "", methodologyPending: row.methodologyPending,
      resultsText: row.resultsText ?? "", resultsPending: row.resultsPending,
      limitationsText: row.limitationsText ?? "", limitationsPending: row.limitationsPending,
      seoTitle: row.seoTitle ?? "", seoDescription: row.seoDescription ?? "",
    }),
  },

  services: {
    key: "services",
    delegate: "service",
    label: "Service",
    labelPlural: "Services",
    publicPaths: ["/", "/services"],
    searchFields: ["name", "description"],
    list: { title: "name", meta: "slug", badge: "publicationStatus" },
    orderField: "sortOrder",
    fields: [
      { name: "name", label: "Service name", type: "text", group: "Service", required: true, maxLength: 120 },
      { name: "slug", label: "Slug", type: "slug", group: "Service", required: true },
      { name: "description", label: "Description", type: "textarea", group: "Service", required: true, fullWidth: true, maxLength: 800 },
      { name: "deliverables", label: "Deliverables", type: "lines", group: "Service", fullWidth: true },
      { name: "technologies", label: "Technologies", type: "tags", group: "Service", fullWidth: true },
      { name: "pricingNote", label: "Pricing note", type: "textarea", group: "Service", maxLength: 300, help: "Optional — only real owner-supplied pricing may be entered. Never fabricate." },
      { name: "isVisible", label: "Visible on the public site", type: "switch", group: "Service", defaultValue: true },
    ],
    zod: z.object({
      name: requiredText(120),
      slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).min(1).max(90),
      description: requiredText(800),
      deliverables: linesFromForm,
      technologies: tagsFromForm,
      pricingNote: optionalText(300),
      isVisible: boolFromForm,
    }),
    toData: (record) => ({
      name: record.name, slug: record.slug, description: record.description,
      deliverablesJson: JSON.stringify(arr(record.deliverables)), technologiesJson: JSON.stringify(arr(record.technologies)),
      pricingNote: record.pricingNote || null, isVisible: record.isVisible,
    }),
    fromRow: (row) => ({
      name: row.name, slug: row.slug, description: row.description,
      deliverables: arr(row.deliverablesJson), technologies: arr(row.technologiesJson),
      pricingNote: row.pricingNote ?? "", isVisible: row.isVisible,
    }),
  },

  testimonials: {
    key: "testimonials",
    delegate: "testimonial",
    label: "Testimonial",
    labelPlural: "Testimonials",
    publicPaths: ["/services", "/"],
    searchFields: ["authorName", "quote"],
    statusField: "publicationStatus",
    statusOptions: ["draft", "published", "archived"],
    list: { title: "authorName", meta: "authorOrg", badge: "publicationStatus", secondaryBadge: "consentGiven" },
    fields: [
      { name: "authorName", label: "Author name", type: "text", group: "Testimonial", required: true, maxLength: 100 },
      { name: "authorRole", label: "Author role", type: "text", group: "Testimonial", maxLength: 120 },
      { name: "authorOrg", label: "Author organization", type: "text", group: "Testimonial", maxLength: 140 },
      { name: "source", label: "Source", type: "text", group: "Testimonial", maxLength: 160, help: "Where this quote came from (e.g. email, LinkedIn message)." },
      { name: "quote", label: "Quote", type: "textarea", group: "Testimonial", required: true, fullWidth: true, maxLength: 800 },
      { name: "consentGiven", label: "Consent confirmed", type: "switch", group: "Consent", help: "Only genuine testimonials with confirmed consent may ever display (v2 §9.2 #11)." },
      { name: "isVisible", label: "Visible", type: "switch", group: "Consent", defaultValue: true },
    ],
    zod: z.object({
      authorName: requiredText(100), authorRole: optionalText(120), authorOrg: optionalText(140),
      source: optionalText(160), quote: requiredText(800), consentGiven: boolFromForm, isVisible: boolFromForm,
    }),
    toData: (record, mode) => ({
      authorName: record.authorName, authorRole: record.authorRole || null, authorOrg: record.authorOrg || null,
      source: record.source || null, quote: record.quote, consentGiven: record.consentGiven,
      consentConfirmedAt: record.consentGiven && mode === "create" ? new Date() : undefined,
      isVisible: record.isVisible,
    }),
    fromRow: (row) => ({
      authorName: row.authorName, authorRole: row.authorRole ?? "", authorOrg: row.authorOrg ?? "",
      source: row.source ?? "", quote: row.quote, consentGiven: row.consentGiven, isVisible: row.isVisible,
    }),
  },

  faq: {
    key: "faq",
    delegate: "fAQ",
    label: "FAQ entry",
    labelPlural: "FAQ",
    publicPaths: ["/services"],
    searchFields: ["question", "answer"],
    statusField: "publicationStatus",
    statusOptions: ["draft", "published", "archived"],
    list: { title: "question", meta: "category", badge: "publicationStatus" },
    orderField: "sortOrder",
    fields: [
      { name: "question", label: "Question", type: "text", group: "Entry", required: true, fullWidth: true, maxLength: 240 },
      { name: "answer", label: "Answer", type: "textarea", group: "Entry", required: true, fullWidth: true, maxLength: 1500 },
      { name: "category", label: "Category", type: "text", group: "Entry", maxLength: 60 },
      { name: "isVisible", label: "Visible", type: "switch", group: "Entry", defaultValue: true },
    ],
    zod: z.object({ question: requiredText(240), answer: requiredText(1500), category: optionalText(60), isVisible: boolFromForm }),
    toData: (record) => ({ question: record.question, answer: record.answer, category: record.category || null, isVisible: record.isVisible }),
    fromRow: (row) => ({ question: row.question, answer: row.answer, category: row.category ?? "", isVisible: row.isVisible }),
  },

  blog: {
    key: "blog",
    delegate: "blogPost",
    label: "Article",
    labelPlural: "Blog",
    publicPaths: ["/", "/blog", "/rss.xml"],
    searchFields: ["title", "excerpt"],
    statusField: "status",
    statusOptions: ["draft", "scheduled", "published", "archived"],
    hasPublishedAt: true,
    slugSource: "title",
    list: { title: "title", meta: "categoryId", badge: "status", date: "publishedAt" },
    fields: [
      { name: "title", label: "Title", type: "text", group: "Article", required: true, maxLength: 160 },
      { name: "slug", label: "Slug", type: "slug", group: "Article", required: true },
      { name: "excerpt", label: "Excerpt", type: "textarea", group: "Article", required: true, fullWidth: true, maxLength: 400 },
      { name: "categoryId", label: "Category", type: "select", group: "Article", optionsSource: "blogCategories" },
      { name: "tags", label: "Tags", type: "tags", group: "Article", fullWidth: true },
      {
        name: "status", label: "Status", type: "select", group: "Publication", required: true, defaultValue: "draft",
        options: [{ value: "draft", label: "Draft" }, { value: "scheduled", label: "Scheduled" }, { value: "published", label: "Published" }, { value: "archived", label: "Archived" }],
      },
      { name: "scheduledAt", label: "Scheduled for", type: "text", group: "Publication", help: "ISO date-time, e.g. 2026-12-01T09:00:00Z — used when status is Scheduled." },
      { name: "contentMd", label: "Content (markdown)", type: "markdown", group: "Content", required: true, fullWidth: true, help: "## Heading, paragraphs, - lists and ``` code fences are supported; preview renders the article structure." },
      { name: "seoTitle", label: "SEO title", type: "text", group: "SEO", maxLength: 70 },
      { name: "seoDescription", label: "SEO description", type: "textarea", group: "SEO", maxLength: 160 },
    ],
    zod: z.object({
      title: requiredText(160),
      slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).min(1).max(90),
      excerpt: requiredText(400),
      categoryId: z.string().uuid().optional().or(z.literal("")),
      tags: tagsFromForm,
      status: z.enum(["draft", "scheduled", "published", "archived"]),
      scheduledAt: z.string().trim().max(40).optional().or(z.literal("")),
      contentMd: z.string().min(1).max(80_000),
      seoTitle: optionalText(70),
      seoDescription: optionalText(160),
    }),
    toData: (record, mode) => {
      const blocks = markdownToBlocks(String(record.contentMd ?? ""));
      const scheduled = record.status === "scheduled" && record.scheduledAt ? new Date(String(record.scheduledAt)) : null;
      if (scheduled && Number.isNaN(scheduled.getTime())) throw new Error("Invalid scheduled date");
      return {
        title: record.title, slug: record.slug, excerpt: record.excerpt,
        categoryId: record.categoryId || null,
        contentMd: record.contentMd,
        blocksJson: JSON.stringify(blocks),
        readingMinutes: readingMinutesFromBlocks(blocks),
        status: record.status,
        scheduledAt: scheduled,
        ...(record.status === "published" && mode === "create" ? { publishedAt: new Date() } : {}),
        seoTitle: record.seoTitle || null, seoDescription: record.seoDescription || null,
      };
    },
    fromRow: (row) => ({
      title: row.title, slug: row.slug, excerpt: row.excerpt,
      categoryId: row.categoryId ?? "", tags: [], status: row.status,
      scheduledAt: row.scheduledAt ? new Date(String(row.scheduledAt)).toISOString() : "",
      contentMd: row.contentMd, seoTitle: row.seoTitle ?? "", seoDescription: row.seoDescription ?? "",
    }),
    postSave: async (id, record) => {
      // Sync BlogPostTag join rows.
      const { db } = await import("@/lib/adapters/db");
      const { slugify } = await import("@/lib/markdown-blocks");
      const tagNames = arr(record.tags);
      const existing = await db.blogPostTag.findMany({ where: { postId: id }, include: { tag: true } });
      const wanted = tagNames.map((name) => ({ name: name.trim(), slug: slugify(name.trim()) })).filter((t) => t.slug);
      for (const tag of existing) {
        if (!wanted.some((w) => w.slug === tag.tag.slug)) {
          await db.blogPostTag.delete({ where: { postId_tagId: { postId: id, tagId: tag.tagId } } });
        }
      }
      for (const w of wanted) {
        const tag = await db.blogTag.upsert({ where: { slug: w.slug }, create: { name: w.name, slug: w.slug }, update: {} });
        await db.blogPostTag.upsert({
          where: { postId_tagId: { postId: id, tagId: tag.id } },
          create: { postId: id, tagId: tag.id }, update: {},
        });
      }
    },
  },
};

export function getResource(key: string): ResourceDef | undefined {
  return RESOURCES[key];
}

export const RESOURCE_KEYS = Object.keys(RESOURCES);
