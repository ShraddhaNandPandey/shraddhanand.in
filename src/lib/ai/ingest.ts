/**
 * Knowledge ingestion pipeline (authorization §5, Master Prompt §8.3).
 *
 * Fetches ONLY approved, published, public content from the database, via the
 * same visibility rules the public site enforces (content-db.ts):
 *   - publicationStatus "published" (or blog status "published" + publishedAt ≤ now)
 *   - not soft-deleted
 *   - isVisible=true (experience/education/skills rows)
 *   - testimonials REQUIRE consent — and are excluded entirely (authorization
 *     §4 does not list testimonials as an approved knowledge source)
 *
 * NEVER eligible, by construction (no query touches them): inquiries and CRM
 * records, inquiry notes, admin data, sessions, passwords, audit logs,
 * MessageLog, AnalyticsEvent, draft/unapproved content, AI conversation logs.
 *
 * Chunking: ~400–800 tokens, ~15% overlap, section-aware (chunk.ts).
 * Versioning: contentVersion = sha256(normalized text) prefix — unchanged
 * sources are skipped; changed sources are re-chunked atomically; removed or
 * unpublished sources have their chunks deleted.
 */

import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { db } from "@/lib/adapters/db";
import { fromJson } from "@/lib/serialize";
import { vectorStore } from "@/lib/adapters/vector";
import { chunkDocument, normalizeForIndex, splitSections, type RawSection } from "./chunk";
import { estimateTokens, vectorize } from "./tfidf";

const execFileAsync = promisify(execFile);

export const SOURCE_TYPES = [
  "profile",
  "project",
  "research",
  "experience",
  "education",
  "skills",
  "blog",
  "service",
  "faq",
  "availability",
  "resume",
] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];

/** knowledgeSourcesJson config keys (seed uses plural for collections). */
const CONFIG_KEY_BY_TYPE: Record<SourceType, string> = {
  profile: "profile",
  project: "projects",
  research: "research",
  experience: "experience",
  education: "education",
  skills: "skills",
  blog: "blog",
  service: "services",
  faq: "faq",
  availability: "availability",
  resume: "resume",
};

export type IngestSource = {
  sourceType: SourceType;
  sourceSlug: string | null;
  sourceId: string;
  title: string;
  url: string | null;
  sections: RawSection[];
};

export type IngestResult = {
  sourcesConsidered: number;
  sourcesSkippedUnchanged: number;
  sourcesReindexed: number;
  sourcesRemoved: number;
  chunksWritten: number;
  errors: string[];
};

/* ------------------------------ collectors ------------------------------ */

function sectionsFromFields(heading: string, fields: (string | null | undefined)[]): RawSection[] {
  return [{ heading, text: fields.filter((f) => typeof f === "string" && f.trim().length > 0).join("\n\n") }].filter(
    (s) => s.text.trim().length > 0
  );
}

function blocksToText(blocks: unknown): string {
  const list = Array.isArray(blocks) ? blocks : [];
  const parts: string[] = [];
  for (const block of list) {
    const b = block as { kind?: string; text?: string; code?: string; items?: string[] };
    if (typeof b.text === "string" && b.text.trim()) parts.push(b.text.trim());
    if (typeof b.code === "string" && b.code.trim()) parts.push(b.code.trim());
    if (Array.isArray(b.items)) parts.push(b.items.filter((i) => typeof i === "string").join(". "));
  }
  return parts.join("\n\n");
}

/** Collect every currently-eligible public source. */
export async function collectEligibleSources(): Promise<IngestSource[]> {
  const sources: IngestSource[] = [];

  // Profile (identity + bio) — public /about content.
  try {
    const profile = await db.profile.findUnique({ where: { id: "profile" } });
    if (profile) {
      sources.push({
        sourceType: "profile",
        sourceSlug: null,
        sourceId: "profile:main",
        title: "Professional profile",
        url: "/about",
        sections: sectionsFromFields("Professional profile", [
          `${profile.professionalName} — ${profile.identityLine}.`,
          profile.tagline,
          profile.intro,
          profile.bioTwoLine,
        ]),
      });
    }
  } catch {
    /* database unavailable — collectors skip; the site never breaks */
  }

  // Experience timeline (visible roles only) + published activities
  // (GDSC / Hackaut / Briztech — owner-supplied verbatim, PH-04, rendered on
  // the public experience page).
  try {
    const roles = await db.experience.findMany({ where: { deletedAt: null, isVisible: true }, orderBy: { sortOrder: "asc" } });
    const sections: RawSection[] = roles.map((role) => {
      const responsibilities = fromJson<string[]>(String(role.responsibilitiesJson ?? "[]"), []);
      const tags = fromJson<string[]>(String(role.tagsJson ?? "[]"), []);
      return {
        heading: `${String(role.title)} — ${String(role.organization)} (${String(role.period)})`,
        text: [
          ...responsibilities,
          tags.length > 0 ? `Technologies: ${tags.join(", ")}.` : "",
          Boolean(role.isCurrent) ? "Current role." : "",
        ]
          .filter(Boolean)
          .join("\n"),
      };
    });
    const { ACTIVITIES } = await import("@/lib/content/experience");
    if (ACTIVITIES.length > 0) {
      sections.push({
        heading: "Activities and communities",
        text: ACTIVITIES.map((activity) => `${activity.name}: ${activity.role}.`).join("\n"),
      });
    }
    if (sections.length > 0) {
      sources.push({
        sourceType: "experience",
        sourceSlug: null,
        sourceId: "experience:timeline",
        title: "Experience timeline",
        url: "/experience",
        sections,
      });
    }
  } catch {
    /* skip */
  }

  // Education (visible rows only).
  try {
    const entries = await db.education.findMany({ where: { deletedAt: null, isVisible: true }, orderBy: { sortOrder: "asc" } });
    if (entries.length > 0) {
      sources.push({
        sourceType: "education",
        sourceSlug: null,
        sourceId: "education:main",
        title: "Education",
        url: "/experience",
        sections: entries.map((entry) => ({
          heading: String(entry.degree),
          text: `${String(entry.institution)}${entry.board ? `, ${String(entry.board)}` : ""}. ${String(entry.period)}. Score (${String(entry.scoreLabel)}): ${String(entry.score)}.`,
        })),
      });
    }
  } catch {
    /* skip */
  }

  // Skills (visible categories + skills).
  try {
    const categories = await db.skillCategory.findMany({
      where: { isVisible: true },
      orderBy: { sortOrder: "asc" },
      include: { skills: { where: { isVisible: true }, orderBy: { sortOrder: "asc" } } },
    });
    if (categories.length > 0) {
      sources.push({
        sourceType: "skills",
        sourceSlug: null,
        sourceId: "skills:main",
        title: "Technical skills",
        url: "/about",
        sections: categories.map((category) => ({
          heading: `${String(category.name)} — skills, technologies and tools`,
          text: category.skills.map((skill) => skill.name).join(", "),
        })),
      });
    }
  } catch {
    /* skip */
  }

  // Projects (published, not deleted) — exactly the publicly rendered case study.
  try {
    const rows = await db.project.findMany({ where: { deletedAt: null, publicationStatus: "published" } });
    for (const row of rows) {
      const caseStudy = fromJson<{ overview?: string[]; problem?: { heading?: string; paragraphs?: string[]; bullets?: string[] }; objectives?: { heading?: string; paragraphs?: string[]; bullets?: string[] }; approach?: { heading?: string; paragraphs?: string[]; bullets?: string[] }; technology?: { area?: string; items?: string }[]; challenges?: { heading?: string; paragraphs?: string[]; bullets?: string[] }; results?: { heading?: string; paragraphs?: string[]; bullets?: string[] }; workflow?: { heading?: string; paragraphs?: string[]; bullets?: string[] } }>(
        String(row.caseStudyJson ?? "{}"),
        {}
      );
      const sections: RawSection[] = [
        {
          heading: `${String(row.title)} — summary`,
          text: [String(row.summary), ...(caseStudy.overview ?? [])].filter(Boolean).join("\n\n"),
        },
      ];
      const pending = fromJson<string[]>(String(row.pendingSectionsJson ?? "[]"), []);
      const sectionFrom = (key: string, data?: { heading?: string; paragraphs?: string[]; bullets?: string[] }) => {
        if (pending.includes(key)) return; // pending sections are NOT publicly rendered
        const parts = [...(data?.paragraphs ?? []), ...(data?.bullets ?? [])].filter(Boolean);
        if (parts.length === 0) return;
        sections.push({ heading: data?.heading ?? key, text: parts.join("\n") });
      };
      sectionFrom("problem", caseStudy.problem);
      sectionFrom("objectives", caseStudy.objectives);
      sectionFrom("approach", caseStudy.approach);
      if (caseStudy.technology?.length) {
        sections.push({
          heading: "Technology",
          text: caseStudy.technology.map((t) => `${t.area ?? "Area"}: ${t.items ?? ""}`).filter((s) => s.trim().length > 0).join("\n"),
        });
      }
      sectionFrom("workflow", caseStudy.workflow);
      sectionFrom("challenges", caseStudy.challenges);
      sectionFrom("results", caseStudy.results);
      const technologies = fromJson<string[]>(String(row.technologiesJson ?? "[]"), []);
      if (technologies.length > 0) {
        sections.push({ heading: "Technology stack", text: technologies.join(", ") });
      }
      sources.push({
        sourceType: "project",
        sourceSlug: String(row.slug),
        sourceId: row.id,
        title: String(row.title),
        url: `/projects/${String(row.slug)}`,
        sections,
      });
    }
  } catch {
    /* skip */
  }

  // Research (published, not deleted) — only publicly rendered fields.
  try {
    const rows = await db.research.findMany({ where: { deletedAt: null, publicationStatus: "published" } });
    for (const row of rows) {
      const sections: RawSection[] = [
        {
          heading: `${String(row.title)} — summary`,
          text: [
            String(row.summary),
            ...fromJson<string[]>(String(row.overviewJson ?? "[]"), []),
            `${row.isIndependent ? "Independent research" : "Published research"} in the field of ${fromJson<string[]>(String(row.categoriesJson ?? "[]"), []).join(", ") || fromJson<string[]>(String(row.areasJson ?? "[]"), []).join(", ")}.`,
          ]
            .filter(Boolean)
            .join("\n\n"),
        },
      ];
      const field = (label: string, text: string | null, pending: boolean) => {
        if (pending || !text || !text.trim()) return;
        sections.push({ heading: label, text: text.trim() });
      };
      field("Objectives", row.objectivesText, row.objectivesPending);
      field("Methodology", row.methodologyText, row.methodologyPending);
      field("Results", row.resultsText, row.resultsPending);
      field("Limitations", row.limitationsText, row.limitationsPending);
      sources.push({
        sourceType: "research",
        sourceSlug: String(row.slug),
        sourceId: row.id,
        title: String(row.title),
        url: `/research/${String(row.slug)}`,
        sections,
      });
    }
  } catch {
    /* skip */
  }

  // Services (published + visible).
  try {
    const rows = await db.service.findMany({ where: { deletedAt: null, isVisible: true, publicationStatus: "published" } });
    for (const row of rows) {
      const deliverables = fromJson<string[]>(String(row.deliverablesJson ?? "[]"), []);
      const technologies = fromJson<string[]>(String(row.technologiesJson ?? "[]"), []);
      sources.push({
        sourceType: "service",
        sourceSlug: String(row.slug),
        sourceId: row.id,
        title: String(row.name),
        url: "/services",
        sections: [
          { heading: String(row.name), text: [String(row.description), deliverables.length ? `Deliverables: ${deliverables.join("; ")}.` : "", technologies.length ? `Technologies: ${technologies.join(", ")}.` : ""].filter(Boolean).join("\n") },
        ],
      });
    }
  } catch {
    /* skip */
  }

  // Blog (published + scheduled time reached).
  try {
    const rows = await db.blogPost.findMany({
      where: { deletedAt: null, status: "published", publishedAt: { lte: new Date() } },
      include: { category: { select: { name: true } } },
    });
    for (const row of rows) {
      const blocks = fromJson<unknown>(String(row.blocksJson ?? "[]"), []);
      const text = blocksToText(blocks);
      sources.push({
        sourceType: "blog",
        sourceSlug: String(row.slug),
        sourceId: row.id,
        title: String(row.title),
        url: `/blog/${String(row.slug)}`,
        sections: text ? [{ heading: String(row.title), text }] : [],
      });
    }
  } catch {
    /* skip */
  }

  // FAQs (published + visible) — rendered on /services.
  try {
    const rows = await db.fAQ.findMany({ where: { deletedAt: null, isVisible: true, publicationStatus: "published" } });
    if (rows.length > 0) {
      sources.push({
        sourceType: "faq",
        sourceSlug: null,
        sourceId: "faq:main",
        title: "Frequently asked questions",
        url: "/services",
        sections: rows.map((row) => ({ heading: String(row.question), text: String(row.answer) })),
      });
    }
  } catch {
    /* skip */
  }

  // Availability + contact — always read from the LIVE database rows at
  // request time too (system prompt injection); the indexed copy covers
  // retrieval phrasing like "is he available".
  try {
    const profile = await db.profile.findUnique({ where: { id: "profile" } });
    if (profile) {
      sources.push({
        sourceType: "availability",
        sourceSlug: null,
        sourceId: "availability:main",
        title: "Availability and contact",
        url: "/contact",
        sections: [
          {
            heading: "Availability and contact",
            text: [
              `Employment status: ${profile.employmentLabel}.`,
              `Freelance status: ${profile.freelanceLabel}.`,
              `Contact email: ${profile.email}. Contact page: /contact.`,
              profile.linkedinUrl ? `LinkedIn profile is linked from the site footer.` : "",
            ]
              .filter(Boolean)
              .join("\n"),
          },
        ],
      });
    }
  } catch {
    /* skip */
  }

  return sources;
}

/* ------------------------------ resume (optional) ------------------------------ */

const MAX_RESUME_CHARS = 40000;

async function collectResumeSource(): Promise<IngestSource | null> {
  try {
    const version = await db.resumeVersion.findFirst({ where: { isActive: true }, orderBy: { activatedAt: "desc" } });
    if (!version || !version.storageKey) return null;
    const { UPLOAD_ROOT } = await import("@/lib/adapters/storage");
    const filePath = path.join(UPLOAD_ROOT, version.storageKey);
    const { stdout } = await execFileAsync("pdftotext", ["-q", filePath, "-"], { timeout: 15000, maxBuffer: 2 * MAX_RESUME_CHARS });
    const text = stdout.slice(0, MAX_RESUME_CHARS);
    if (!text.trim()) return null;
    return {
      sourceType: "resume",
      sourceSlug: null,
      sourceId: "resume:active",
      title: "Resume",
      url: "/resume",
      sections: [{ heading: "Resume", text }],
    };
  } catch {
    // No pdftotext binary, no active resume, or extraction failure — the
    // resume source simply is not indexed (PH-02 state today).
    return null;
  }
}

/* ------------------------------ re-index engine ------------------------------ */

function contentVersion(normalized: string): string {
  return createHash("sha256").update(normalized).digest("hex").slice(0, 16);
}

function targetChunks(source: IngestSource): { chunkIndex: number; text: string; tokenCount: number }[] {
  const normalizedSections = source.sections
    .map((section) => ({ heading: section.heading, text: normalizeForIndex(section.text) }))
    .filter((section) => section.text.length > 0);
  const normalizedFull = normalizedSections.map((s) => (s.heading ? `${s.heading}\n${s.text}` : s.text)).join("\n\n");
  if (!normalizedFull.trim()) return [];
  const chunks = chunkDocument({ sections: normalizedSections });
  return chunks.map((chunk, index) => ({ chunkIndex: index, text: chunk.text, tokenCount: chunk.tokenCount }));
}

async function knowledgeSourceMap(): Promise<Record<string, boolean>> {
  const config = await db.aIConfiguration.findUnique({ where: { id: "ai" } }).catch(() => null);
  return fromJson<Record<string, boolean>>(config?.knowledgeSourcesJson ?? "{}", {});
}

/**
 * Re-index a set of source types (empty = all). Handles:
 * - config visibility (knowledgeSourcesJson) → chunk visibility
 * - content versioning (unchanged sources skipped)
 * - sources that disappeared (chunks deleted)
 * - document rows ensured for every collected source (incl. `faq`)
 */
export async function reindexSources(options: { sourceTypes?: SourceType[]; force?: boolean } = {}): Promise<IngestResult> {
  const result: IngestResult = {
    sourcesConsidered: 0,
    sourcesSkippedUnchanged: 0,
    sourcesReindexed: 0,
    sourcesRemoved: 0,
    chunksWritten: 0,
    errors: [],
  };
  const filter = options.sourceTypes && options.sourceTypes.length > 0 ? new Set(options.sourceTypes) : null;
  const sourceMap = await knowledgeSourceMap();

  const collected: IngestSource[] = [];
  for (const source of await collectEligibleSources()) {
    if (!filter || filter.has(source.sourceType)) collected.push(source);
  }
  if (!filter || filter.has("resume")) {
    const resume = await collectResumeSource();
    if (resume) collected.push(resume);
  }

  // Sources currently holding chunks, grouped for removal detection.
  const existingDocs = await db.aIKnowledgeDocument.findMany({ include: { _count: { select: { chunks: true } } } });

  for (const source of collected) {
    result.sourcesConsidered += 1;
    try {
      const configEnabled = sourceMap[CONFIG_KEY_BY_TYPE[source.sourceType]] !== false;
      const docVisible = configEnabled;
      const chunks = targetChunks(source);
      const normalizedFull = chunks.map((c) => c.text).join("\n\n");
      const version = contentVersion(normalizedFull);

      const doc =
        source.sourceSlug === null
          ? await (async () => {
              // Compound-unique upserts reject null members — find-then-write.
              const existing = await db.aIKnowledgeDocument.findFirst({
                where: { sourceType: source.sourceType, sourceSlug: null },
              });
              if (existing) {
                return db.aIKnowledgeDocument.update({ where: { id: existing.id }, data: { title: source.title } });
              }
              return db.aIKnowledgeDocument.create({
                data: { sourceType: source.sourceType, sourceSlug: null, title: source.title },
              });
            })()
          : await db.aIKnowledgeDocument.upsert({
              where: { sourceType_sourceSlug: { sourceType: source.sourceType, sourceSlug: source.sourceSlug } },
              create: { sourceType: source.sourceType, sourceSlug: source.sourceSlug, title: source.title },
              update: { title: source.title },
            });

      const unchanged = !options.force && doc.contentVersion === version && doc.chunkCount === chunks.length && chunks.length > 0;
      if (unchanged) {
        // Visibility may still have flipped — sync it without re-chunking.
        if (doc.isVisible !== docVisible) {
          await db.aIKnowledgeDocument.update({ where: { id: doc.id }, data: { isVisible: docVisible } });
          await db.aIKnowledgeChunk.updateMany({ where: { sourceId: source.sourceId }, data: { visibility: docVisible ? "public" : "hidden" } });
          await vectorStore.rebuild();
        }
        result.sourcesSkippedUnchanged += 1;
        continue;
      }

      // Write chunks to the database (replace-by-source), then mirror into the index.
      const stats = await vectorStore.embedTexts(chunks.map((c) => c.text));
      await db.aIKnowledgeChunk.deleteMany({ where: { sourceId: source.sourceId } });
      const rows = chunks.map((chunk, index) => ({
        documentId: doc.id,
        sourceType: source.sourceType,
        sourceSlug: source.sourceSlug,
        sourceId: source.sourceId,
        sourceTitle: source.title,
        sourceUrl: source.url,
        chunkIndex: chunk.chunkIndex,
        contentVersion: version,
        visibility: docVisible ? "public" : "hidden",
        text: chunk.text,
        vectorJson: JSON.stringify(stats[index] ?? []),
        tokenCount: chunk.tokenCount,
      }));
      for (const row of rows) {
        await db.aIKnowledgeChunk.create({ data: row });
      }
      await db.aIKnowledgeDocument.update({
        where: { id: doc.id },
        data: { isVisible: docVisible, contentVersion: version, chunkCount: rows.length, indexedAt: new Date() },
      });

      await vectorStore.upsertSource({
        sourceId: source.sourceId,
        sourceType: source.sourceType,
        sourceSlug: source.sourceSlug,
        title: source.title,
        url: source.url,
        visibility: docVisible ? "public" : "hidden",
        chunks: chunks.map((chunk, index) => ({
          chunkIndex: chunk.chunkIndex,
          text: chunk.text,
          vector: stats[index] ?? [],
          tokenCount: chunk.tokenCount,
          documentId: doc.id,
        })),
      });
      result.sourcesReindexed += 1;
      result.chunksWritten += rows.length;
    } catch (error) {
      result.errors.push(`${source.sourceType}${source.sourceSlug ? `/${source.sourceSlug}` : ""}: ${String((error as Error)?.message ?? error)}`);
    }
  }

  // Remove chunks for sources that are no longer eligible (unpublished,
  // deleted, or no longer collected) — stale content must never answer.
  // Scope guard: with a targeted re-index (sourceTypes filter), sources
  // outside the filter were not evaluated this run — NEVER delete their
  // chunks here (they may simply not have been collected).
  for (const doc of existingDocs) {
    if (filter && !filter.has(doc.sourceType as SourceType)) continue;
    if (doc.sourceType === "resume" && doc.chunkCount === 0) continue;
    const stillEligible = collected.some(
      (s) => s.sourceType === doc.sourceType && (s.sourceSlug ?? null) === (doc.sourceSlug ?? null)
    );
    if (!stillEligible && doc._count.chunks > 0) {
      try {
        const firstChunk = await db.aIKnowledgeChunk.findFirst({ where: { documentId: doc.id }, select: { sourceId: true } });
        if (firstChunk) {
          await db.aIKnowledgeChunk.deleteMany({ where: { documentId: doc.id } });
          await vectorStore.deleteBySource(firstChunk.sourceId);
        }
        await db.aIKnowledgeDocument.update({ where: { id: doc.id }, data: { chunkCount: 0, contentVersion: null } });
        result.sourcesRemoved += 1;
      } catch (error) {
        result.errors.push(`remove ${doc.sourceType}/${doc.sourceSlug ?? ""}: ${String((error as Error)?.message ?? error)}`);
      }
    }
  }

  return result;
}

/* ------------------------------ lazy scheduling ------------------------------ */

const globalState = globalThis as unknown as {
  __aiIngestQueue: Map<string, ReturnType<typeof setTimeout>> | undefined;
  __aiSweepTimer: NodeJS.Timeout | undefined;
  __aiIngestBusy: boolean | undefined;
};

function queue(): Map<string, ReturnType<typeof setTimeout>> {
  if (!globalState.__aiIngestQueue) globalState.__aiIngestQueue = new Map();
  return globalState.__aiIngestQueue;
}

/**
 * Debounced targeted re-index after published content changes (authorization
 * §5: "an appropriate update mechanism after published content changes").
 * Fire-and-forget: content mutations must never fail because of the AI index.
 */
export function scheduleReindex(sourceType: SourceType, delayMs = 1500): void {
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const q = queue();
  const existing = q.get(sourceType);
  if (existing) clearTimeout(existing);
  const timer = setTimeout(() => {
    q.delete(sourceType);
    void reindexSources({ sourceTypes: [sourceType] }).catch(() => undefined);
  }, delayMs);
  q.set(sourceType, timer);
}

/** Hourly staleness sweep (single-instance sandbox control; production uses a durable scheduler). */
export function startStalenessSweep(): void {
  if (globalState.__aiSweepTimer || process.env.NEXT_PHASE === "phase-production-build") return;
  globalState.__aiSweepTimer = setInterval(
    () => {
      if (globalState.__aiIngestBusy) return;
      globalState.__aiIngestBusy = true;
      void reindexSources()
        .catch(() => undefined)
        .finally(() => {
          globalState.__aiIngestBusy = false;
        });
    },
    30 * 60 * 1000
  );
  // Unref so a pending sweep never keeps the process alive.
  globalState.__aiSweepTimer.unref?.();
}

export const ingest = { reindexSources, scheduleReindex, startStalenessSweep, collectEligibleSources };
