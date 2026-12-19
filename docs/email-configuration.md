# Email configuration guide

## Current implementation (both modes)

`src/lib/adapters/email.ts` — one durable path: every transactional email is
**always** persisted as a `MessageLog` row; delivery differs by mode.

Templates (implemented): `inquiry-received` (to the visitor), 
`inquiry-notification` (to the owner), `inquiry-reply` (owner → visitor).

## Sandbox mode (default, zero credentials)

Emails are fully rendered (headers + body) and written to console +
MessageLog with `status: "logged-only"`. The contact pipeline works
end-to-end without any external service.

## Resend activation (production, owner-managed secrets)

1. Owner creates the Resend account and sending domain.
2. Configure DNS authentication on the domain: SPF, DKIM (Resend-provided
   records) and DMARC where applicable — **DNS changes need owner approval**.
3. Set `RESEND_API_KEY` (SECRET — server-side only, never `NEXT_PUBLIC_*`)
   and `EMAIL_FROM` (e.g. `"SHRADDHANAND. Portfolio <noreply@domain>"`).
4. Test with an **explicitly approved test recipient** before enabling general
   delivery; verify all three templates render and each attempt lands in
   MessageLog.
5. Missing/invalid config → `status: "failed"` with a safe error (no secrets
   in messages); the contact API still records the inquiry — email failure
   never loses data.

## Monitoring

MessageLog is the delivery ledger: query it for status counts per template.
Delivery failures surface in the admin CRM context and server logs; Resend
dashboard covers provider-side metrics (see the runbook for incident steps).
