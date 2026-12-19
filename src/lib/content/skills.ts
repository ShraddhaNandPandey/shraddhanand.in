import type { Service } from "./types";

/**
 * Skills — grouped EXACTLY as the Fact Freeze (v2 §3.4). Never add
 * proficiency percentages. This grouping drives the About page, the
 * Experience page and the Resume page.
 */
export const SKILL_GROUPS: { name: string; skills: readonly string[] }[] = [
  {
    name: "Programming",
    skills: ["Java", "Python", "JavaScript", "HTML", "CSS"],
  },
  {
    name: "AI / Generative AI",
    skills: [
      "Core AI and GenAI concepts",
      "Machine Learning fundamentals",
      "LLMs",
      "RAG",
      "Embeddings",
      "Semantic Search",
      "Hybrid Search",
      "BM25",
      "Prompt Engineering",
      "Document AI",
      "OCR",
    ],
  },
  {
    name: "AI Tools",
    skills: ["Ollama", "Hugging Face", "ChromaDB", "Docling", "Nomic Embeddings"],
  },
  {
    name: "Backend & Deployment",
    skills: ["FastAPI", "Docker", "Docker Compose", "Git", "GitHub", "Linux", "Windows", "VS Code"],
  },
  {
    name: "Frontend",
    skills: ["React", "Tailwind CSS"],
  },
  {
    name: "Database",
    skills: ["MySQL"],
  },
  {
    name: "Design",
    skills: ["Figma"],
  },
  {
    name: "Core Computer Science",
    skills: ["Operating Systems", "Computer Networks", "Data Structures and Algorithms", "DBMS"],
  },
  {
    name: "Soft Skills",
    skills: ["Communication", "Agile Methodology", "Requirements Gathering", "Project Coordination", "Leadership"],
  },
];

/**
 * Technical expertise — homepage capability grid (v2 §7.1D), derived
 * strictly from the Fact Freeze skill groups above.
 */
export const EXPERTISE_AREAS: {
  name: string;
  description: string;
  tools: string[];
}[] = [
  {
    name: "Generative AI & LLMs",
    description:
      "Building applications on top of local and hosted LLMs — from prompt engineering to full generation pipelines.",
    tools: ["LLMs", "Ollama", "vLLM", "Hugging Face", "Prompt Engineering"],
  },
  {
    name: "RAG & Search",
    description:
      "End-to-end retrieval-augmented generation: embeddings, vector stores and hybrid semantic + keyword retrieval.",
    tools: ["RAG", "Embeddings", "ChromaDB", "BM25", "Hybrid Search"],
  },
  {
    name: "Document AI & OCR",
    description:
      "Turning real-world documents into queryable knowledge — ingestion, parsing and OCR for scanned material.",
    tools: ["Document AI", "Docling", "OCR"],
  },
  {
    name: "Backend & Full-Stack",
    description:
      "Python serving layers, containerised deployment and full-stack web applications with React and Next.js.",
    tools: ["Python", "FastAPI", "Docker", "React", "Next.js"],
  },
];

/**
 * Services — freelance presentation (Phase 2 authorization §11), grounded
 * exclusively in the owner's stated capabilities (Fact Freeze skills and
 * project work). No pricing, no clients, no testimonials — those render only
 * after verified content exists (PH-14/PH-15).
 */
export const SERVICES: Service[] = [
  {
    slug: "ai-rag-development",
    name: "AI & RAG Application Development",
    description:
      "Design and build of retrieval-augmented generation applications — document ingestion, chunking, embeddings, hybrid retrieval and LLM generation, including fully offline deployments for sensitive environments.",
    deliverables: [
      "End-to-end RAG architecture design",
      "Document ingestion and OCR pipelines",
      "Hybrid semantic + keyword retrieval",
      "Local LLM inference setups (Ollama/vLLM)",
    ],
    technologies: ["Python", "FastAPI", "Docling", "Nomic Embeddings", "ChromaDB", "BM25", "Ollama/vLLM", "Docker"],
  },
  {
    slug: "python-backend",
    name: "Python Backend Development",
    description:
      "Backend systems and APIs in Python with FastAPI — from data pipelines to containerised services that deploy reliably on Linux infrastructure.",
    deliverables: [
      "REST API design and implementation",
      "Data and document processing pipelines",
      "Docker / Docker Compose packaging",
      "Performance-focused ingestion and batching",
    ],
    technologies: ["Python", "FastAPI", "Docker", "Docker Compose", "Git", "Linux", "MySQL"],
  },
  {
    slug: "web-applications",
    name: "Web Application Development",
    description:
      "Custom web applications with React and Next.js — responsive frontends with Tailwind CSS, wired to practical backend systems.",
    deliverables: [
      "Responsive web application frontends",
      "Component-based UI with Tailwind CSS",
      "Full-stack wiring to APIs and databases",
      "E-commerce application builds",
    ],
    technologies: ["React", "Next.js", "Tailwind CSS", "JavaScript", "HTML", "CSS"],
  },
  {
    slug: "technical-consulting",
    name: "Technical Consulting",
    description:
      "Practical, evidence-based guidance on AI feasibility, RAG architecture, document intelligence workflows and project execution — grounded in hands-on system building.",
    deliverables: [
      "RAG and document AI feasibility assessment",
      "Architecture and tooling recommendations",
      "Requirements gathering and translation",
      "Project coordination support",
    ],
    technologies: ["RAG", "Document AI", "OCR", "Agile Methodology", "Requirements Gathering"],
  },
];
