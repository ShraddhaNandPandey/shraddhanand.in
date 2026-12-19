"use client";

import { Eye, Loader2, PenLine, Save, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { LearningMarkdown } from "@/components/public/LearningMarkdown";
import { Button } from "@/components/ui/button";
import {
  LEARNING_TOPICS,
  type LearningAccessTier,
  type LearningConfidence,
  type LearningEntryRecord,
  type LearningPublicationStatus,
  type LearningQuizItem,
} from "@/lib/learning-types";
import {
  deleteLearningEntryAction,
  saveLearningEntryAction,
} from "@/server/actions/learning";

function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function LearningForm({ initial }: { initial?: LearningEntryRecord }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [previewMode, setPreviewMode] = useState(false);

  const [date, setDate] = useState(initial?.date ?? todayIso());
  const [title, setTitle] = useState(initial?.title ?? "");
  const [topic, setTopic] = useState(initial?.topic ?? LEARNING_TOPICS[0]);
  const [summary, setSummary] = useState(initial?.summary ?? "");
  const [explanationMd, setExplanationMd] = useState(initial?.explanationMd ?? "");
  const [keyTakeaway, setKeyTakeaway] = useState(initial?.keyTakeaway ?? "");
  const [tagsRaw, setTagsRaw] = useState(initial?.tags.join(", ") ?? "");
  const [resourcesRaw, setResourcesRaw] = useState(
    initial?.resources.map((r) => `${r.label} | ${r.url}`).join("\n") ?? ""
  );
  const [quizRaw, setQuizRaw] = useState(
    initial?.quiz && initial.quiz.length > 0 ? JSON.stringify(initial.quiz, null, 2) : ""
  );
  const [timeSpentMins, setTimeSpentMins] = useState(
    initial?.timeSpentMins ? String(initial.timeSpentMins) : ""
  );
  const [confidence, setConfidence] = useState<LearningConfidence>(
    initial?.confidence ?? "understood"
  );
  const [accessTier, setAccessTier] = useState<LearningAccessTier>(
    initial?.accessTier ?? "free"
  );
  const [publicationStatus, setPublicationStatus] = useState<LearningPublicationStatus>(
    initial?.publicationStatus ?? "published"
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const tags = tagsRaw
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const resources = resourcesRaw
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [labelPart, urlPart] = line.split("|").map((s) => s.trim());
        if (urlPart) return { label: labelPart || urlPart, url: urlPart };
        return { label: line, url: line };
      })
      .filter((r) => r.url.startsWith("http://") || r.url.startsWith("https://"));

    const mins = timeSpentMins.trim() ? Number(timeSpentMins.trim()) : null;

    let quiz: LearningQuizItem[] = [];
    if (quizRaw.trim()) {
      try {
        const parsed = JSON.parse(quizRaw) as LearningQuizItem[];
        if (!Array.isArray(parsed)) {
          toast.error("Quiz JSON must be an array of question objects.");
          return;
        }
        quiz = parsed;
      } catch {
        toast.error("Invalid Quiz JSON syntax. Fix or clear the Quiz field.");
        return;
      }
    }

    startTransition(async () => {
      const res = await saveLearningEntryAction({
        id: initial?.id,
        date,
        title,
        topic,
        summary,
        explanationMd,
        keyTakeaway,
        tags,
        resources,
        quiz,
        timeSpentMins: mins && Number.isFinite(mins) ? mins : null,
        confidence,
        accessTier,
        publicationStatus,
      });

      if (!res.ok) {
        toast.error(res.error ?? "Could not save entry.");
        return;
      }

      toast.success(initial ? "Learning note updated." : "Daily learning note published!");
      router.push("/admin/learning");
      router.refresh();
    });
  };

  const handleDelete = () => {
    if (!initial?.id) return;
    if (!window.confirm("Delete this learning entry? You can't undo this from the list.")) return;
    startTransition(async () => {
      const res = await deleteLearningEntryAction(initial.id);
      if (!res.ok) {
        toast.error(res.error ?? "Delete failed.");
        return;
      }
      toast.success("Learning entry deleted.");
      router.push("/admin/learning");
      router.refresh();
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <div className="grid gap-4 border border-border bg-card p-5 sm:grid-cols-2 xl:grid-cols-4">
        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
            Date *
          </span>
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="h-10 w-full min-w-0 border border-input bg-background px-3 font-mono text-xs text-foreground outline-none focus-visible:border-foreground"
          />
        </label>

        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
            Topic *
          </span>
          <select
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="h-10 w-full min-w-0 border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:border-foreground"
          >
            {LEARNING_TOPICS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>

        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
            Mastery Level
          </span>
          <select
            value={confidence}
            onChange={(e) => setConfidence(e.target.value as LearningConfidence)}
            className="h-10 w-full min-w-0 border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:border-foreground"
          >
            <option value="exploring">Exploring</option>
            <option value="understood">Understood</option>
            <option value="applied">Applied in Code</option>
          </select>
        </label>

        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
            Study Time (mins)
          </span>
          <input
            type="number"
            min={1}
            max={1440}
            value={timeSpentMins}
            onChange={(e) => setTimeSpentMins(e.target.value)}
            placeholder="e.g. 45"
            className="h-10 w-full min-w-0 border border-input bg-background px-3 font-mono text-xs text-foreground outline-none focus-visible:border-foreground"
          />
        </label>
      </div>

      {/* Main Content Card */}
      <div className="flex flex-col gap-5 border border-border bg-card p-5 sm:p-6">
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
            Concept Title *
          </span>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. How Hybrid Search Combines BM25 + Vector Embeddings"
            className="h-11 border border-input bg-background px-3.5 text-sm font-medium text-foreground outline-none focus-visible:border-foreground"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
            In Simple Words (Always-Public 1-Sentence Teaser) *
          </span>
          <textarea
            required
            rows={2}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Explain the concept in 1 clear sentence anyone can understand — also used as the public preview if gated."
            className="border border-input bg-background p-3 text-sm leading-relaxed text-foreground outline-none focus-visible:border-foreground"
          />
        </label>

        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
              Full Explanation (Markdown — Your Own Words) *
            </span>
            <button
              type="button"
              onClick={() => setPreviewMode((p) => !p)}
              className="inline-flex shrink-0 items-center gap-1.5 border border-border bg-bg-subtle px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-foreground hover:border-foreground"
            >
              {previewMode ? (
                <>
                  <PenLine className="size-3" aria-hidden="true" />
                  Edit
                </>
              ) : (
                <>
                  <Eye className="size-3" aria-hidden="true" />
                  Preview
                </>
              )}
            </button>
          </div>

          {previewMode ? (
            <div className="min-h-[240px] overflow-x-auto break-words border border-border bg-background p-5">
              {explanationMd.trim() ? (
                <LearningMarkdown content={explanationMd} />
              ) : (
                <p className="text-sm text-ink-faint">Nothing to preview yet.</p>
              )}
            </div>
          ) : (
            <textarea
              required
              rows={11}
              value={explanationMd}
              onChange={(e) => setExplanationMd(e.target.value)}
              placeholder={`## Why it matters\nWrite it simply like explaining to a friend...\n\n- Bullet points\n- **Bold** key ideas\n- \`code\` snippets`}
              className="border border-input bg-background p-3.5 font-mono text-xs leading-relaxed text-foreground outline-none focus-visible:border-foreground"
            />
          )}
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
            Key Takeaway (Optional Highlight Box)
          </span>
          <input
            type="text"
            value={keyTakeaway}
            onChange={(e) => setKeyTakeaway(e.target.value)}
            placeholder="The 1 thing to remember forever from today's study."
            className="h-10 border border-input bg-background px-3.5 text-sm text-foreground outline-none focus-visible:border-foreground"
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
              Tags (comma separated)
            </span>
            <input
              type="text"
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              placeholder="RAG, BM25, ChromaDB, Python"
              className="h-10 border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:border-foreground"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
              References (one per line: Label | https://...)
            </span>
            <textarea
              rows={2}
              value={resourcesRaw}
              onChange={(e) => setResourcesRaw(e.target.value)}
              placeholder="Paper / Docs | https://..."
              className="border border-input bg-background p-2.5 font-mono text-xs text-foreground outline-none focus-visible:border-foreground"
            />
          </label>
        </div>

        {/* Optional Zero-Cost Study Agent Quiz JSON */}
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
              Study Agent Quiz JSON (Optional — auto-generated if empty)
            </span>
            <button
              type="button"
              onClick={() =>
                setQuizRaw(
                  JSON.stringify(
                    [
                      {
                        question: "What is the main advantage of this concept?",
                        options: ["Option A", "Correct Option B", "Option C"],
                        answerIndex: 1,
                        explanation: "Short explanation shown right after the learner clicks.",
                      },
                    ],
                    null,
                    2
                  )
                )
              }
              className="shrink-0 border border-border bg-bg-subtle px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-ink-muted hover:border-foreground hover:text-foreground"
            >
              Insert Template
            </button>
          </div>
          <textarea
            rows={4}
            value={quizRaw}
            onChange={(e) => setQuizRaw(e.target.value)}
            placeholder='[{"question":"...","options":["A","B","C"],"answerIndex":1,"explanation":"..."}]'
            className="border border-input bg-background p-2.5 font-mono text-xs text-foreground outline-none focus-visible:border-foreground"
          />
        </div>
      </div>

      {/* Publishing & Monetization Controls */}
      <div className="flex flex-wrap items-end justify-between gap-4 border border-border bg-bg-subtle p-5">
        <div className="flex flex-wrap gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
              Access Tier (Paywall Gate)
            </span>
            <select
              value={accessTier}
              onChange={(e) => setAccessTier(e.target.value as LearningAccessTier)}
              className="h-10 border border-input bg-card px-3 font-mono text-xs text-foreground outline-none focus-visible:border-foreground"
            >
              <option value="free">Free (Public)</option>
              <option value="subscriber">Subscriber Only (Pro Gate)</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
              Publication Status
            </span>
            <select
              value={publicationStatus}
              onChange={(e) =>
                setPublicationStatus(e.target.value as LearningPublicationStatus)
              }
              className="h-10 border border-input bg-card px-3 font-mono text-xs text-foreground outline-none focus-visible:border-foreground"
            >
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {initial ? (
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={handleDelete}
              className="h-10 rounded-none border-error/40 text-error hover:bg-error-tint"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              Delete
            </Button>
          ) : null}
          <Button
            type="submit"
            disabled={isPending}
            className="h-10 rounded-none px-6 font-mono text-xs uppercase tracking-[0.12em]"
          >
            {isPending ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="size-3.5" aria-hidden="true" />
            )}
            {initial ? "Save changes" : "Publish note"}
          </Button>
        </div>
      </div>
    </form>
  );
}
