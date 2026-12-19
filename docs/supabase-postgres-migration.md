# Supabase/PostgreSQL production migration guide (AD-04a cutover)

This is the project's sanctioned cutover procedure (ARCHITECTURE-DECISIONS.md
AD-04a, expanded R1, corrected R2 + R2 final). **It is a gated procedure** —
every production-touching step requires separate owner approval (Phase 7 §15).
Never drop or reset a production database to make migrations pass; if the
target database contains unexpected data, stop and request owner approval.

## Track 1 — schema compatibility (design-time, already enforced)

The provider-neutral schema policy has been in force since Phase 3:
- No Prisma `Json` scalars — serialized JSON in TEXT via typed helpers.
- No Prisma enums — TEXT + Zod-validated string unions.
- UUID string PKs; ISO-8601 datetimes; no AUTOINCREMENT reliance.
- Case-insensitive search is provider-aware (`src/lib/adapters/search.ts`);
  `mode:'insensitive'` is never used on SQLite; cross-provider behavior tests
  exist and re-run against scratch PostgreSQL at cutover.

Current model count: **35** (33 planned + `MessageLog` AD-07 + 
`AIKnowledgeChunk` AD-09 — sanctioned, recorded deviations).

**SQLite migration lineage:** development ran `db:push` only — there are no
SQLite migration files. This fact is recorded here per AD-04a's R2-final
clause (nothing to archive; the empty lineage is the record). SQLite migration
SQL is never reused, translated or copied into the PostgreSQL baseline.

## Track 2 — data migration (cutover-time)

The database holds only owner-authored CMS content and configuration (the
seed is idempotent; nothing is fabricated):

1. Per-table export from SQLite to JSON via a Prisma script.
2. Transform: ISO-8601 date normalization, TEXT-JSON columns re-serialized,
   FK-dependency order computed.
3. Import into PostgreSQL in FK order, upsert-on-unique-key (idempotent),
   transactional per table.
4. Validate row counts + referential integrity; re-run seed idempotency tests;
   re-run provider-aware search tests.

## Track 3 — migration baseline generation (the documented procedure)

1. Verify the exact Supabase project (never assume an existing service
   belongs to this portfolio) — project ref, PostgreSQL version, connection
   settings; take a backup or establish a recoverable baseline FIRST.
2. Switch the datasource `provider` to `postgresql`; set `url` (pooled) +
   `directUrl` (direct, for migrations).
3. Clear the active `prisma/migrations` folder (empty today) + provider-pinned
   `migration_lock.toml`.
4. Run `prisma migrate dev` against a **scratch** PostgreSQL database to
   generate a fresh PostgreSQL baseline; the shadow database validates it.
5. Verify by introspection (`prisma db pull` / `prisma migrate diff`) against
   the final schema datamodel; confirm all 35 models, indexes and FKs.
6. Full validation on scratch PostgreSQL: type check, seed, `ai:eval`, admin
   CRUD smoke tests, cross-provider search tests — before any real data moves.
7. Regenerate AI embeddings with the production embedding model (never reuse
   TF-IDF vectors) and re-run the full `ai:eval`.
8. Only then: apply migrations to the VERIFIED production target, import
   owner content, re-validate.

See `download/BACKUP-AND-ROLLBACK-RUNBOOK.md` for the backup/snapshot
requirements that precede every irreversible step.
