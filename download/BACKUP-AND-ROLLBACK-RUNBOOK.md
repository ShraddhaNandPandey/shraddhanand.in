# Backup and rollback runbook

**Phase 6 deliverable.** Explicit honesty rule: procedures below are
**DOCUMENTED ONLY** unless marked TESTED. No production restore drill has
ever been performed (no production environment exists yet). Every procedure
must be rehearsed at the Vercel/Supabase Preview stage (Phase 7) before
Production launch.

## 1. Pre-deployment snapshot requirement (DOCUMENTED)

Before EVERY irreversible production operation (migration, data import,
storage policy change, DNS change):

1. Supabase: note the exact project ref + take a manual backup (Supabase
   Dashboard → Database → Backups, or `pg_dump` via the direct connection —
   Supabase Pro also offers PITR; confirm the owner's plan covers it).
2. Export the CMS content tables to JSON (the AD-04a track-2 export script
   doubles as a human-readable snapshot).
3. Vercel: record the current production deployment URL (immutable alias —
   instant rollback target).
4. Storage: list bucket contents (`supabase storage ls -r`) before policy or
   object changes.

## 2. PostgreSQL backup strategy (DOCUMENTED)

- **Scheduled:** Supabase managed daily backups (verify retention on the
  owner's plan) as the baseline.
- **Pre-migration:** manual `pg_dump --schema=public` + the JSON CMS export.
- **After content imports:** re-export the JSON snapshot (cheap, human-readable).
- **Verification drill (must be performed at Preview):** restore the dump into
  a scratch database, run row-count + referential-integrity checks and the
  seed idempotency tests. *Not yet performed — no claim of a successful drill
  is made.*

## 3. Supabase storage backups (DOCUMENTED)

- Bucket objects are content assets; the JSON CMS export records every
  storage key, so objects are re-uploadable from the local `uploads/` mirror
  for anything not yet migrated.
- Documented strategy: periodic bucket sync to owner-controlled storage
  (`supabase storage download` loop or a scheduled GitHub Action) — rehearse
  at Preview.

## 4. Application deployment rollback (DOCUMENTED, simple)

- Vercel keeps every deployment immutable. Rollback = Dashboard → Deployments
  → previous production deployment → **Promote to Production** (seconds, no
  rebuild).
- If the bad deploy shipped with a schema change: promote the old deployment
  AND apply the documented reverse migration — the database is the shared
  state, so coordinate both (never leave a new schema under an old app when
  the change is breaking; check the migration's down-path first).

## 5. Database migration rollback limitations (DOCUMENTED, honest)

- Prisma migrations are **forward-only** by default; there is no automatic
  down-migration. Before each migration: snapshot (§1) and write the explicit
  reverse SQL (or restore-from-backup plan) in the migration PR description.
- A failed migration on production: stop, restore the pre-migration snapshot
  (§2), diagnose on scratch, fix forward. **Never `db push --accept-data-loss`
  and never reset a production database to make migrations pass** (AD-04a,
  Phase 5/7 authorizations).
- RPO/RTO targets (owner to confirm): RPO ≤ 24 h with managed daily backups
  (≤ 5 min with PITR if the plan supports it); RTO ≤ 15 min for app rollback
  (deployment promote), ≤ 4 h for full database restore (unrehearsed
  estimate — validate at Preview).

## 6. Recovery verification checklist (DOCUMENTED — to rehearse at Preview)

1. Restore completes; row counts match the snapshot manifest.
2. Seed idempotency test passes against restored data.
3. Login works (session rows survive restore; `AUTH_SECRET` unchanged).
4. Contact → MessageLog round-trip works.
5. AI re-index (`bun run ai:reindex`) rebuilds the vector store from restored
   content; `ai:eval` retrieval criteria pass.
6. Media serving returns 200 for a sample of storage keys.
7. Sitemap/robots/RSS reflect the canonical origin.

## 7. Incident response steps (DOCUMENTED)

1. **Detect:** Vercel deployment monitoring + error logging (owner configures
   notification channels at setup); AI usage + email delivery monitoring via
   MessageLog/admin surfaces.
2. **Triage:** app-only → promote previous deployment (§4). Data-affecting →
   freeze writes (pause contact API via env if needed), snapshot current
   state, then decide forward-fix vs restore (§5).
3. **Security incident:** revoke all admin sessions (Security module), rotate
   `AUTH_SECRET` + `ADMIN_SETUP_TOKEN`, review the audit log export
   (`/admin/security` CSV), rotate provider keys if exposure is suspected.
4. **Communicate:** owner decides status-page/notice; never fabricate
   incident details.

## Tested vs documented — explicit statement

- **TESTED (sandbox only):** seed idempotency; JSON content export path used
  by AD-04a track-2 tooling; audit-log CSV export; AI re-index rebuild.
- **DOCUMENTED ONLY:** every production backup/restore/promote procedure in
  this runbook. The Phase 7 authorization requires rehearsal at Preview
  before any Production cutover.
