export const LEARNING_TOPICS = [
  "AI & LLMs",
  "RAG & Search",
  "Automation",
  "Backend & APIs",
  "Frontend & UI",
  "System Design",
  "CS Fundamentals",
] as const;

export type LearningTopic = (typeof LEARNING_TOPICS)[number] | string;

export type LearningConfidence = "exploring" | "understood" | "applied";
export type LearningAccessTier = "free" | "subscriber";
export type LearningPublicationStatus = "draft" | "published" | "archived";

export type LearningResource = {
  label: string;
  url: string;
};

export type LearningQuizItem = {
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
};

export type LearningEntryRecord = {
  id: string;
  slug: string;
  date: string; // YYYY-MM-DD
  title: string;
  topic: string;
  summary: string;
  explanationMd: string;
  keyTakeaway: string | null;
  tags: string[];
  resources: LearningResource[];
  quiz: LearningQuizItem[];
  timeSpentMins: number | null;
  confidence: LearningConfidence;
  accessTier: LearningAccessTier;
  publicationStatus: LearningPublicationStatus;
  createdAt: string;
  updatedAt: string;
};

/**
 * Public-safe representation returned to client components.
 * When `isLocked` is true (subscriber-only entry viewed by a non-subscriber),
 * gated body fields are stripped on the server and never sent over the wire.
 */
export type PublicLearningEntry = {
  id: string;
  slug: string;
  dayNumber: number;
  date: string;
  title: string;
  topic: string;
  summary: string;
  explanationMd: string | null;
  keyTakeaway: string | null;
  /** Always-public section headings extracted server-side to preview Pro depth without leaking body */
  outline: string[];
  tags: string[];
  resources: LearningResource[];
  quiz: LearningQuizItem[];
  timeSpentMins: number | null;
  confidence: LearningConfidence;
  accessTier: LearningAccessTier;
  isLocked: boolean;
  isRead: boolean;
  isBookmarked: boolean;
};

export type LearningStats = {
  currentStreak: number;
  longestStreak: number;
  totalEntries: number;
  activeTopics: number;
  totalMinutes: number;
  /** Map of YYYY-MM-DD -> number of learning entries logged on that day */
  heatmap: Record<string, number>;
};
