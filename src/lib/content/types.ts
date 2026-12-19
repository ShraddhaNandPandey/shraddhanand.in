/**
 * Typed content model for the Phase 2 public website.
 *
 * These modules are the static content source until Phase 3 introduces the
 * database. Their shape intentionally mirrors the planned Prisma models so
 * the swap is mechanical. EVERY string is Fact Freeze verbatim (Master
 * Prompt v2 §3.4) or a reconciled owner-supplied value from
 * PROJECT-PLACEHOLDERS.md §A2 — nothing is invented; pending values render
 * as branded pending/empty states instead.
 */

export type ProjectStatus = "Completed" | "In Progress" | "Research" | "Private";

export type ProjectCategory =
  | "AI & Machine Learning"
  | "LLM & RAG"
  | "Document Intelligence"
  | "Full-Stack Development"
  | "Web Applications"
  | "Research & Experiments"
  | "Freelance Projects"
  | "Professional Projects";

export type Project = {
  slug: string;
  title: string;
  category: ProjectCategory;
  /** Status badge is rendered only when `status` is present — never guessed. */
  status?: ProjectStatus;
  /** Two-line description for cards. */
  summary: string;
  technologies: string[];
  /** Confidential projects render a restriction banner instead of withheld content (v2 §7.3). */
  confidential?: boolean;
  featured?: boolean;
  cover: CoverKind;
  /** Optional real screenshot path (e.g. /images/projects/...); falls back to BrandedCover. */
  coverImage?: string;
  /** Optional case-study screenshots rendered in a gallery section. */
  gallery?: { src: string; alt: string; caption?: string }[];
  /** Optional live site URL to embed in an interactive preview iframe. */
  liveEmbedUrl?: string;
  /** Case-study sections; omitted sections render as registered pending states. */
  caseStudy: CaseStudy;
};

export type CoverKind = "documents" | "gem" | "spectrum" | "article";

export type CaseStudySection = {
  heading: string;
  /** Rendered paragraphs; empty means "pending owner approval" placeholder. */
  paragraphs: string[];
  /** Optional bullet list under the section. */
  bullets?: string[];
  pending?: boolean;
};

export type CaseStudy = {
  overview: string[];
  problem: CaseStudySection;
  objectives: CaseStudySection;
  approach: CaseStudySection;
  /** Technology table rows — Fact Freeze only. */
  technology: { area: string; items: string }[];
  workflow?: string[];
  challenges: CaseStudySection;
  results: CaseStudySection;
  links?: { label: string; href: string; external?: boolean }[];
};

export type ResearchStatus = "Idea" | "In Progress" | "Completed" | "Published";

export type ResearchEntry = {
  slug: string;
  title: string;
  /** Areas of work — Fact Freeze keywords, presented verbatim. */
  areas: string[];
  summary: string;
  /** Publication status is NEVER claimed without evidence (PH-07). */
  /** Independent unless a formal Publication record justifies "Published Research". */
  publicationLabel: "Independent Research" | "Published Research";
  categories: string[];
  cover: CoverKind;
  detail: {
    overview: string[];
    objectives?: { text: string; pending: boolean };
    methodology?: { text: string; pending: boolean };
    results?: { text: string; pending: boolean };
    limitations?: { text: string; pending: boolean };
  };
};

export type Role = {
  title: string;
  organization: string;
  location: string;
  period: string;
  responsibilities: string[];
  tags: string[];
  current?: boolean;
};

export type Education = {
  degree: string;
  institution: string;
  board?: string;
  period: string;
  score: string;
  scoreLabel: string;
};

export type Activity = {
  name: string;
  role: string;
  /** Dates are pending owner confirmation (PH-04) — omitted until supplied. */
  note?: string;
};

export type Service = {
  slug: string;
  name: string;
  description: string;
  deliverables: string[];
  technologies: string[];
};

export type BlogBlock =
  | { kind: "h2" | "h3"; text: string; id: string }
  | { kind: "paragraph"; text: string }
  | { kind: "code"; language: string; code: string }
  | { kind: "list"; items: string[] };

export type BlogPost = {
  slug: string;
  title: string;
  category: string;
  tags: string[];
  excerpt: string;
  publishedAt: string;
  updatedAt?: string;
  blocks: BlogBlock[];
};

export const BLOG_CATEGORIES = [
  "AI Engineering",
  "Generative AI",
  "RAG",
  "LLMs",
  "Python",
  "Software Development",
  "Research",
  "Tutorials",
  "Engineering Experiences",
] as const;
