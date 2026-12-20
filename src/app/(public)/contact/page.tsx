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

      <section className="fb-glow-hero bg-background" aria-label="Contact form and details">
        <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 sm:py-10 lg:py-14">
          {/* Unified Page Heading + Live Response Indicator */}
          <div className="mb-6 flex flex-col gap-4 lg:mb-8">
            <div>
              <p className="inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
                <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
                <span>Usually replies within 24–48h</span>
              </p>
              <h1 className="mt-2 font-heading text-2xl font-semibold tracking-[-0.025em] text-foreground sm:text-h2">
                Get in touch
              </h1>
            </div>

            {/* Mobile 1-Tap Channels (< lg) */}
            <div className="flex gap-2.5 lg:hidden">
              <a
                href={`mailto:${identity.email}`}
                className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-foreground/[0.06] px-3.5 text-xs font-semibold text-foreground transition-all active:scale-95 hover:bg-foreground/[0.11] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Mail className="size-4 shrink-0" aria-hidden="true" />
                <span>Email</span>
              </a>
              {identity.linkedin ? (
                <a
                  href={identity.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-foreground/[0.06] px-3.5 text-xs font-semibold text-foreground transition-all active:scale-95 hover:bg-foreground/[0.11] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Linkedin className="size-4 shrink-0" aria-hidden="true" />
                  <span>LinkedIn</span>
                  <ArrowUpRight className="size-3.5 shrink-0 opacity-60" aria-hidden="true" />
                </a>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="fb-card min-w-0 p-4 sm:p-8">
              <h2 className="text-base font-semibold tracking-[-0.015em] text-foreground sm:text-lg">
                Send a message
              </h2>
              <div className="mt-4 sm:mt-6">
                <ContactForm enabled={settings.contactFormEnabled} initialPathway={initialPathway} initialTopic={params.topic} />
              </div>
            </div>

            <aside className="hidden min-w-0 flex-col gap-6 lg:flex">
              <div className="fb-card p-6">
                <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                  Direct contact
                </h3>
                <ul className="mt-4 flex flex-col gap-3 text-sm">
                  <li>
                    <a
                      href={`mailto:${identity.email}`}
                      className="flex min-h-11 items-center gap-2.5 text-ink-muted outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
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
                        className="group flex min-h-11 items-center justify-between gap-2.5 text-ink-muted outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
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
                    Usually replies within 24–48h
                  </li>
                </ul>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </>
  );
}
