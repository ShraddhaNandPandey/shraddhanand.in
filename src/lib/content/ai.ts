/**
 * Ask Shraddhanand AI — suggested questions (authorization §14, Master Prompt
 * §8.2). Every question is verified answerable from the published portfolio
 * content (Fact Freeze + CMS-managed rows). The admin AI module can override
 * this set (max 12); these are the seed defaults.
 */
export const SUGGESTED_QUESTIONS = [
  "What is Shraddhanand's professional background?",
  "What experience does he have with RAG systems?",
  "Which technologies does he work with?",
  "Tell me about the Vrundora project.",
  "What research has he explored?",
  "Is he currently open to job opportunities?",
  "Is he available for freelance projects?",
  "How can I contact him?",
] as const;
