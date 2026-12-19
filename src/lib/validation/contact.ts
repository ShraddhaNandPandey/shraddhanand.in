import { z } from "zod";

/**
 * Contact pipeline validation (v2 §7.10, AD-14). Shared shape with the
 * client; the server re-validates everything independently.
 */
export const CONTACT_PATHWAYS = ["career", "freelance", "research"] as const;

function isHttpUrl(val: string): boolean {
  try {
    const u = new URL(val);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export const contactSubmissionSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  organization: z.string().trim().max(120).optional().or(z.literal("")),
  pathway: z.enum(CONTACT_PATHWAYS),
  topic: z.string().trim().min(1).max(80),
  subject: z.string().trim().transform((v) => v.replace(/[\r\n]+/g, " ")).pipe(z.string().min(4).max(150)),
  message: z.string().trim().min(20).max(5000),
  reference: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || isHttpUrl(v), "Must be a valid http(s) URL")
    .optional()
    .or(z.literal("")),
  /** Honeypot — must stay empty; checked silently in route handler without leaking fieldErrors. */
  company_website: z.string().max(500).optional().or(z.literal("")),
  /** Time-trap: epoch ms when the form mounted; sub-3s submits are bots. */
  form_loaded_at: z.number().int().nonnegative().optional(),
});

export type ContactSubmission = z.infer<typeof contactSubmissionSchema>;

export const CONTACT_RATE_LIMIT = 5; // per 10 minutes per IP (AD-14)
export const CONTACT_TIME_TRAP_MS = 3000;
