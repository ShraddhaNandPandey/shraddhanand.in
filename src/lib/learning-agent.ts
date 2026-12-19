import type { LearningQuizItem, PublicLearningEntry } from "@/lib/learning-types";

export type ParsedSection = {
  heading: string;
  body: string;
  codeBlocks: { lang: string; code: string }[];
};

const STOPWORDS = new Set([
  "the", "is", "are", "was", "were", "a", "an", "and", "or", "to", "of", "in",
  "on", "for", "with", "how", "what", "why", "when", "does", "do", "can", "it",
  "this", "that", "these", "those", "you", "your", "me", "my", "we", "our", "be",
  "from", "about", "into", "by", "at", "as", "if", "not", "no", "so", "but",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w));
}

export function parseMarkdownSections(md: string): ParsedSection[] {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const sections: ParsedSection[] = [];
  let current: ParsedSection = { heading: "Overview", body: "", codeBlocks: [] };
  let inCode = false;
  let codeLang = "";
  let codeLines: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("```")) {
      if (!inCode) {
        inCode = true;
        codeLang = trimmed.slice(3).trim() || "code";
        codeLines = [];
      } else {
        inCode = false;
        current.codeBlocks.push({ lang: codeLang, code: codeLines.join("\n") });
      }
      continue;
    }

    if (inCode) {
      codeLines.push(line);
      continue;
    }

    if (trimmed.startsWith("## ") || trimmed.startsWith("### ")) {
      if (current.body.trim() || current.codeBlocks.length > 0) {
        sections.push({
          ...current,
          body: current.body.trim(),
        });
      }
      current = {
        heading: trimmed.replace(/^#{2,3}\s+/, "").replace(/[`*_]/g, "").trim(),
        body: "",
        codeBlocks: [],
      };
      continue;
    }

    if (trimmed) {
      current.body += (current.body ? "\n" : "") + trimmed;
    }
  }

  if (current.body.trim() || current.codeBlocks.length > 0) {
    sections.push({ ...current, body: current.body.trim() });
  }

  return sections;
}

/**
 * Returns the lesson's authored quiz items if present, or synthesizes a
 * deterministic ₹0-cost comprehension check from the lesson's own structure.
 */
export function resolveLessonQuiz(entry: PublicLearningEntry): LearningQuizItem[] {
  if (entry.quiz.length > 0) return entry.quiz;

  const fallback: LearningQuizItem[] = [
    {
      question: `In one sentence, what is the core idea of "${entry.title}"?`,
      options: [
        entry.summary,
        "It replaces the need for databases and backend APIs completely.",
        "It only applies to static HTML websites with zero backend logic.",
      ],
      answerIndex: 0,
      explanation: entry.keyTakeaway || entry.summary,
    },
  ];

  if (entry.keyTakeaway) {
    fallback.push({
      question: "Which engineering rule should you remember from today's breakdown?",
      options: [
        "Skip verification and rely purely on client-side checks.",
        entry.keyTakeaway,
        "Ignore retries and handle only happy-path requests.",
      ],
      answerIndex: 1,
      explanation: `Key Takeaway: ${entry.keyTakeaway}`,
    });
  }

  return fallback;
}

export type StudyAgentReply = {
  text: string;
  citation?: string;
  codeSnippet?: { lang: string; code: string };
  link?: { label: string; href: string };
  toolAction?: "mark_read" | "bookmark" | "open_quiz";
};

/**
 * 100% local, ₹0-cost Study Agent responder grounded strictly in the current lesson.
 * Supports natural tool commands (mark read, bookmark, quiz me) + section retrieval.
 */
export function answerStudyQuestion({
  entry,
  question,
  prev,
  next,
}: {
  entry: PublicLearningEntry;
  question: string;
  prev: { slug: string; title: string; dayNumber: number } | null;
  next: { slug: string; title: string; dayNumber: number } | null;
}): StudyAgentReply {
  const q = question.trim();
  const lower = q.toLowerCase();
  const sections = entry.explanationMd ? parseMarkdownSections(entry.explanationMd) : [];
  const allCode = sections.flatMap((s) =>
    s.codeBlocks.map((cb) => ({ ...cb, section: s.heading }))
  );

  // 1. Agent Tool Actions
  if (/(mark\s*(as\s*)?read|completed|finish(ed)?\s*(reading|lesson|note))/i.test(lower)) {
    return {
      text: `Executing tool: marking Day ${String(entry.dayNumber).padStart(2, "0")} ("${entry.title}") as completed in your learning log.`,
      toolAction: "mark_read",
    };
  }

  if (/(bookmark|save\s*(this|note|lesson|for\s*later))/i.test(lower)) {
    return {
      text: `Executing tool: bookmarking "${entry.title}" so you can filter it anytime under Saved in the top search bar.`,
      toolAction: "bookmark",
    };
  }

  if (/(quiz\s*me|test\s*me|practice\s*question|mcq)/i.test(lower)) {
    return {
      text: "Switching to Quiz Mode — let's test your understanding of this concept!",
      toolAction: "open_quiz",
    };
  }

  // 2. Quick-Action Intents
  if (/(10\s*sec|tldr|tl;dr|simpler|simple|eli5|short\s*summary|quick\s*summary)/i.test(lower)) {
    const takeaway = entry.keyTakeaway ? `\n\nRule to remember: ${entry.keyTakeaway}` : "";
    return {
      text: `In 10 seconds:\n${entry.summary}${takeaway}`,
      citation: "In Simple Words + Key Takeaway",
    };
  }

  if (/(code|snippet|example|implement|typescript|javascript|python|syntax)/i.test(lower)) {
    if (allCode.length > 0) {
      const first = allCode[0]!;
      return {
        text: `Here is the production pattern from the "${first.section}" section of this lesson:`,
        citation: first.section,
        codeSnippet: { lang: first.lang, code: first.code },
      };
    }
    return {
      text: `This note focuses on the mental model rather than a long code listing. Core idea: ${entry.summary}`,
      citation: "In Simple Words",
    };
  }

  if (/(takeaway|remember|trap|mistake|rule|summary)/i.test(lower)) {
    const reply = entry.keyTakeaway
      ? `Core Takeaway:\n${entry.keyTakeaway}`
      : `Core Summary:\n${entry.summary}`;
    return {
      text: reply,
      citation: "Key Takeaway",
    };
  }

  if (/(what.*next|read\s*next|next\s*(note|lesson|concept)|recommend)/i.test(lower)) {
    const target = next ?? prev;
    if (target) {
      return {
        text: `Next up in your library: Day ${String(target.dayNumber).padStart(2, "0")} — "${target.title}".`,
        citation: "Learning Roadmap",
        link: {
          label: `Open Day ${String(target.dayNumber).padStart(2, "0")} ↗`,
          href: `/learning/${target.slug}`,
        },
      };
    }
    return {
      text: "You're caught up with the latest concept in the library! Take the Quiz Me tab to lock it in.",
      citation: "Learning Roadmap",
    };
  }

  // 3. Local Grounded Section Retrieval (TF-IDF-style keyword scoring)
  const qTokens = tokenize(q);
  if (qTokens.length > 0 && sections.length > 0) {
    let bestSection: ParsedSection | null = null;
    let bestScore = 0;

    for (const sec of sections) {
      const headingTokens = new Set(tokenize(sec.heading));
      const bodyLower = sec.body.toLowerCase();
      let score = 0;
      for (const tok of qTokens) {
        if (headingTokens.has(tok)) score += 3;
        if (bodyLower.includes(tok)) score += 1.5;
      }
      if (score > bestScore) {
        bestScore = score;
        bestSection = sec;
      }
    }

    if (bestSection && bestScore > 0) {
      const cleaned = bestSection.body
        .replace(/\*\*([^*]+)\*\*/g, "$1")
        .replace(/^[-*]\s+/gm, "• ")
        .replace(/^>\s+/gm, "")
        .slice(0, 520);
      return {
        text: cleaned + (bestSection.body.length > 520 ? "…" : ""),
        citation: `Section: ${bestSection.heading}`,
        codeSnippet: bestSection.codeBlocks[0],
      };
    }
  }

  // 4. Clean grounded fallback
  const outlineList =
    entry.outline.length > 0
      ? `\n\nThis note covers: ${entry.outline.join(" · ")}. Try asking about any of those sections, or say "quiz me" or "show code".`
      : "";

  return {
    text: `${entry.summary}${outlineList}`,
    citation: "Grounded in Current Lesson",
  };
}
