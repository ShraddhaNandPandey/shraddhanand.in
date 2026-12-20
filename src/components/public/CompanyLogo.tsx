import { cn } from "@/lib/utils";

const COMPANY_LOGOS: { match: string; src: string }[] = [
  { match: "mazagon", src: "/images/companies/mazagon-dock.svg" },
  { match: "tech mahindra", src: "/images/companies/tech-mahindra.svg" },
  { match: "wyreflow", src: "/images/companies/wyreflow.png" },
  { match: "infosys", src: "/images/companies/infosys.svg" },
];

/**
 * CompanyLogo — renders the official company logo from `public/images/companies/`
 * inside a consistent framed badge, with an initials fallback for future
 * CMS-added organizations.
 */
export function CompanyLogo({
  organization,
  size = "md",
  className,
}: {
  organization: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const key = organization.toLowerCase();
  const matched = COMPANY_LOGOS.find((entry) => key.includes(entry.match));
  const dims = size === "sm" ? "size-11 rounded-xl p-1.5" : "size-12 rounded-xl p-2";

  if (matched) {
    return (
      <span
        className={cn(
          "flex shrink-0 items-center justify-center overflow-hidden bg-white shadow-sm ring-1 ring-black/5 dark:ring-white/10",
          dims,
          className
        )}
        title={organization}
      >
        <img
          src={matched.src}
          alt={`${organization} logo`}
          className="h-full w-full object-contain"
          loading="lazy"
        />
      </span>
    );
  }

  // Fallback: clean initials badge for any future organization
  const initials = organization
    .split(/\s+/)
    .filter((word) => word.length > 0 && /^[a-z0-9]/i.test(word))
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join("");

  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center border border-border bg-bg-subtle font-mono text-xs font-semibold uppercase tracking-wider text-foreground",
        dims,
        className
      )}
      aria-hidden="true"
      title={organization}
    >
      {initials || "CO"}
    </span>
  );
}
