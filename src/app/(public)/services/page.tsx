import { Handshake } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AvailabilityBadge } from "@/components/brand/AvailabilityBadge";
import { Chip } from "@/components/brand/Chip";
import { PageHeader } from "@/components/public/PageHeader";
import { Button } from "@/components/ui/button";
import { getConsentedTestimonials, getPublishedFaqs, getServices } from "@/lib/content-db";
import { breadcrumbJsonLd, buildMetadata, JsonLd } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Services",
  description:
    "Freelance AI & software solutions by Shraddha Nand Pandey — AI and RAG application development, Python backend development, web applications and technical consulting.",
  path: "/services",
});

/**
 * Services (v2 §7.9, Phase 2 §11) — "AI & Software Solutions" presented
 * from the owner's stated capabilities only. No prices, no clients, no
 * testimonials (PH-14 hidden) and no FAQ (PH-15 hidden) — those sections
 * render only after verified content exists. Testimonials/FAQ sections
 * below are structured so they appear automatically with data.
 */
export default async function ServicesPage() {
  const [SERVICES, testimonialRows, faqRows] = await Promise.all([
    getServices(),
    getConsentedTestimonials(),
    getPublishedFaqs(),
  ]);
  const testimonials: { author: string; quote: string }[] = testimonialRows.map((t) => ({
    author: t.authorOrg ? `${t.authorName}, ${t.authorRole ?? ""} ${t.authorOrg}`.replace("  ", " ") : t.authorName,
    quote: t.quote,
  }));
  const faqItems: { question: string; answer: string }[] = faqRows.map((f) => ({ question: f.question, answer: f.answer }));

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Services", path: "/services" },
        ])}
      />
      <PageHeader
        eyebrow="Freelance"
        title="AI & Software Solutions"
        lede="Practical, evidence-based delivery for organisations that need AI applications, backend systems and web platforms — built on capabilities demonstrated in real projects."
      >
        <AvailabilityBadge label="Available for Freelance Projects" tone="brand" />
      </PageHeader>

      <section aria-label="Service catalogue" className="bg-background">
        <div className="mx-auto max-w-[1200px] px-6 py-16 max-[380px]:px-4 lg:py-24">
          <div className="grid gap-8 lg:grid-cols-2">
            {SERVICES.map((service) => (
              <article
                key={service.slug}
                className="flex flex-col gap-4 rounded-none border border-border bg-card p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-foreground/50 sm:p-6 lg:p-8 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                <h2 className="font-heading text-h3 font-semibold uppercase tracking-[0.04em] text-foreground">
                  {service.name}
                </h2>
                <p className="leading-relaxed text-ink-muted">{service.description}</p>

                <div>
                  <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-foreground">
                    Deliverables
                  </h3>
                  <ul className="mt-2 flex flex-col gap-1.5">
                    {service.deliverables.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-sm leading-relaxed text-ink-muted">
                        <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-none bg-foreground/60" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-foreground">
                    Technologies
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {service.technologies.map((tech) => (
                      <Chip key={tech} label={tech} />
                    ))}
                  </div>
                </div>

                <div className="mt-auto flex flex-wrap items-center gap-3 pt-2">
                  <Button asChild className="h-auto min-h-11 max-w-full whitespace-normal rounded-none px-5 py-2.5 text-center font-mono text-xs uppercase tracking-[0.12em]">
                    <Link href={`/contact?type=freelance&topic=${service.slug}`}>Inquire about this service</Link>
                  </Button>
                </div>
              </article>
            ))}
          </div>

          <div className="mt-14 flex flex-col items-center gap-4 rounded-none border border-border bg-bg-subtle p-8 text-center lg:p-12">
            <span className="flex size-12 items-center justify-center rounded-none border border-border-strong bg-card">
              <Handshake className="size-5 text-foreground" aria-hidden="true" />
            </span>
            <h2 className="text-h3 font-semibold uppercase tracking-[0.04em] text-foreground">
              Have a project in mind?
            </h2>
            <p className="max-w-xl leading-relaxed text-ink-muted">
              Describe what you need and I will respond with a concrete, honest assessment —
              including when AI is not the right tool for the job.
            </p>
            <Button asChild className="h-11 rounded-none px-5 font-mono text-xs uppercase tracking-[0.12em]">
              <Link href="/contact?type=freelance">Discuss a project</Link>
            </Button>
          </div>

          {/* Testimonials — hidden until real, consent-tracked testimonials
              exist (PH-14). Fabricated testimonials are prohibited. */}
          {testimonials.length > 0 ? (
            <section aria-labelledby="testimonials" className="mt-16">
              <h2 id="testimonials" className="text-h3 font-semibold uppercase tracking-[0.04em] text-foreground">
                Client testimonials
              </h2>
              <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {testimonials.map((item) => (
                  <blockquote key={item.author} className="rounded-none border border-border bg-card p-6">
                    <p className="text-sm leading-relaxed text-ink-muted">&ldquo;{item.quote}&rdquo;</p>
                    <footer className="mt-3 font-mono text-xs uppercase tracking-[0.08em] text-foreground">
                      — {item.author}
                    </footer>
                  </blockquote>
                ))}
              </div>
            </section>
          ) : null}

          {/* FAQ — rendered only when approved FAQ content exists. */}
          {faqItems.length > 0 ? (
            <section aria-labelledby="faq" className="mt-16">
              <h2 id="faq" className="text-h3 font-semibold uppercase tracking-[0.04em] text-foreground">
                Frequently asked questions
              </h2>
              <div className="mt-6 divide-y divide-border border border-border bg-card">
                {faqItems.map((faq) => (
                  <details key={faq.question} className="group p-5">
                    <summary className="cursor-pointer list-none font-heading text-sm font-semibold uppercase tracking-[0.04em] text-foreground outline-none focus-visible:underline">
                      {faq.question}
                    </summary>
                    <p className="mt-3 text-sm leading-relaxed text-ink-muted">{faq.answer}</p>
                  </details>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </section>
    </>
  );
}
