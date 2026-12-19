import type { Activity, Education, Role } from "./types";

/**
 * Experience, education and activities — Fact Freeze verbatim (v2 §3.4).
 * Employment dates are never altered. No achievements, responsibilities or
 * performance metrics beyond the Fact Freeze bullets are added.
 * Activity descriptions (GDSC / Hackaut / Briztech) are owner-supplied
 * verbatim at the R2 final review (PH-04); dates and official names remain
 * pending and are therefore omitted.
 */

export const ROLES: Role[] = [
  {
    title: "Computer Engineer Apprentice",
    organization: "Mazagon Dock Shipbuilders Ltd.",
    location: "Mumbai",
    period: "March 2026 – Present",
    current: true,
    responsibilities: [
      "Developing a secure offline RAG-based AI system for enterprise document question answering.",
      "Designing end-to-end RAG architecture.",
      "Implementing document ingestion, chunking, embeddings, retrieval and local LLM generation.",
      "Using Docling, OCR, Nomic Embeddings, ChromaDB, BM25 and hybrid search.",
      "Working with Python, FastAPI, vLLM/Ollama and Docker.",
      "Improving ingestion performance through parallel processing, batching and concurrent embedding generation.",
    ],
    tags: ["Python", "FastAPI", "RAG", "Docling", "OCR", "ChromaDB", "Docker", "Ollama/vLLM"],
  },
  {
    title: "Support Associate",
    organization: "Tech Mahindra Ltd.",
    location: "Kolkata",
    period: "July 2025 – November 2025",
    responsibilities: [
      "Resolving client queries.",
      "Maintaining SLA compliance.",
      "Coordinating with internal teams.",
      "Troubleshooting incidents.",
      "Escalating issues when required.",
    ],
    tags: ["Client Support", "SLA Management", "Incident Handling"],
  },
  {
    title: "Project Management Intern",
    organization: "Wyreflow Technology",
    location: "Remote",
    period: "January 2025 – February 2025",
    responsibilities: [
      "Contributed to BNest website and HireMe360 application.",
      "UI/UX design.",
      "Wireframing.",
      "Requirements translation.",
      "Waterfall project methodology.",
      "Coordination with UI/UX team.",
    ],
    tags: ["UI/UX", "Wireframing", "Requirements", "Waterfall"],
  },
  {
    title: "Web Developer Intern",
    organization: "Infosys Springboard / Skill Hive Learning Nexus",
    location: "Remote",
    period: "December 2024 – February 2025",
    responsibilities: [
      "Worked as Scrum Master.",
      "Facilitated Agile ceremonies.",
      "Collaborated with cross-functional teams.",
      "Developed Instructor Management System.",
      "Implemented CRUD operations.",
    ],
    tags: ["Scrum", "Agile", "Web Development", "CRUD"],
  },
];

export const EDUCATION: Education[] = [
  {
    degree: "B.Tech in Information Technology",
    institution: "Maulana Abul Kalam Azad University of Technology",
    period: "2022–2025",
    score: "8.36",
    scoreLabel: "CGPA",
  },
  {
    degree: "Diploma in Computer Science & Engineering",
    institution: "Government Polytechnic Ranchi",
    board: "JUT",
    period: "2019–2022",
    score: "85.19%",
    scoreLabel: "Percentage",
  },
  {
    degree: "High School",
    institution: "Cambrian Public School",
    board: "CBSE",
    period: "2019",
    score: "84.33%",
    scoreLabel: "Percentage",
  },
];

export const ACTIVITIES: Activity[] = [
  {
    name: "GDSC",
    role: "UI/UX core team member",
  },
  {
    name: "Hackaut",
    role: "Volunteering and UI/UX activities",
  },
  {
    name: "Briztech",
    role: "Python and Machine Learning training",
  },
];
