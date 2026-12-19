import { getPublishedPosts, getSiteIdentity } from "@/lib/content-db";
import { absoluteUrl } from "@/lib/seo";

/**
 * RSS scaffold (v2 §6.2, §7.7) — valid RSS 2.0 channel with zero items
 * until real posts are published via the CMS (PH-18). No fabricated
 * entries. Resolved against the configured origin only.
 */

function escapeXml(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export async function GET() {
  const [SITE, posts] = await Promise.all([getSiteIdentity(), getPublishedPosts()]);
  const items = posts.map(
    (post) => `
    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${escapeXml(absoluteUrl(`/blog/${post.slug}`))}</link>
      <guid>${escapeXml(absoluteUrl(`/blog/${post.slug}`))}</guid>
      <pubDate>${new Date(post.publishedAt).toUTCString()}</pubDate>
      <description>${escapeXml(post.excerpt)}</description>
    </item>`
  ).join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(`${SITE.brandName} — Blog`)}</title>
    <link>${escapeXml(absoluteUrl("/blog"))}</link>
    <atom:link href="${escapeXml(absoluteUrl("/rss.xml"))}" rel="self" type="application/rss+xml" />
    <description>${escapeXml(
      `Technical writing by ${SITE.legalName} on AI engineering, RAG, LLMs and software development. New articles publish here via RSS.`
    )}</description>
    <language>en</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>${items}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
