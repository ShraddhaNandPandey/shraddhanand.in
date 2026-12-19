import type { Metadata } from "next";
import {
  RocketFlightExperience,
  type SkyBeacon,
} from "@/components/public/RocketFlightExperience";
import {
  getPublishedProjects,
  getPublishedResearch,
  getRoles,
  getSiteIdentity,
  getSkillGroups,
} from "@/lib/content-db";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Orbital Flight Simulation",
  description:
    "Interactive rocket flight simulation showcasing Shraddha Nand Pandey's portfolio milestones across atmospheric strata.",
  path: "/flight",
});

export default async function FlightPage() {
  const [identity, roles, projects, research, skillGroups] = await Promise.all([
    getSiteIdentity(),
    getRoles(),
    getPublishedProjects(),
    getPublishedResearch(),
    getSkillGroups(),
  ]);

  const beacons: SkyBeacon[] = [
    {
      id: "skill-rag",
      altitude: 120,
      layer: "LAUNCHPAD",
      code: "SKL-01",
      title: "RAG & HYBRID RETRIEVAL",
      subtitle: "ChromaDB · BM25 · Embeddings",
      detail: "Dense vector retrieval coupled with BM25 keyword search and hybrid semantic rank fusion.",
      href: "/projects",
      cta: "View RAG Projects",
    },
    {
      id: "skill-llm",
      altitude: 600,
      layer: "TROPOSPHERE",
      code: "SKL-02",
      title: "LLM & PROMPT SYSTEMS",
      subtitle: "Ollama · Hugging Face · vLLM",
      detail: "Local and hosted model serving, structured prompt pipelines, and generation benchmarking.",
      href: "/about#skills",
      cta: "Inspect LLM Stack",
    },
    {
      id: "skill-doc-ai",
      altitude: 1250,
      layer: "CLOUD DECK",
      code: "SKL-03",
      title: "DOCUMENT INTELLIGENCE",
      subtitle: "Docling · OCR · Layout Parsing",
      detail: "Deep document layout analysis, scanned material OCR, and automated table extraction.",
      href: "/projects",
      cta: "View Pipeline",
    },
    {
      id: "skill-fastapi",
      altitude: 1950,
      layer: "STRATOSPHERE",
      code: "SKL-04",
      title: "FASTAPI & ASYNC SERVICES",
      subtitle: "Python · AsyncIO · Streaming",
      detail: "High-throughput serving APIs, WebSocket streaming channels, and production backend services.",
      href: "/experience",
      cta: "Inspect Backend",
    },
    {
      id: "skill-vector",
      altitude: 2750,
      layer: "UPPER STRATOSPHERE",
      code: "SKL-05",
      title: "VECTOR EMBEDDINGS & SEARCH",
      subtitle: "Nomic · Cosine Metric · Indexing",
      detail: "Semantic embedding pipelines, dimensional optimization, and nearest-neighbor indices.",
      href: "/research",
      cta: "Read Research",
    },
    {
      id: "skill-docker",
      altitude: 3600,
      layer: "MESOSPHERE",
      code: "SKL-06",
      title: "DOCKER & CONTAINER OPS",
      subtitle: "Docker Compose · Linux · CI/CD",
      detail: "Isolated container environments, Linux daemon configuration, and reproducible setups.",
      href: "/about#skills",
      cta: "Inspect Ops",
    },
    {
      id: "skill-fullstack",
      altitude: 4500,
      layer: "THERMOSPHERE",
      code: "SKL-07",
      title: "FULL-STACK NEXT.JS & REACT",
      subtitle: "TypeScript · Tailwind CSS · Systems",
      detail: "High-performance React 19 apps, accessible component systems, and full-stack delivery.",
      href: "/projects",
      cta: "View Projects",
    },
    {
      id: "skill-agents",
      altitude: 5400,
      layer: "LOW EARTH ORBIT",
      code: "SKL-08",
      title: "AGENTIC AI & AUTOMATION",
      subtitle: "Multi-Agent · Tool Calling · Evals",
      detail: "Autonomous decision pipelines, tool execution engines, and task-oriented agent design.",
      href: "/contact",
      cta: "Connect",
    },
  ];

  return (
    <RocketFlightExperience
      beacons={beacons}
      brandName={identity.brandName}
      legalName={identity.legalName}
    />
  );
}
