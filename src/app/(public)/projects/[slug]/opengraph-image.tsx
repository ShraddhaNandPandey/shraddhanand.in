import { brandOgResponse, OG_CONTENT_TYPE, OG_SIZE } from "@/lib/og";
import { getProjectBySlug } from "@/lib/content-db";

/** Dynamic Open Graph image for a project case study (v2 §12). */
export const alt = "Project case study — SHRADDHANAND. portfolio";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const project = await getProjectBySlug(slug).catch(() => undefined);
  if (!project) {
    return brandOgResponse({ kicker: "Project", title: "Project case study", alt });
  }
  const altText = `${project.title} — project case study, SHRADDHANAND. portfolio`;
  return brandOgResponse({ kicker: "Project", title: project.title, alt: altText });
}
