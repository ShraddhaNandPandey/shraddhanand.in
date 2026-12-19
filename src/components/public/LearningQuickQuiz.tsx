"use client";

import { Check, CheckCircle2, GraduationCap, Loader2, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { LearningQuizItem } from "@/lib/learning-types";
import { cn } from "@/lib/utils";

/**
 * LearningQuickQuiz — Professor's 3-question interactive mastery check in the
 * right teaching rail (zero AI chat, zero API keys, instant classroom feedback).
 */
export function LearningQuickQuiz({
  entryId,
  quiz,
  initialRead,
  canTrackProgress,
}: {
  entryId: string;
  quiz: LearningQuizItem[];
  initialRead: boolean;
  canTrackProgress: boolean;
}) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [saving, setSaving] = useState(false);
  const [markedDone, setMarkedDone] = useState(initialRead);

  if (quiz.length === 0) return null;

  const answeredCount = Object.keys(answers).length;
  const correctCount = quiz.reduce(
    (acc, q, idx) => (answers[idx] === q.answerIndex ? acc + 1 : acc),
    0
  );
  const allAnswered = answeredCount === quiz.length;

  const markComplete = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/learning/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entryId, isRead: true }),
      });
      if (res.ok) {
        setMarkedDone(true);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border bg-bg-subtle px-4 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em]">
        <span className="inline-flex items-center gap-1.5 text-foreground">
          <GraduationCap className="size-3.5 text-success" aria-hidden="true" />
          Concept Check
        </span>
        <span className="tabular-nums text-ink-faint">
          {allAnswered ? `${correctCount}/${quiz.length}` : `${quiz.length} Qs`}
        </span>
      </div>

      <div className="flex flex-col gap-4 p-4">
        {quiz.map((item, qIdx) => {
          const picked = answers[qIdx];
          const isAnswered = picked !== undefined;
          const isCorrect = picked === item.answerIndex;

          return (
            <div key={qIdx} className="border-b border-border/70 pb-4 last:border-b-0 last:pb-0">
              <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
                Q{String(qIdx + 1).padStart(2, "0")}
              </p>
              <p className="mt-1 text-xs font-medium leading-snug text-foreground">
                {item.question}
              </p>

              <div className="mt-2.5 flex flex-col gap-1.5">
                {item.options.map((opt, optIdx) => {
                  const selected = picked === optIdx;
                  const rightOption = optIdx === item.answerIndex;

                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() =>
                        setAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                      }
                      className={cn(
                        "flex items-start justify-between gap-2 border px-2.5 py-2 text-left text-[11px] leading-snug transition-colors",
                        !isAnswered &&
                          "border-border bg-background text-ink-muted hover:border-foreground hover:text-foreground",
                        isAnswered &&
                          rightOption &&
                          "border-success/50 bg-success-tint font-medium text-foreground",
                        isAnswered &&
                          selected &&
                          !rightOption &&
                          "border-error/50 bg-error/10 text-error",
                        isAnswered &&
                          !selected &&
                          !rightOption &&
                          "border-border/50 bg-background/60 text-ink-faint"
                      )}
                    >
                      <span>{opt}</span>
                      {isAnswered && rightOption ? (
                        <CheckCircle2
                          className="mt-0.5 size-3.5 shrink-0 text-success"
                          aria-hidden="true"
                        />
                      ) : null}
                      {isAnswered && selected && !rightOption ? (
                        <XCircle
                          className="mt-0.5 size-3.5 shrink-0 text-error"
                          aria-hidden="true"
                        />
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {isAnswered ? (
                <p
                  className={cn(
                    "mt-2 border-l-2 pl-2.5 text-[11px] leading-relaxed text-ink-muted",
                    isCorrect ? "border-success" : "border-warning"
                  )}
                >
                  {item.explanation}
                </p>
              ) : null}
            </div>
          );
        })}

        {allAnswered ? (
          <div className="flex items-center justify-between gap-2 border border-border-strong bg-bg-subtle px-3 py-2.5">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-foreground">
              Score: {correctCount}/{quiz.length}
            </span>
            {canTrackProgress && !markedDone ? (
              <button
                type="button"
                disabled={saving}
                onClick={markComplete}
                className="inline-flex h-7 items-center gap-1 border border-foreground bg-foreground px-2.5 font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-background transition-colors hover:bg-transparent hover:text-foreground disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="size-3" aria-hidden="true" />
                )}
                <span>Mark Read</span>
              </button>
            ) : markedDone ? (
              <span className="inline-flex items-center gap-1 font-mono text-[9px] font-semibold uppercase text-success">
                <Check className="size-3" aria-hidden="true" />
                Completed
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
