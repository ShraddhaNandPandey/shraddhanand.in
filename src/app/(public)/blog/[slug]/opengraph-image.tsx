import { brandOgResponse, OG_CONTENT_TYPE, OG_SIZE } from "@/lib/og";
import { getPostBySlug } from "@/lib/content-db";

/** Dynamic Open Graph image for a blog article (v2 §12). */
export const alt = "Blog article — SHRADDHANAND. portfolio";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getPostBySlug(slug).catch(() => undefined);
  if (!post) {
    return brandOgResponse({ kicker: "Blog", title: "Blog article", alt });
  }
  const altText = `${post.title} — blog article, SHRADDHANAND. portfolio`;
  return brandOgResponse({ kicker: "Blog", title: post.title, alt: altText });
}
