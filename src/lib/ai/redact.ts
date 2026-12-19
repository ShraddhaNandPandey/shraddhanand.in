/**
 * PII redaction for STORED conversation content (Master Prompt §8.5:
 * "session-scoped history server-persisted in PII-minimal form").
 *
 * Applies to the visitor's own typed input before it is persisted: email
 * addresses and phone-like digit runs are replaced with inert markers. The
 * assistant never needs the visitor's personal data to answer portfolio
 * questions, so redaction also applies to the context sent to the LLM
 * (consistent between storage and generation).
 */

export function redactPii(text: string): string {
  return text
    // Email addresses → [email removed]
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]{2,}/g, "[email removed]")
    // International/long phone-like runs: +cc xxx…, 10+ digits (with separators)
    .replace(/(?:\+?\d[\d\s().-]{8,}\d)/g, (match) => {
      const digits = match.replace(/\D/g, "");
      return digits.length >= 10 ? "[phone removed]" : match;
    });
}
