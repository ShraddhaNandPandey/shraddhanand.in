import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Clock,
  ExternalLink,
  Lightbulb,
  ListOrdered,
  Lock,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LearningArchitectureBlueprint } from "@/components/public/LearningArchitectureBlueprint";
import { LearningInteractiveFlowchart } from "@/components/public/LearningInteractiveFlowchart";
import {
  LearningHinglishBox,
  LearningInterviewPrep,
} from "@/components/public/LearningLessonExtras";
import {
  headingAnchorId,
  LearningMarkdown,
} from "@/components/public/LearningMarkdown";
import { LearningMicroFooter } from "@/components/public/LearningMicroFooter";
import { LearningPaywallGate } from "@/components/public/LearningPaywallGate";
import { LearningProgressControls } from "@/components/public/LearningProgressControls";
import { LearningQuickQuiz } from "@/components/public/LearningQuickQuiz";
import { resolveLessonQuiz } from "@/lib/learning-agent";
import { getPublishedLearningBySlug } from "@/lib/learning-db";
import { getPublicBillingConfig } from "@/lib/razorpay";
import { breadcrumbJsonLd, buildMetadata, JsonLd } from "@/lib/seo";

export const dynamic = "force-dynamic";

type ArticleMentalModel = {
  analogyTitle: string;
  analogyText: string;
};

function getArticleMentalModel(slug: string): ArticleMentalModel | null {
  if (slug.includes("webhooks-vs-polling")) {
    return {
      analogyTitle: "Mailbox vs. Doorbell",
      analogyText:
        "Polling is walking outside to check your mailbox every 5 minutes. A Webhook is the postman ringing your doorbell the instant a letter arrives.",
    };
  }
  if (slug.includes("idempotency-and-retries")) {
    return {
      analogyTitle: "Elevator Button vs. Vending Machine",
      analogyText:
        "Pressing an elevator button 5 times still calls 1 elevator (idempotent). Pressing a vending machine twice charges you twice (not idempotent).",
    };
  }
  if (slug.includes("transformer")) {
    return {
      analogyTitle: "The Library Research Desk (Q, K, V)",
      analogyText:
        "Your Question is the Query (Q), book titles on the shelf are the Keys (K), and the pages inside are the Values (V). Self-Attention scores which words answer your Query best and blends their meaning.",
    };
  }
  return null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await getPublishedLearningBySlug(slug);
  if (!data) {
    return buildMetadata({
      title: "Learning note not found",
      description: "",
      path: `/learning/${slug}`,
    });
  }
  return buildMetadata({
    title: `${data.entry.title} — Daily Learning`,
    description: data.entry.summary,
    path: `/learning/${data.entry.slug}`,
  });
}

function formatDateLong(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d!));
  return dt.toLocaleDateString("en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

const CONFIDENCE_LABEL: Record<"exploring" | "understood" | "applied", string> = {
  exploring: "Exploring",
  understood: "Understood",
  applied: "Applied in Prod",
};

export default async function LearningDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getPublishedLearningBySlug(slug);
  if (!data) notFound();

  const { entry, prev, next, viewer } = data;
  const billing = getPublicBillingConfig();
  const canTrackProgress = Boolean(viewer.subscriberId && !viewer.isAdmin);
  const mentalModel = getArticleMentalModel(entry.slug);
  const hasClassroomExtras =
    entry.slug.includes("transformer") ||
    entry.slug.includes("webhooks-vs-polling") ||
    entry.slug.includes("idempotency-and-retries");
  const lessonQuiz = entry.isLocked ? [] : resolveLessonQuiz(entry);

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Daily Learning", path: "/learning" },
          { name: entry.title, path: `/learning/${entry.slug}` },
        ])}
      />

      <article className="bg-background">
        {/* Full-Width Classroom Grid — utilizes left & right space cleanly */}
        <div className="mx-auto max-w-[1280px] px-6 py-7 max-[380px]:px-4 lg:py-10">
          {/* Top Utility Bar: Back link + Member Progress Controls */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <Link
              href="/learning"
              className="inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted transition-colors hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              All learning notes
            </Link>
            <LearningProgressControls
              entryId={entry.id}
              initialRead={entry.isRead}
              initialBookmarked={entry.isBookmarked}
              canTrack={canTrackProgress}
            />
          </div>

          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px] xl:gap-10">
            {/* LEFT MAIN CLASSROOM COLUMN */}
            <div className="min-w-0">
              {/* Lesson Header */}
              <header className="border-b border-border pb-6">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
                  <span className="font-semibold text-foreground">
                    DAY {String(entry.dayNumber).padStart(2, "0")}
                  </span>
                  <span>/</span>
                  <span>{formatDateLong(entry.date)}</span>
                  <span>/</span>
                  <span>{entry.topic}</span>
                  {entry.timeSpentMins ? (
                    <>
                      <span>/</span>
                      <span>{entry.timeSpentMins} min read</span>
                    </>
                  ) : null}
                  {entry.accessTier === "subscriber" ? (
                    <span className="inline-flex items-center gap-1 border border-warning/40 bg-warning-tint px-1.5 py-0.5 text-[9px] font-semibold text-warning">
                      <Lock className="size-2.5" aria-hidden="true" />
                      PRO
                    </span>
                  ) : (
                    <span className="border border-border bg-bg-subtle px-1.5 py-0.5 text-[9px] text-ink-faint">
                      FREE
                    </span>
                  )}
                </div>

                <h1 className="mt-3 font-heading text-2xl font-semibold uppercase leading-tight tracking-[0.02em] text-foreground sm:text-3xl lg:text-[34px]">
                  {entry.title}
                </h1>

                {/* Always-public "In Simple Words" summary */}
                <div className="mt-5 border-l-2 border-foreground bg-bg-subtle px-4 py-3.5">
                  <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-ink-faint">
                    In Simple Words
                  </p>
                  <p className="mt-1 text-base leading-relaxed text-foreground">
                    {entry.summary}
                  </p>
                </div>
              </header>

              {/* 100% Coded Interactive System Architecture Blueprint (Zero Raster Images) */}
              <LearningArchitectureBlueprint
                slug={entry.slug}
                title={entry.title}
                topic={entry.topic}
                outline={entry.outline}
              />

              {/* Lesson Body — Server-Gated for Pro Tier */}
              <div className="py-6">
                {entry.isLocked ? (
                  <LearningPaywallGate
                    mode="paywall"
                    conceptTitle={entry.title}
                    outline={entry.outline}
                    billing={billing}
                    viewer={viewer}
                  />
                ) : (
                  <>
                    {/* Hinglish (Hindi + English) Classroom Explainer Box */}
                    <LearningHinglishBox slug={entry.slug} />

                    {/* Professor's Interactive Animated Flowchart Simulator */}
                    <LearningInteractiveFlowchart
                      slug={entry.slug}
                      title={entry.title}
                      outline={entry.outline}
                    />

                    {/* Structured Plain-English Breakdown */}
                    {entry.explanationMd ? (
                      <LearningMarkdown content={entry.explanationMd} />
                    ) : null}

                    {/* Highlighted Key Takeaway */}
                    {entry.keyTakeaway ? (
                      <div className="mt-8 border border-border-strong bg-card p-5">
                        <p className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-foreground">
                          <Lightbulb className="size-3.5 text-warning" aria-hidden="true" />
                          Key Takeaway
                        </p>
                        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                          {entry.keyTakeaway}
                        </p>
                      </div>
                    ) : null}

                    {/* Interview Questions & Model Answers */}
                    <LearningInterviewPrep slug={entry.slug} />

                    {/* References & Further Reading */}
                    {entry.resources.length > 0 ? (
                      <div className="mt-8 border-t border-border pt-6">
                        <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground">
                          References &amp; Further Reading
                        </h2>
                        <ul className="mt-3 flex flex-col gap-2">
                          {entry.resources.map((res) => (
                            <li key={res.url}>
                              <a
                                href={res.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex max-w-full items-center gap-1.5 text-sm text-ink-muted underline-offset-4 transition-colors hover:text-foreground hover:underline"
                              >
                                <span className="min-w-0 [overflow-wrap:anywhere]">{res.label || res.url}</span>
                                <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
                              </a>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </>
                )}
              </div>

              {/* Previous / Next Day Navigation */}
              {prev || next ? (
                <nav
                  aria-label="Adjacent learning entries"
                  className="grid grid-cols-1 gap-4 border-t border-border pt-6 sm:grid-cols-2"
                >
                  {prev ? (
                    <Link
                      href={`/learning/${prev.slug}`}
                      className="group flex min-w-0 flex-col border border-border bg-card p-4 transition-colors hover:border-foreground/50"
                    >
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
                        <ArrowLeft className="size-3" aria-hidden="true" />
                        Day {String(prev.dayNumber).padStart(2, "0")}
                      </span>
                      <span className="mt-1 break-words font-heading text-sm font-semibold uppercase text-foreground group-hover:text-brand-600 dark:group-hover:text-brand-300">
                        {prev.title}
                      </span>
                    </Link>
                  ) : (
                    <div className="hidden sm:block" />
                  )}
                  {next ? (
                    <Link
                      href={`/learning/${next.slug}`}
                      className="group flex min-w-0 flex-col items-end border border-border bg-card p-4 text-right transition-colors hover:border-foreground/50"
                    >
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
                        Day {String(next.dayNumber).padStart(2, "0")}
                        <ArrowRight className="size-3" aria-hidden="true" />
                      </span>
                      <span className="mt-1 break-words font-heading text-sm font-semibold uppercase text-foreground group-hover:text-brand-600 dark:group-hover:text-brand-300">
                        {next.title}
                      </span>
                    </Link>
                  ) : null}
                </nav>
              ) : null}
            </div>

            {/* RIGHT STICKY TEACHING RAIL — Lesson Outline + Cheat Sheet + Concept Check */}
            <aside className="branded-scrollbar flex min-w-0 flex-col gap-5 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto">
              {/* 1. Lesson Snapshot & Analogy Cheat-Sheet */}
              <div className="border border-border bg-card">
                <div className="flex items-center justify-between border-b border-border bg-bg-subtle px-4 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em]">
                  <span className="inline-flex items-center gap-1.5 text-foreground">
                    <BookOpen className="size-3.5 text-brand-600 dark:text-brand-300" aria-hidden="true" />
                    Lesson Briefing
                  </span>
                  <span className="tabular-nums text-ink-faint">
                    DAY {String(entry.dayNumber).padStart(2, "0")}
                  </span>
                </div>

                {/* Telemetry Grid */}
                <div className="grid grid-cols-2 gap-px border-b border-border bg-border font-mono">
                  <div className="bg-card px-3.5 py-2.5">
                    <p className="text-[9px] uppercase tracking-[0.12em] text-ink-faint">
                      Topic
                    </p>
                    <p className="mt-0.5 truncate text-xs font-semibold text-foreground">
                      {entry.topic}
                    </p>
                  </div>
                  <div className="bg-card px-3.5 py-2.5">
                    <p className="text-[9px] uppercase tracking-[0.12em] text-ink-faint">
                      Study Time
                    </p>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-foreground">
                      <Clock className="size-3 text-ink-faint" aria-hidden="true" />
                      {entry.timeSpentMins ? `${entry.timeSpentMins} MIN` : "3 MIN"}
                    </p>
                  </div>
                  <div className="col-span-2 bg-card px-3.5 py-2">
                    <p className="text-[9px] uppercase tracking-[0.12em] text-ink-faint">
                      Level: <span className="text-foreground">{CONFIDENCE_LABEL[entry.confidence]}</span>
                    </p>
                  </div>
                </div>

                {/* Real-World Mental Model Analogy */}
                {mentalModel ? (
                  <div className="border-b border-border bg-bg-subtle/40 p-4">
                    <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-warning">
                      Mental Model // {mentalModel.analogyTitle}
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                      {mentalModel.analogyText}
                    </p>
                  </div>
                ) : null}

                {/* Concept Tags */}
                {entry.tags.length > 0 ? (
                  <div className="p-4">
                    <p className="mb-2 font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
                      Key Concepts
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {entry.tags.map((tag) => (
                        <span
                          key={tag}
                          className="border border-border bg-bg-subtle px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-ink-muted"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>

              {/* 2. Clickable Lesson Roadmap / Table of Contents */}
              {entry.outline.length > 0 ? (
                <div className="border border-border bg-card">
                  <div className="flex items-center gap-1.5 border-b border-border bg-bg-subtle px-4 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground">
                    <ListOrdered className="size-3.5 text-ink-muted" aria-hidden="true" />
                    <span>Lesson Roadmap</span>
                  </div>
                  <ol className="divide-y divide-border/70">
                    {!entry.isLocked && hasClassroomExtras ? (
                      <li>
                        <a
                          href="#hinglish-explainer"
                          className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-medium text-brand-600 transition-colors hover:bg-bg-subtle dark:text-brand-300"
                        >
                          <span className="font-mono text-[10px] font-semibold uppercase text-ink-faint">
                            HI
                          </span>
                          <span className="leading-snug">Hinglish Explainer (Hindi + English)</span>
                        </a>
                      </li>
                    ) : null}
                    {entry.outline.map((heading, idx) => (
                      <li key={heading}>
                        {entry.isLocked ? (
                          <div className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs text-ink-muted">
                            <span className="flex items-center gap-2">
                              <span className="font-mono text-[10px] font-semibold tabular-nums text-ink-faint">
                                {String(idx + 1).padStart(2, "0")}
                              </span>
                              <span>{heading}</span>
                            </span>
                            <Lock className="size-3 shrink-0 text-warning" aria-hidden="true" />
                          </div>
                        ) : (
                          <a
                            href={`#${headingAnchorId(idx)}`}
                            className="flex items-center gap-2.5 px-4 py-2.5 text-xs text-ink-muted transition-colors hover:bg-bg-subtle hover:text-foreground"
                          >
                            <span className="font-mono text-[10px] font-semibold tabular-nums text-ink-faint">
                              {String(idx + 1).padStart(2, "0")}
                            </span>
                            <span className="leading-snug">{heading}</span>
                          </a>
                        )}
                      </li>
                    ))}
                    {hasClassroomExtras ? (
                      <li>
                        {entry.isLocked ? (
                          <div className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs text-ink-muted">
                            <span className="flex items-center gap-2">
                              <span className="font-mono text-[10px] font-semibold uppercase text-warning">
                                QA
                              </span>
                              <span>Interview Questions &amp; Model Answers</span>
                            </span>
                            <Lock className="size-3 shrink-0 text-warning" aria-hidden="true" />
                          </div>
                        ) : (
                          <a
                            href="#interview-questions"
                            className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-medium text-warning transition-colors hover:bg-bg-subtle"
                          >
                            <span className="font-mono text-[10px] font-semibold uppercase">
                              QA
                            </span>
                            <span className="leading-snug">
                              Interview Questions &amp; Model Answers
                            </span>
                          </a>
                        )}
                      </li>
                    ) : null}
                  </ol>
                </div>
              ) : null}

              {/* 3. Classroom Concept Check (3-Question Quiz — No AI Chat!) */}
              {!entry.isLocked && lessonQuiz.length > 0 ? (
                <LearningQuickQuiz
                  entryId={entry.id}
                  quiz={lessonQuiz}
                  initialRead={entry.isRead}
                  canTrackProgress={canTrackProgress}
                />
              ) : null}
            </aside>
          </div>
        </div>
      </article>
      <LearningMicroFooter />
    </>
  );
}
