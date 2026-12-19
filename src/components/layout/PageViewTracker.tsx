"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Privacy-conscious page-view collection (v2 §9.2 #20) — real events only.
 * A random localStorage key groups sessions; no cookies, no fingerprinting,
 * no cross-site tracking. Collection is disabled entirely when the owner
 * turns analytics off in SiteSettings (the API also double-checks).
 */
export function PageViewTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;
    try {
      let key = window.localStorage.getItem("shr_visit_key");
      if (!key) {
        key = crypto.randomUUID().slice(0, 36);
        window.localStorage.setItem("shr_visit_key", key);
      }
      const controller = new AbortController();
      const timer = window.setTimeout(() => {
        void fetch("/api/analytics/collect", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ eventType: "page_view", path: pathname, sessionKey: key }),
          signal: controller.signal,
          keepalive: true,
        }).catch(() => undefined);
      }, 400);
      return () => {
        window.clearTimeout(timer);
        controller.abort();
      };
    } catch {
      return undefined;
    }
  }, [pathname]);

  return null;
}
