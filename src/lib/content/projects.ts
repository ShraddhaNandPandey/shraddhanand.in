import type { Project, ProjectCategory } from "./types";

/**
 * Projects — the two initial projects from the Fact Freeze (v2 §3.4).
 * No other projects exist; all others arrive later via the Admin Panel.
 *
 * Enterprise RAG: presented at a high level with a confidentiality notice —
 * no internal documents, code, screenshots, identifiers, confidential
 * datasets or sensitive implementation details (PH-05, register §C).
 *
 * Vrundora: stack context only (PH-06, owner-confirmed verbatim at the R2
 * final review). The stack is DESCRIBED in the earlier specification; no
 * feature is verified as implemented and none is claimed here.
 */

export const PROJECT_CATEGORIES: ProjectCategory[] = [
  "AI & Machine Learning",
  "LLM & RAG",
  "Document Intelligence",
  "Full-Stack Development",
  "Web Applications",
  "Research & Experiments",
  "Freelance Projects",
  "Professional Projects",
];

export const PROJECTS: Project[] = [
  {
    slug: "enterprise-document-qa-rag",
    title: "Enterprise Document QA / RAG System",
    category: "Professional Projects",
    summary:
      "A secure offline RAG-based AI system for enterprise document question answering, developed as the flagship professional project at Mazagon Dock Shipbuilders Ltd.",
    technologies: [
      "Python",
      "FastAPI",
      "Docling",
      "OCR",
      "Nomic Embeddings",
      "ChromaDB",
      "BM25",
      "Hybrid Search",
      "vLLM/Ollama",
      "Docker",
    ],
    confidential: true,
    featured: true,
    cover: "documents",
    caseStudy: {
      overview: [
        "The Enterprise Document QA / RAG System is a secure, offline retrieval-augmented generation system for enterprise document question answering, developed at Mazagon Dock Shipbuilders Ltd., Mumbai.",
        "The system ingests enterprise documents, converts them into structured text, generates embeddings, and answers questions with a locally hosted LLM — combining semantic and keyword retrieval so answers stay grounded in the source documents. All processing happens offline inside the organisation's own environment.",
      ],
      problem: {
        heading: "Problem statement",
        paragraphs: [
          "Enterprises hold large volumes of operational and technical documents, and the people who need answers rarely have the time or the tooling to search them manually. Cloud-hosted AI services are not an option in a secure shipbuilding environment, where documents cannot leave the organisation's network.",
          "The problem: make document knowledge queryable through natural language, entirely offline, with answers that remain grounded in the organisation's own documents.",
        ],
      },
      objectives: {
        heading: "Objectives",
        paragraphs: [],
        bullets: [
          "Design an end-to-end RAG architecture that runs fully offline.",
          "Ingest heterogeneous enterprise documents reliably, including scanned material.",
          "Ground every answer in retrieved document content through hybrid retrieval.",
          "Keep document processing and generation inside the organisation's infrastructure.",
          "Improve ingestion throughput for large document sets.",
        ],
      },
      approach: {
        heading: "Approach",
        paragraphs: [
          "The pipeline covers the full RAG lifecycle: document ingestion with Docling and OCR, chunking, embedding generation with Nomic Embeddings, vector storage in ChromaDB, and hybrid retrieval that combines semantic search with BM25 keyword scoring. Generation runs on a locally hosted LLM served through vLLM/Ollama.",
          "The serving layer is built with Python and FastAPI and is packaged with Docker and Docker Compose. Ingestion performance is improved through parallel processing, batching and concurrent embedding generation.",
        ],
      },
      technology: [
        { area: "Language & serving", items: "Python, FastAPI" },
        { area: "Ingestion & OCR", items: "Docling, OCR" },
        { area: "Embeddings & vector store", items: "Nomic Embeddings, ChromaDB" },
        { area: "Retrieval", items: "BM25, semantic search, hybrid search" },
        { area: "LLM inference", items: "Ollama / vLLM (local)" },
        { area: "Deployment", items: "Docker, Docker Compose" },
      ],
      challenges: {
        heading: "Challenges and engineering decisions",
        paragraphs: [
          "Working fully offline removes the convenience of hosted APIs, so every stage of the pipeline — parsing, embedding, retrieval and generation — has to run on local infrastructure. Document parsing had to handle real-world enterprise material, including scanned documents that require OCR.",
          "Hybrid retrieval (semantic search plus BM25) was chosen so that both conceptual questions and exact-term lookups resolve reliably. Ingestion throughput was addressed with parallel processing, batching and concurrent embedding generation.",
        ],
      },
      results: {
        heading: "Results and limitations",
        paragraphs: [
          "The system is in active development as a professional engagement at Mazagon Dock Shipbuilders Ltd. (March 2026 – Present). Detailed outcomes, metrics and evaluation results are withheld for confidentiality.",
        ],
      },
    },
  },
  {
    slug: "vrundora",
    title: "Vrundora — Jewellery E-commerce Platform",
    category: "Web Applications",
    status: "Completed",
    summary:
      "A live luxury demi-fine and imitation jewellery e-commerce platform featuring artisan-crafted Marathi karigari collections, built with Next.js, Tailwind CSS, Prisma, Supabase/PostgreSQL, Zustand, and Vercel.",
    technologies: ["Next.js", "Tailwind CSS", "Prisma", "Supabase/PostgreSQL", "Zustand", "Vercel"],
    featured: true,
    cover: "gem",
    coverImage: "/images/projects/vrundora/hero.jpg",
    liveEmbedUrl: "https://www.vrundora.com/",
    gallery: [
      {
        src: "/images/projects/vrundora/hero.jpg",
        alt: "Vrundora storefront hero banner showcasing festive jewellery collections",
        caption: "Storefront hero & festive collection showcase",
      },
      {
        src: "/images/projects/vrundora/bestsellers.jpg",
        alt: "Vrundora Bestsellers catalog grid with Saubhagyavati and Peshwai jewellery",
        caption: "Bestsellers catalog grid with quick-add & wishlist actions",
      },
    ],
    caseStudy: {
      overview: [
        "Vrundora (vrundora.com) is a live online luxury jewellery e-commerce platform specializing in demi-fine, artificial, and imitation fashion jewellery inspired by traditional Marathi karigari.",
        "The storefront showcases signature collections including Peshwai, Saubhagyavati, and Tanmani—spanning Bugadi, ear-cuffs, necklaces, rings, bracelets, and bridal/festive sets—with skin-safe, hypoallergenic, nickel-free craftsmanship.",
        "Built with Next.js, Tailwind CSS, Prisma, Supabase/PostgreSQL, Zustand, and deployed on Vercel. Vrundora is fully separate from this portfolio—with its own repository, database, storage, environment, and production deployment.",
      ],
      problem: {
        heading: "Problem statement",
        paragraphs: [
          "Traditional and demi-fine jewellery shoppers often face fragmented online experiences—cluttered catalogs, slow mobile browsing, and unclear product, material, and delivery information.",
          "The goal was to build a fast, brand-forward e-commerce storefront that presents artisan jewellery collections with high visual clarity while supporting smooth browsing, cart state, and order workflows.",
        ],
      },
      objectives: {
        heading: "Objectives",
        paragraphs: [],
        bullets: [
          "Deliver a responsive, luxury-grade storefront tailored for mobile and desktop jewellery shoppers.",
          "Organize products into curated collections (such as Peshwai, Saubhagyavati, and Tanmani) with clear product details and material assurances.",
          "Manage persistent client cart/UI state cleanly with Zustand alongside a relational PostgreSQL/Prisma data layer.",
          "Deploy on Vercel with reliable performance, SEO metadata, and clean separation from other projects.",
        ],
      },
      approach: {
        heading: "Approach",
        paragraphs: [
          "The storefront is built on Next.js and Tailwind CSS for fast page loads, responsive product grids, and cohesive visual styling across collection and product views.",
          "Application data is modeled with Prisma backed by Supabase/PostgreSQL, while Zustand handles responsive client-side cart and interactive storefront state. Production hosting and continuous deployment run on Vercel at vrundora.com.",
        ],
      },
      technology: [
        { area: "Framework", items: "Next.js" },
        { area: "Styling", items: "Tailwind CSS" },
        { area: "Data layer", items: "Prisma" },
        { area: "Database & platform", items: "Supabase/PostgreSQL" },
        { area: "Client state", items: "Zustand" },
        { area: "Hosting", items: "Vercel (vrundora.com)" },
      ],
      challenges: {
        heading: "Challenges and engineering decisions",
        paragraphs: [
          "Balancing rich product photography and editorial collection presentation with fast mobile load times required careful layout discipline and responsive component design.",
          "Keeping client-side cart interactions snappy with Zustand while maintaining consistent catalog and order data in Supabase/PostgreSQL via Prisma ensured a reliable end-to-end shopping flow.",
        ],
      },
      results: {
        heading: "Results and live deployment",
        paragraphs: [
          "Vrundora is live in production at https://vrundora.com, serving curated Marathi karigari and demi-fine jewellery collections with skin-safe, hypoallergenic guarantees and express delivery.",
        ],
      },
      links: [
        {
          label: "Visit Live Site (vrundora.com)",
          href: "https://vrundora.com",
          external: true,
        },
      ],
    },
  },
];

export function getProject(slug: string): Project | undefined {
  return PROJECTS.find((project) => project.slug === slug);
}
