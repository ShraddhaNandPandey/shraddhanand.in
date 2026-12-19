import type { BlogPost } from "./types";

/**
 * Blog — intentionally empty at launch (PH-18, v2 §10 seed rule): the seed
 * never fabricates posts; the owner publishes via the Admin CMS from
 * Phase 4. The listing renders a branded empty state and the article
 * template is fully implemented for real posts.
 */
export const BLOG_POSTS: BlogPost[] = [];

export function getPost(slug: string): BlogPost | undefined {
  return BLOG_POSTS.find((post) => post.slug === slug);
}

/** Reading-time estimate at 200 wpm (v2 §7.7). */
export function readingTime(post: BlogPost): number {
  const words = post.blocks.reduce((count, block) => {
    if (block.kind === "paragraph") return count + block.text.split(/\s+/).length;
    if (block.kind === "list") return count + block.items.join(" ").split(/\s+/).length;
    if (block.kind === "code") return count + block.code.split(/\s+/).length;
    return count + block.text.split(/\s+/).length;
  }, 0);
  return Math.max(1, Math.ceil(words / 200));
}

/** Table-of-contents entries extracted from heading blocks. */
export function tableOfContents(post: BlogPost) {
  return post.blocks
    .filter((block): block is Extract<BlogPost["blocks"][number], { kind: "h2" | "h3" }> =>
      block.kind === "h2" || block.kind === "h3"
    )
    .map((block) => ({ id: block.id, text: block.text, level: block.kind }));
}
