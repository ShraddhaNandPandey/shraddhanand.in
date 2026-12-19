import { brandOgResponse, OG_CONTENT_TYPE, OG_SIZE } from "@/lib/og";
import { SITE } from "@/lib/site";

/**
 * Default branded Open Graph image (v2 §12) — applies to every route whose
 * segment does not define its own opengraph-image. Detail pages override
 * with content-specific cards.
 */
export const alt = `${SITE.brandName} — AI Engineer, Researcher and Software Developer portfolio`;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return brandOgResponse({
    kicker: "Portfolio",
    title: SITE.intro,
    alt,
  });
}
