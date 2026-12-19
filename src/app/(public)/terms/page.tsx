import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/public/PageHeader";
import { breadcrumbJsonLd, buildMetadata, JsonLd } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const metadata: Metadata = buildMetadata({
  title: "Terms and Conditions",
  description:
    "Terms and conditions of this portfolio website — use of content, service inquiries, intellectual property and liability, in plain language.",
  path: "/terms",
});

/**
 * Terms (v2 §7.12) — plain language: use of the site, freelance service
 * presentation, intellectual property, AI assistant scope and liability.
 */

const SECTIONS: { heading: string; body: string[] }[] = [
  {
    heading: "Use of this site",
    body: [
      "This website presents the professional work of Shraddha Nand Pandey. You may browse it freely and link to it. You may not scrape it for bulk reuse, misrepresent authorship of its content, or present its content as your own.",
      "Information on this site is provided in good faith and reflects verified facts at the time of publishing. Dates, roles and project details are updated through the site's own content management over time.",
    ],
  },
  {
    heading: "Professional content and confidentiality",
    body: [
      "Work performed for employers — in particular the enterprise document QA / RAG system developed at Mazagon Dock Shipbuilders Ltd. — is described only at a high level. Internal documents, source code, screenshots, identifiers and sensitive implementation details are intentionally excluded and are not available on request.",
      "If you need to discuss professional work, use the contact page; conversations proceed within whatever confidentiality constraints the engagement requires.",
    ],
  },
  {
    heading: "Services and inquiries",
    body: [
      "The services page describes capabilities offered for freelance engagement. Describing a service is not an offer with fixed pricing: scope, timeline and terms are agreed individually per project before any work begins.",
      "No client relationship is created by browsing this site or sending an inquiry. Engagement begins only with an explicit mutual agreement.",
    ],
  },
  {
    heading: "AI assistant",
    body: [
      "The Ask Shraddhanand assistant is designed to answer questions from the approved public content of this site. Its answers are informational and may be incomplete; they are not professional advice, not a contract, and not a guarantee of availability.",
      "During the current phase the assistant is a presentation shell and does not generate answers at all. Its live behaviour will comply with this section once activated.",
    ],
  },
  {
    heading: "Intellectual property",
    body: [
      `Unless stated otherwise, the content of this site — text, design, the SHRADDHANAND. brand assets and original artwork — belongs to ${SITE.legalName}. Project names and technologies referenced belong to their respective owners.`,
      "No content from this site may be republished or used commercially without written permission.",
    ],
  },
  {
    heading: "Liability",
    body: [
      "This site is provided as-is, without warranties of any kind. To the extent permitted by law, the site owner is not liable for decisions made based on the site's content, or for temporary unavailability of the site.",
      "Links to external sites are provided for convenience; their content is outside the owner's control and responsibility.",
    ],
  },
];

export default function TermsPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Terms and Conditions", path: "/terms" },
        ])}
      />
      <PageHeader
        eyebrow="Legal"
        title="Terms and Conditions"
        lede="Use of this site, service inquiries, intellectual property and liability — in plain language."
      />
      <section className="bg-background" aria-label="Terms and conditions">
        <div className="mx-auto max-w-3xl px-6 py-16 max-[380px]:px-4 lg:py-20">
          <div className="flex flex-col gap-12">
            {SECTIONS.map((section) => (
              <section key={section.heading} aria-labelledby={section.heading.replace(/\s+/g, "-").toLowerCase()}>
                <h2
                  id={section.heading.replace(/\s+/g, "-").toLowerCase()}
                  className="text-h3 font-semibold uppercase tracking-[0.04em] text-foreground"
                >
                  {section.heading}
                </h2>
                <div className="mt-4 flex flex-col gap-3">
                  {section.body.map((paragraph) => (
                    <p key={paragraph.slice(0, 40)} className="leading-relaxed text-ink-muted">
                      {paragraph}
                    </p>
                  ))}
                </div>
              </section>
            ))}
            <p className="border-t border-border pt-6 text-sm leading-relaxed text-ink-muted">
              Questions about these terms? Email{" "}
              <a
                href={`mailto:${SITE.email}`}
                className="font-medium text-foreground underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                {SITE.email}
              </a>
              . See also the{" "}
              <Link
                href="/privacy-policy"
                className="font-medium text-foreground underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                Privacy Policy
              </Link>
              .
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
