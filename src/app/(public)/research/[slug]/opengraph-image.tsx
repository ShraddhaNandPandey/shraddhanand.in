import { brandOgResponse, OG_CONTENT_TYPE, OG_SIZE } from "@/lib/og";
import { getResearchBySlug } from "@/lib/content-db";

/** Dynamic Open Graph image for a research entry (v2 §12). */
export const alt = "Research entry — SHRADDHANAND. portfolio";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const entry = await getResearchBySlug(slug).catch(() => undefined);
  if (!entry) {
    return brandOgResponse({ kicker: "Research", title: "Research entry", alt });
  }
  const altText = `${entry.title} — research entry, SHRADDHANAND. portfolio`;
  return brandOgResponse({ kicker: "Research", title: entry.title, alt: altText });
}
