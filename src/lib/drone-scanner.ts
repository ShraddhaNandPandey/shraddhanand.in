import type { LockedTarget } from "./drone-constants";
import { MAZAGON_DOCK_RE } from "./drone-nfz";

function isOccludingOverlay(el: Element): boolean {
  if (el.matches("header, [role='dialog'], [aria-modal='true']")) return true;
  if (!(el instanceof HTMLElement)) return false;
  const style = window.getComputedStyle(el);
  if (style.position !== "fixed" && style.position !== "sticky") return false;
  const bg = style.backgroundColor;
  if (!bg || bg === "transparent" || bg === "rgba(0, 0, 0, 0)") return false;
  const rect = el.getBoundingClientRect();
  return rect.width >= 120 && rect.height >= 40;
}

/**
 * Multi-point gimbal optical target scanner.
 * Finds the nearest interactive link or button under the drone while respecting modals,
 * sticky occluding headers, HUD chrome, and Mazagon Dock NFZ exclusions.
 */
export function findInteractiveUnderGimbal(cx: number, cy: number): LockedTarget | null {
  if (typeof document === "undefined") return null;

  const samplePoints: [number, number][] = [
    [cx, cy],
    [cx, cy + 16],
    [cx, Math.max(8, cy - 14)],
  ];

  for (const [px, py] of samplePoints) {
    const elements = document.elementsFromPoint(px, py);

    // Do not lock onto links hidden underneath the Cockpit HUD or an open modal dialog!
    if (elements[0] instanceof Element && elements[0].closest("[data-drone-ui='true']")) {
      return null;
    }

    for (const raw of elements) {
      if (!(raw instanceof Element)) continue;
      if (raw.closest("[data-drone-ui='true']")) continue;
      if (raw.closest("[data-drone-nfz]")) break;

      const interactive = raw.closest("a[href], button:not([disabled])");
      if (interactive instanceof HTMLElement) {
        if (interactive.closest("[data-drone-ui='true']")) continue;
        if (interactive.closest("[data-drone-nfz]")) break;
        if (MAZAGON_DOCK_RE.test(interactive.textContent ?? "")) break;

        const iStyle = window.getComputedStyle(interactive);
        if (
          iStyle.visibility === "hidden" ||
          iStyle.pointerEvents === "none" ||
          parseFloat(iStyle.opacity) < 0.05
        ) {
          continue;
        }

        const rect = interactive.getBoundingClientRect();
        if (rect.width >= 16 && rect.height >= 14 && rect.height <= 460) {
          const anchor = interactive instanceof HTMLAnchorElement ? interactive : null;
          const rawHref = anchor ? anchor.getAttribute("href") : null;
          const isExternal = Boolean(
            rawHref &&
              (rawHref.startsWith("http://") ||
                rawHref.startsWith("https://") ||
                rawHref.startsWith("mailto:"))
          );

          const text =
            interactive.getAttribute("aria-label") ||
            interactive.textContent?.replace(/\s+/g, " ").trim() ||
            rawHref ||
            "Interactive Element";
          const cleanLabel = text.length > 34 ? `${text.slice(0, 32)}…` : text;

          return {
            label: cleanLabel,
            href: rawHref,
            isExternal,
            rect: {
              left: rect.left,
              top: rect.top,
              width: rect.width,
              height: rect.height,
            },
            element: interactive,
          };
        }
      }

      if (isOccludingOverlay(raw)) {
        break;
      }
    }
  }
  return null;
}
