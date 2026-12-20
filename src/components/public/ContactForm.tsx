"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, CheckCircle2, Loader2, Send } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

/**
 * ContactForm (v2 §7.10) — three inquiry pathways as a segmented control,
 * full client-side validation with Zod, honeypot + time-trap payloads, and
 * REAL submission to /api/contact (Phase 3 pipeline: rate limit → spam
 * traps → Inquiry persistence → MessageLog email records).
 */

export type Pathway = "career" | "freelance" | "research";

const PATHWAYS: { id: Pathway; label: string; description: string; topics: string[] }[] = [
  {
    id: "career",
    label: "Career opportunities",
    description: "Roles, internships and research positions.",
    topics: [
      "AI Engineer",
      "AI/ML Engineer",
      "Software Developer",
      "Full-Stack Developer",
      "Research",
      "Internship",
    ],
  },
  {
    id: "freelance",
    label: "Freelance projects",
    description: "Client engagements and product work.",
    topics: ["AI solutions", "Software development", "Web applications", "Consulting"],
  },
  {
    id: "research",
    label: "Research collaboration",
    description: "Academic and experimental collaboration.",
    topics: ["Academic collaboration", "AI experimentation", "Research projects"],
  },
];

const contactSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name (at least 2 characters).").max(100),
  email: z.string().trim().email("Please enter a valid email address."),
  organization: z.string().trim().max(120).optional().or(z.literal("")),
  pathway: z.enum(["career", "freelance", "research"]),
  topic: z.string().min(1, "Please choose a topic."),
  subject: z.string().trim().min(4, "Please add a short subject (at least 4 characters).").max(150),
  message: z
    .string()
    .trim()
    .min(20, "Please describe your inquiry in at least 20 characters.")
    .max(5000),
  reference: z.string().trim().url("Please enter a valid URL (including https://).").optional().or(z.literal("")),
  // Honeypot + time-trap — validated on the server in Phase 3.
  company_website: z.string().max(0).optional().or(z.literal("")),
});

type ContactValues = z.infer<typeof contactSchema>;

export function ContactForm({
  initialPathway,
  initialTopic,
  enabled = true,
}: {
  initialPathway?: Pathway;
  initialTopic?: string;
  enabled?: boolean;
}) {
  const [pathway, setPathway] = useState<Pathway>(initialPathway ?? "career");
  const [submission, setSubmission] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const mountedAt = useRef<number>(Date.now());

  const activePathway = useMemo(
    () => PATHWAYS.find((item) => item.id === pathway) ?? PATHWAYS[0],
    [pathway]
  );

  // Keep the topic valid when the pathway changes.
  const form = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      name: "",
      email: "",
      organization: "",
      pathway: initialPathway ?? "career",
      topic: initialTopic && activePathway.topics.includes(initialTopic) ? initialTopic : "",
      subject: "",
      message: "",
      reference: "",
      company_website: "",
    },
    mode: "onBlur",
  });

  useEffect(() => {
    form.setValue("pathway", pathway);
    const current = form.getValues("topic");
    if (!activePathway.topics.includes(current)) form.setValue("topic", "");
  }, [pathway]);

  const onSubmit = async (values: ContactValues) => {
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, form_loaded_at: mountedAt.current }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!response.ok) {
        setSubmission({
          kind: "error",
          text:
            payload.error && !payload.error.startsWith("Validation")
              ? payload.error
              : "Your message could not be sent. Please check the fields and try again, or email me directly.",
        });
        return;
      }
      setSubmission({
        kind: "success",
        text: "Your inquiry has been received — thank you. I'll get back to you at the email address you provided.",
      });
      form.reset({
        name: "", email: "", organization: "", pathway, topic: "", subject: "", message: "", reference: "", company_website: "",
      });
    } catch {
      setSubmission({
        kind: "error",
        text: "A network error occurred while sending. Please try again, or email me directly.",
      });
    }
  };

  if (!enabled) {
    return (
      <div role="status" className="rounded-xl border border-border bg-bg-subtle p-6 text-sm leading-relaxed text-ink-muted">
        The contact form is temporarily unavailable. You can always reach me directly by email.
      </div>
    );
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        noValidate
        className="flex flex-col gap-6"
        aria-describedby="contact-form-status"
      >
        {/* Segmented pathway control — compact 3-tab iOS switch on mobile, rich cards on sm+ */}
        <div className="flex flex-col gap-2">
          <div
            role="radiogroup"
            aria-label="Inquiry pathway"
            className="grid grid-cols-3 gap-1 rounded-2xl bg-foreground/[0.05] p-1 sm:gap-2.5 sm:bg-transparent sm:p-0"
          >
            {PATHWAYS.map((item) => {
              const active = pathway === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setPathway(item.id)}
                  className={cn(
                    "flex min-h-10 flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-center outline-none transition-all duration-150 active:scale-95 focus-visible:ring-2 focus-visible:ring-ring sm:min-h-16 sm:items-start sm:border sm:px-4 sm:py-3 sm:text-left motion-reduce:transition-none",
                    active
                      ? "bg-primary text-primary-foreground shadow-sm sm:border-primary"
                      : "text-ink-muted hover:text-foreground sm:border-border sm:bg-bg-subtle/60 sm:hover:bg-card"
                  )}
                >
                  <span className="min-w-0 truncate text-xs font-semibold tracking-[0.01em] sm:hidden">
                    {item.id === "career" ? "Career" : item.id === "freelance" ? "Freelance" : "Research"}
                  </span>
                  <span className="hidden font-mono text-xs font-semibold uppercase tracking-[0.08em] sm:inline">
                    {item.label}
                  </span>
                  <span
                    className={cn(
                      "hidden text-xs leading-snug sm:block",
                      active ? "text-primary-foreground/80" : "text-ink-muted"
                    )}
                  >
                    {item.description}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="px-1 text-xs text-ink-muted sm:hidden">
            {activePathway.description}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="font-mono text-xs uppercase tracking-[0.1em]">Name *</FormLabel>
                <FormControl>
                  <Input {...field} aria-required="true" autoComplete="name" placeholder="Your full name" className="h-11 rounded-xl text-base sm:h-10 sm:text-sm" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="font-mono text-xs uppercase tracking-[0.1em]">Email *</FormLabel>
                <FormControl>
                  <Input {...field} aria-required="true" type="email" autoComplete="email" placeholder="you@example.com" className="h-11 rounded-xl text-base sm:h-10 sm:text-sm" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="organization"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="font-mono text-xs uppercase tracking-[0.1em]">Organization</FormLabel>
                <FormControl>
                  <Input {...field} autoComplete="organization" placeholder="Company or institution (optional)" className="h-11 rounded-xl text-base sm:h-10 sm:text-sm" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="topic"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="font-mono text-xs uppercase tracking-[0.1em]">
                  {activePathway.id === "career" ? "Role of interest *" : "Topic *"}
                </FormLabel>
                <FormControl>
                  <select
                    {...field}
                    aria-required="true"
                    aria-label={activePathway.id === "career" ? "Role of interest" : "Topic"}
                    className="flex h-11 w-full rounded-xl border border-input bg-card px-3.5 py-2 text-base text-foreground outline-none transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:bg-input/30 sm:h-10 sm:text-sm"
                  >
                    <option value="" className="bg-popover text-popover-foreground">Select a topic…</option>
                    {activePathway.topics.map((topic) => (
                      <option key={topic} value={topic} className="bg-popover text-popover-foreground">
                        {topic}
                      </option>
                    ))}
                  </select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="subject"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="font-mono text-xs uppercase tracking-[0.1em]">Subject *</FormLabel>
              <FormControl>
                <Input {...field} aria-required="true" placeholder="Short subject line" className="h-11 rounded-xl text-base sm:h-10 sm:text-sm" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="message"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="font-mono text-xs uppercase tracking-[0.1em]">Message *</FormLabel>
              <FormControl>
                <Textarea {...field} aria-required="true" rows={6} placeholder="Describe your inquiry — context helps me respond concretely." className="rounded-xl text-base sm:text-sm" />
              </FormControl>
              <div className="flex items-center justify-between gap-2">
                <FormDescription>Between 20 and 5000 characters.</FormDescription>
                <span
                  className={cn(
                    "shrink-0 whitespace-nowrap font-mono text-xs tabular-nums",
                    field.value.trim().length >= 20 ? "text-success" : "text-ink-faint"
                  )}
                >
                  {field.value.length} / 5000
                </span>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="reference"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="font-mono text-xs uppercase tracking-[0.1em]">Portfolio or reference link</FormLabel>
              <FormControl>
                <Input {...field} type="url" placeholder="https://… (optional)" className="h-11 rounded-xl text-base sm:h-10 sm:text-sm" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Honeypot — visually hidden; bots that fill it fail validation in
            Phase 3. Also a client-side time-trap payload is prepared. */}
        <div className="absolute left-[-9999px] top-[-9999px]" aria-hidden="true">
          <label htmlFor="company_website">Company website</label>
          <input id="company_website" type="text" tabIndex={-1} autoComplete="off" {...form.register("company_website")} />
        </div>

        {/* Submission status live region — ALWAYS rendered (Phase 6 a11y pass):
            the referenced #contact-form-status must exist in the DOM at all
            times (the form's aria-describedby dangled when no submission had
            happened yet), and an aria-live region must exist BEFORE content is
            injected for reliable screen-reader announcement. Empty state adds
            no visual footprint. */}
        <div
          id="contact-form-status"
          role={submission?.kind === "error" ? "alert" : "status"}
          aria-live="polite"
          className={
            submission?.kind === "error"
              ? "flex items-start gap-2.5 rounded-xl border border-error/40 bg-error-tint px-4 py-3 text-sm text-ink"
              : submission?.kind === "success"
                ? "flex items-start gap-2.5 rounded-xl border border-success/40 bg-success-tint px-4 py-3 text-sm text-ink"
                : "sr-only"
          }
        >
          {submission ? (
            <>
              {submission.kind === "error" ? (
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-error" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
              )}
              <span className="min-w-0 flex-1 break-words">
                {submission.text}
                {submission.kind === "error" ? (
                  <>
                    {" "}
                    <a
                      href="mailto:shraddhanand1155@gmail.com"
                      className="break-all font-medium text-foreground underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      shraddhanand1155@gmail.com
                    </a>
                    .
                  </>
                ) : null}
              </span>
            </>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <Button
            type="submit"
            className="h-12 w-full rounded-full px-6 text-xs font-semibold active:scale-[0.98] sm:h-11 sm:w-auto"
            disabled={form.formState.isSubmitting}
            aria-busy={form.formState.isSubmitting}
          >
            {form.formState.isSubmitting ? (
              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <Send className="size-4" aria-hidden="true" />
            )}
            {form.formState.isSubmitting ? "Sending…" : "Send message"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
