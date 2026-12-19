import { ImageResponse } from "next/og";

/**
 * Shared branded Open Graph template (v2 §12, Phase 6) — resolves PH-17.
 *
 * One 1200×630 brand card for every public route: dark ink surface with the
 * primary purple glow, node motif, S-monogram tile and the SHRADDHANAND.
 * wordmark. Detail pages pass their kicker + title; list and landing pages
 * use the default brand card.
 *
 * Built with next/og (Satori) — flexbox-only layout, no external fonts
 * (the built-in sans-serif covers the Latin brand text). No user content is
 * embedded without escaping: titles come from CMS rows and are truncated
 * to a fixed length; Satori renders them as text nodes (no HTML injection).
 */

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_CONTENT_TYPE = "image/png";

const INK = "#17152A";
const PRIMARY = "#6425D8";
const TINT = "#F0ECFF";
const LILAC = "#B9A8F5";

function truncate(value: string, max: number): string {
  const clean = value.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

export function brandOgResponse({
  title,
  kicker,
  alt,
}: {
  title: string;
  kicker: string;
  alt: string;
}): ImageResponse {
  // `alt` is consumed by the route files (exported metadata constant), not by
  // the ImageResponse options object — kept in the signature so every OG
  // route supplies an explicit accessible description.
  void alt;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: `linear-gradient(135deg, ${INK} 0%, #221838 55%, ${INK} 100%)`,
          position: "relative",
          fontFamily: "sans-serif",
        }}
      >
        {/* ambient glows */}
        <div
          style={{
            position: "absolute",
            top: -180,
            right: -140,
            width: 560,
            height: 560,
            borderRadius: 9999,
            background: `radial-gradient(circle, ${PRIMARY}55 0%, transparent 70%)`,
            display: "flex",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: -220,
            left: -120,
            width: 520,
            height: 520,
            borderRadius: 9999,
            background: `radial-gradient(circle, ${PRIMARY}33 0%, transparent 70%)`,
            display: "flex",
          }}
        />

        {/* header row: monogram + wordmark + node motif */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
            <div
              style={{
                width: 104,
                height: 104,
                borderRadius: 28,
                background: `linear-gradient(135deg, ${PRIMARY}, #8B5CF6)`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#FFFFFF",
                fontSize: 64,
                fontWeight: 700,
                boxShadow: `0 24px 60px ${PRIMARY}66`,
              }}
            >
              S
            </div>
            <div
              style={{
                display: "flex",
                color: "#FFFFFF",
                fontSize: 46,
                fontWeight: 700,
                letterSpacing: 6,
              }}
            >
              SHRADDHANAND.
            </div>
          </div>
          {/* node motif */}
          <svg width="150" height="84" viewBox="0 0 150 84">
            <line x1="20" y1="24" x2="75" y2="60" stroke={PRIMARY} strokeWidth="2" />
            <line x1="75" y1="60" x2="130" y2="20" stroke={PRIMARY} strokeWidth="2" />
            <line x1="20" y1="24" x2="130" y2="20" stroke={PRIMARY} strokeWidth="1.4" opacity="0.5" />
            <circle cx="20" cy="24" r="9" fill={PRIMARY} />
            <circle cx="130" cy="20" r="7" fill={LILAC} />
            <circle cx="75" cy="60" r="11" fill="none" stroke={LILAC} strokeWidth="3" />
          </svg>
        </div>

        {/* title block */}
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
            }}
          >
            <div style={{ display: "flex", width: 56, height: 4, borderRadius: 2, background: PRIMARY }} />
            <div
              style={{
                display: "flex",
                color: LILAC,
                fontSize: 25,
                fontWeight: 600,
                letterSpacing: 7,
              }}
            >
              {kicker.toUpperCase()}
            </div>
          </div>
          <div
            style={{
              display: "flex",
              color: "#FFFFFF",
              fontSize: 56,
              fontWeight: 700,
              lineHeight: 1.15,
              maxWidth: 1020,
            }}
          >
            {truncate(title, 88)}
          </div>
        </div>

        {/* footer row */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", color: TINT, fontSize: 24, opacity: 0.82 }}>
            AI Engineer · Researcher · Software Developer
          </div>
          <div
            style={{
              display: "flex",
              color: LILAC,
              fontSize: 22,
              letterSpacing: 3,
              border: `1px solid ${PRIMARY}`,
              borderRadius: 999,
              padding: "10px 26px",
            }}
          >
            PORTFOLIO
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE }
  );
}
