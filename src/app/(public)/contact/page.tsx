import { ArrowUpRight, Clock, Linkedin, Mail } from "lucide-react";
import type { Metadata } from "next";
import { ContactForm, type Pathway } from "@/components/public/ContactForm";
import { breadcrumbJsonLd, buildMetadata, JsonLd } from "@/lib/seo";
import { getRuntimeSettings, getSiteIdentity } from "@/lib/content-db";

export const metadata: Metadata = buildMetadata({
  title: "Contact",
  description:
    "Contact Shraddha Nand Pandey — career opportunities, freelance projects and research collaboration. Three clear pathways, one form.",
  path: "/contact",
});

/**
 * Contact (v2 §7.10, Phase 2 §12): three inquiry pathways with
 * client-side validation. The submission pipeline is built in Phase 3;
 * this phase renders the honest "not connected yet" behaviour.
 */

const VALID_PATHWAYS: Pathway[] = ["career", "freelance", "research"];

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; topic?: string }>;
}) {
  const params = await searchParams;
  const [settings, identity] = await Promise.all([getRuntimeSettings(), getSiteIdentity()]);
  const initialPathway = VALID_PATHWAYS.includes(params.type as Pathway)
    ? (params.type as Pathway)
    : undefined;

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Contact", path: "/contact" },
        ])}
      />

      <section className="bg-background" aria-label="Contact form and details">
        <div className="mx-auto grid max-w-[1200px] gap-8 px-6 py-8 max-[380px]:px-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:py-12">
          <div className="min-w-0 rounded-none border border-border bg-card p-6 sm:p-8">
            <h1 className="text-h3 font-semibold uppercase tracking-[0.04em] text-foreground">
              Send a message
            </h1>
            {settings.contactFormEnabled ? null : (
              <div role="status" className="mt-4 rounded-none border border-warning/40 bg-warning-tint px-4 py-3 text-sm text-ink">
                The contact form is currently disabled — please reach out by email instead.
              </div>
            )}
            <div className="mt-6">
              <ContactForm enabled={settings.contactFormEnabled} initialPathway={initialPathway} initialTopic={params.topic} />
            </div>
          </div>

          <aside className="flex min-w-0 flex-col gap-6">
            <div className="rounded-none border border-border bg-bg-subtle p-6">
              <h3 className="font-heading text-sm font-semibold uppercase tracking-[0.08em] text-foreground">
                Direct contact
              </h3>
              <ul className="mt-4 flex flex-col gap-3 text-sm">
                <li>
                  <a
                    href={`mailto:${identity.email}`}
                    className="flex min-h-11 items-center gap-2.5 text-ink-muted outline-none transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <Mail className="size-4 shrink-0 text-foreground" aria-hidden="true" />
                    <span className="min-w-0 break-all">{identity.email}</span>
                  </a>
                </li>
                {identity.linkedin ? (
                  <li>
                    <a
                      href={identity.linkedin}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex min-h-11 items-center justify-between gap-2.5 text-ink-muted outline-none transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      <span className="flex items-center gap-2.5">
                        <Linkedin className="size-4 shrink-0 text-foreground" aria-hidden="true" />
                        LinkedIn profile
                      </span>
                      <ArrowUpRight className="size-3.5 shrink-0 opacity-60 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" aria-hidden="true" />
                    </a>
                  </li>
                ) : null}
                <li className="flex items-center gap-2.5 text-ink-muted">
                  <Clock className="size-4 shrink-0 text-foreground" aria-hidden="true" />
                  Typical response: within a few days
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
