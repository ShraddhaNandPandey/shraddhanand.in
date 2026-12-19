import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/public/PageHeader";
import { breadcrumbJsonLd, buildMetadata, JsonLd } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const metadata: Metadata = buildMetadata({
  title: "Privacy Policy",
  description:
    "Privacy policy of shraddhanand.com — what this site stores, how the AI assistant handles conversations, analytics policy and visitor rights, in plain language.",
  path: "/privacy-policy",
});

/**
 * Privacy policy (v2 §7.12) — plain language and accurate to the site's
 * ACTUAL Phase 2 behaviour: no contact backend, no analytics, no cookies
 * beyond the theme preference, no fabricated claims.
 */

const SECTIONS: { heading: string; body: string[] }[] = [
  {
    heading: "Overview",
    body: [
      `This privacy policy explains what personal data this portfolio website (${SITE.legalName}) collects, why, and what your rights are. It is written in plain language and describes the site's current behaviour.`,
      "The short version: this site collects almost nothing. There is no analytics tracking, no advertising, and no cookie that identifies you. The only data stored on your device is your theme preference (light, dark or system).",
    ],
  },
  {
    heading: "What is stored on your device",
    body: [
      "Theme preference. When you choose Light, Dark or System, the choice is saved in your browser's local storage so the site looks the same on your next visit. This is a UI preference, not a tracking mechanism — it never leaves your device and contains no personal information.",
      "No other cookies, identifiers or local-storage keys are set by this site.",
    ],
  },
  {
    heading: "Contact form and email",
    body: [
      "The contact form currently runs with client-side validation only. During this phase it is not connected to a backend: submitting it sends nothing, and no message content is stored or transmitted. The form displays an honest notice confirming this.",
      "If you email directly, your message and email address are used solely to respond to your inquiry. Correspondence is not added to any mailing list and is not shared with third parties.",
    ],
  },
  {
    heading: "AI assistant conversations",
    body: [
      "The Ask Shraddhanand assistant is a presentation shell at this stage. Questions you type stay on your device: they are not sent to any server, not used for training, and not stored.",
      "When the live assistant launches, this policy will be updated to explain exactly how conversations are processed and retained, before that behaviour goes live. The assistant will answer only from the approved public content of this site — never from confidential employer material.",
    ],
  },
  {
    heading: "Analytics policy",
    body: [
      "This site runs no analytics services: no Google Analytics, no tracking pixels, no fingerprinting, no session recording. Page view counters planned for the blog will be privacy-conscious (no cookies, no cross-site tracking) and this policy will be updated when they activate.",
    ],
  },
  {
    heading: "Third-party links",
    body: [
      "This site links to external services (for example LinkedIn). Those sites have their own privacy policies, which apply once you follow a link. Embedded third-party content is avoided on this site.",
    ],
  },
  {
    heading: "Your rights",
    body: [
      "Because this site stores no personal data about you, there is generally nothing to access, correct or delete. If you have emailed directly and want your correspondence deleted, email the address below and it will be done.",
      "You can clear the stored theme preference at any time by clearing your browser's site data for this site.",
    ],
  },
  {
    heading: "Changes to this policy",
    body: [
      "This policy is updated whenever the site's data behaviour changes — notably when the contact pipeline and the live AI assistant launch. The date below reflects the current version.",
    ],
  },
];

export default function PrivacyPolicyPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Privacy Policy", path: "/privacy-policy" },
        ])}
      />
      <PageHeader
        eyebrow="Legal"
        title="Privacy Policy"
        lede="What this site stores, how the AI assistant handles conversations, and your rights — in plain language."
      />
      <section className="bg-background" aria-label="Privacy policy">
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
              Questions about this policy? Email{" "}
              <a
                href={`mailto:${SITE.email}`}
                className="font-medium text-foreground underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                {SITE.email}
              </a>
              . See also the{" "}
              <Link
                href="/terms"
                className="font-medium text-foreground underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                Terms and Conditions
              </Link>
              .
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
