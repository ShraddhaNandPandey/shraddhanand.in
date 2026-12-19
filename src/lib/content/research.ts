import type { ResearchEntry, ResearchStatus } from "./types";

/**
 * Research — the single initial research entry from the Fact Freeze (v2 §3.4).
 * Presented as INDEPENDENT RESEARCH, never as a peer-reviewed publication.
 * Abstract, methodology detail, charts and the desired publication-status
 * label are pending owner supply (PH-07) — no experimental results are
 * invented.
 */

export const RESEARCH_STATUSES: ResearchStatus[] = [
  "Idea",
  "In Progress",
  "Completed",
  "Published",
];

export const RESEARCH_CATEGORIES = [
  "Large Language Models",
  "RAG",
  "OCR",
  "Document AI",
  "Computer Vision",
  "Pattern Recognition",
  "Model Evaluation",
  "AI Infrastructure",
] as const;

export const RESEARCH: ResearchEntry[] = [
  {
    slug: "spectral-matching",
    title: "Pattern Recognition-Based Approach for Spectral Matching",
    areas: [
      "Artificial DNA computing",
      "Symbolic sequence encoding",
      "Hyperspectral data",
      "AVD",
      "PVD",
      "SAM",
      "STR-based pattern matching",
      "Material sample comparisons",
    ],
    summary:
      "Independent research exploring a pattern recognition-based approach for spectral matching — combining artificial DNA computing concepts, symbolic sequence encoding and STR-based pattern matching on hyperspectral data for material sample comparisons.",
    publicationLabel: "Independent Research",
    categories: ["Pattern Recognition"],
    cover: "spectrum",
    detail: {
      overview: [
        "This is independent research — not a peer-reviewed publication. It explores a pattern recognition-based approach for spectral matching on hyperspectral data.",
        "The work draws on artificial DNA computing concepts and symbolic sequence encoding, applying AVD, PVD and SAM techniques with STR-based pattern matching to compare material samples.",
      ],
      objectives: {
        text: "Detailed research objectives are pending owner supply (PH-07).",
        pending: true,
      },
      methodology: {
        text: "Detailed methodology documentation is pending owner supply (PH-07). The areas of work listed above are stated verbatim from the Fact Freeze.",
        pending: true,
      },
      results: {
        text: "No experimental results are published. Publication of results requires owner-approved material (PH-07).",
        pending: true,
      },
      limitations: {
        text: "As independent research, this work has not undergone peer review. Experimental scope, datasets and evaluation detail are not published here.",
        pending: true,
      },
    },
  },
];

export function getResearch(slug: string): ResearchEntry | undefined {
  return RESEARCH.find((entry) => entry.slug === slug);
}
