import { brandOgResponse, OG_CONTENT_TYPE, OG_SIZE } from "@/lib/og";
import { SITE } from "@/lib/site";

/**
 * Shared default brand Open Graph card.
 *
 * Next 16 merges file-convention images from a segment into that segment's
 * own metadata, but does NOT merge parent-segment images into pages that
 * define an explicit `openGraph` object. Every static public route therefore
 * re-exports this module as its opengraph-image (detail pages override with
 * content-specific dynamic cards).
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
