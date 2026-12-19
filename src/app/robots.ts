import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo";

/**
 * Robots (v2 §6.2) — index all public routes, exclude admin and API.
 * Sitemap URL uses the configured origin only (never request headers).
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/admin/", "/api/"],
      },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
