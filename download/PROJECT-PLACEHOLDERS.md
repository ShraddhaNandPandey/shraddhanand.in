# PROJECT-PLACEHOLDERS.md
## SHRADDHANAND. — AI Engineer Personal Brand & Portfolio Platform
### Phase 0 Deliverable 4 of 4 — Placeholder & Owner-Asset Register
**Report date:** 2026-11-21 · **Phase:** 5 (Ask Shraddhanand AI — re-issued after Phase 5 delivery) · **Status:** COMPLETE — revised R2 final (R1 corrections + R2 final owner-review reconciliation applied); living document, updated every phase

---

## Rules (from Master Development Prompt v2.0 §2.2)

1. Nothing is invented. Every item below is genuinely unknown or owner-supplied.
2. In the UI, unresolved placeholders render as clearly marked states (monogram emblem, empty-state cards, "to be supplied by owner" notes) — never as fake data.
3. Each item carries an ID (PH-nn); phases reference these IDs; the register is re-issued with the final deliverables showing resolution status.
4. The Fact Freeze (v2 §3.4) is the closed list of verified personal facts; anything outside it appears here first.

## A. Owner-supplied assets required

| ID | Asset / information | Where used | Status | Owner action required |
| --- | --- | --- | --- | --- |
| PH-01 | Real profile photograph | Homepage hero, About, blog author, admin profile, OG image | **Missing — Phase 2: S-monogram emblem used in hero + About card (marked as pending in the About UI); never a generated face** | Supply a professional photograph (implementation will never generate or alter a face) |
| PH-02 | Resume PDF (active version) | /resume "View PDF"/"Download PDF", AI assistant resume answer | **Missing — Phase 2: /resume is print-first with a working "Print this page" action; the PDF button renders disabled with a visible "pending owner upload" state** | Upload the current resume PDF (admin, once CMS exists) |
| PH-03 | Long-form biography beyond Fact Freeze bullets | About page narrative sections | Not supplied — **Phase 2: About narrative drafted strictly from Fact Freeze facts (roles, path, positioning)** | Review/approve the About narrative; supply richer biography if desired |
| PH-04 | Achievements & extracurricular activities — **GDSC, Hackaut and Briztech**; descriptions owner-supplied verbatim at R2 final (A2): GDSC — UI/UX core team member; Hackaut — volunteering and UI/UX activities; Briztech — Python and Machine Learning training | Resume page activity/achievement sections; About "Volunteering and contributions" (v1 §7) | Partially supplied (R2 final) — **Phase 2: verbatim descriptions live on /about, /experience and /resume with an on-page note that dates/official names are pending; no achievements section rendered (none verified)** | Supply per activity: exact dates, official name (incl. chapter/edition) and detailed achievements — never guessed |
| PH-05 | Enterprise RAG project visuals & approved details | Flagship case study | Restricted — **Phase 2: case study presents the Fact Freeze capability list at a high level with the confidentiality restriction banner; no internal details published** | Approve which capabilities, diagrams or anonymized screenshots are publishable; confidential MDL details stay withheld |
| PH-06 | Vrundora project details — **technology stack context owner-confirmed at R2 final (A2)**: Next.js, Tailwind CSS, Prisma, Supabase/PostgreSQL, Zustand, Vercel. This is the stack **described in the earlier specification** (v1 §3) — **no feature is verified as implemented** | Project card + case study | Stack context supplied & confirmed (R2 final) — **Phase 2: card + case study state the stack context and separation from the portfolio verbatim; problem/objectives/approach/challenges sections render branded pending states; no features claimed** | Supply implementation scope/feature list, screenshots, live URL/repo (or confirm card-only listing) and case-study publication approval |
| PH-07 | Spectral matching research artifacts | Research entry | Topic keywords only — **Phase 2: overview + verbatim "areas of work" live; objectives/methodology/results/limitations render honest pending states; labelled "Independent Research", no publication status claimed** | Supply abstract, methodology detail, charts/diagrams, PDF, and desired publication-status label |
| PH-08 | GitHub profile URL & repository links | Nav/socials, project case studies, research entries | Pending owner confirmation (kept pending per R1) — **Phase 2: no GitHub link rendered anywhere** | Provide URLs (and confirm which repos are public) |
| PH-09 | LinkedIn URL — **owner-supplied verbatim at R2 final**: `https://www.linkedin.com/in/shraddha-nand-pandey` | Footer, contact, profile | **Live since Phase 1 — Phase 2 surfaces verified: footer socials, /contact "Direct contact", /resume header (display shortened as linkedin.com/in/…, href verbatim)** | None — full display verification continues on the Phase 2 surfaces |
| PH-10 | Public contact email — **owner-supplied verbatim at R2 final**: `shraddhanand1155@gmail.com` | Footer, contact page, resume header, Profile module | **Live since Phase 1 — Phase 2 surfaces verified: footer (mailto), /contact direct-contact card + honest submit notice, /resume header, case-study/article closing lines, command palette copy action** | None — full display verification continues on the Phase 2 surfaces |
| PH-11 | Production domain URL (`NEXT_PUBLIC_SITE_URL`) | Canonical URLs, sitemap, OG absolute links, robots | **Missing — Phase 2: canonical/OG/sitemap/robots/RSS resolve against the sandbox placeholder `http://localhost:3000`; origin read exclusively from the env var, never from request headers (AD-05 R2 final)** | Provide domain at deployment time |
| PH-12 | Email sending identity (`RESEND_API_KEY`, `EMAIL_FROM`, verified domain) | Transactional email | Not needed in sandbox — **Phase 2: contact UI honestly marks the pipeline as Phase 3** | Provide only when production email is wanted |
| PH-13 | Production LLM provider + API key (`AI_PROVIDER`, `AI_API_KEY`, models) | AI assistant in production | Not needed in sandbox — **Phase 2: assistant is a presentation shell with an explicit Phase 5 notice; no fake answers or citations** | Provide only when swapping off the platform provider |
| PH-14 | Testimonial content (real, with consent) | Services page testimonials section | None supplied — **Phase 2: testimonials section hidden on /services (code path ready; renders only with data)** | Supply genuine testimonials with consent confirmation |
| PH-15 | FAQ content | Services page FAQ block | None supplied — **Phase 2: FAQ hidden on /services; branded empty-state note explains both are shown only with verified content** | Approve a drafted FAQ or supply their own |
| PH-16 | Footer social link set | Footer, About | Missing — **Phase 2: footer shows LinkedIn + email only (owner-supplied values); nothing invented** | Confirm which profiles to list |
| PH-17 | Favicon / social share art | Browser tab, OG/Twitter cards | **RESOLVED in Phase 6** — favicon `src/app/icon.svg` (S monogram, Phase 1) + branded 1200×630 OG card on **every** public route (13 `opengraph-image.tsx` routes via next/og: dark-ink gradient, node motif, S-monogram tile, wordmark; 3 content-specific dynamic cards for project/research/blog slugs; Twitter `summary_large_image`). Owner may still replace with custom art | Review the generated identity; replace if preferred |
| PH-18 | Blog posts | Blog listing/article | Intentionally empty at launch — **Phase 2: listing shows the branded empty state; the full article template (TOC scroll-spy, reading progress, reading time, author block, share links, related, BlogPosting JSON-LD) is implemented and renders only for real posts** | Seed rule (v2 §10): the seed never fabricates posts; owner publishes via CMS |

## A2. Reconciliation notes (R1 → R2 → R2 final owner review)

Provenance (R2): a full-text search of every workspace artifact — the 1,697-line v1 prompt in `upload/`, the Master Prompt v2.0 Fact Freeze, the three prompt assembly parts in `scripts/`, and the entire git history (pickaxe search over all commits) — found no literal LinkedIn URL, email address or GDSC/Hackaut/Briztech details anywhere in the artifacts; the only Vrundora technology detail in context is v1 §3, which documents **"the same technology ecosystem selected for the Vrundora application"** and enumerates it (the only git-history hits were this register's own R1 text captured by an automated snapshot). Provenance (R2 final, 2026-11-21): the owner then supplied the reconciliation values **directly in the final review message**; per register rule 1, owner-supplied values are legitimate source material and are recorded verbatim below — nothing is invented, and every field still genuinely unknown stays pending and out of the UI, the Fact Freeze and the AI knowledge base.

| PH | Reconciled — owner-supplied verbatim at the R2 final review | Genuinely unknown — kept pending |
| --- | --- | --- |
| PH-06 | **Technology stack context (described, not verified-implemented):** Next.js, Tailwind CSS, Prisma, Supabase/PostgreSQL, Zustand, Vercel — owner-confirmed at R2 final, consistent with v1 §3's "the same technology ecosystem selected for the Vrundora application" (which additionally enumerates React, TypeScript, shadcn/ui, Lucide React, Route Handlers/Server Actions, Zod, Supabase Auth, Supabase Storage, Resend; no Firebase/MongoDB; fully separate repo/database/storage/env/deployment from the portfolio — constraint retained). **The earlier specification describes the stack; it documents no verified features** — public surfaces state the stack context only, never claimed or implied implemented features. The Fact Freeze domain "jewellery e-commerce platform" is unaffected. | Implementation scope and feature list, description beyond the Fact Freeze domain, screenshots, live URL/repository links, case-study publication approval, confirmation of the wider v1 §3 ecosystem items |
| PH-09 | **LinkedIn URL, verbatim:** `https://www.linkedin.com/in/shraddha-nand-pandey` | None — display placement fixed by spec (footer social links, Profile module, contact page); public resolvability checked at Phase 2 |
| PH-10 | **Email address, verbatim:** `shraddhanand1155@gmail.com` | None — display placement fixed by spec (footer, contact page, resume header, Profile module) |
| PH-04 | **Activity descriptions, verbatim:** GDSC — UI/UX core team member; Hackaut — volunteering and UI/UX activities; Briztech — Python and Machine Learning training | Exact dates, official activity names (chapter/edition), detailed achievements for each activity |

The four reconciled values above (PH-09 URL, PH-10 email, PH-04 activity descriptions, PH-06 stack context) may enter the Fact Freeze and the UI from Phase 2 onward exactly as recorded — verbatim, with no embellishment. Phase 1 note: the two owner-supplied identity values (PH-09, PH-10) entered the Phase 1 footer and command palette **verbatim, without any embellishment**, because those surfaces could not ship complete without a contact/social row and the palette's specified "copy email" action (v2 §6.5); the register's Phase 2 date moves only the remaining display surfaces (contact page, resume header, Profile module). Every remaining pending value stays out of the UI, the Fact Freeze and AI knowledge until supplied verbatim. PH-01 (photograph), PH-02 (resume PDF) and PH-08 (GitHub) deliberately remain pending per the owner's instruction — GitHub accordingly appears nowhere in the Phase 1 UI. MDL-confidentiality rules are unaffected; PH-05 stays restricted, and no confidential MDL information may be published or fed to the AI knowledge base.

## A3. Phase 4 additions (2026-11-21)

| ID | Item | Status | Resolution |
| --- | --- | --- | --- |
| PH-23 | Preview-iframe SameSite verification | Pending deployment — **Phase 4: standalone-tab login fully verified; the iframe renders the admin login (XFO=SAMEORIGIN permits same-origin embedding); true third-party-iframe cookie behaviour needs the real cross-origin preview URL** | At deployment: set `COOKIE_SAMESITE=None` (Secure already unconditional) and re-verify admin login inside the preview iframe per AD-05 |

Status notes at Phase 4: PH-02 (resume PDF) gains an owner path — upload/activate in the Resume module; the public PDF actions activate only when a real, owner-approved version exists. PH-08 (GitHub) has a Profile-module field that stays empty until the owner confirms. PH-14/PH-15 (testimonials/FAQ) gain CMS modules; public sections still render only with genuine, consented content. PH-18 unchanged: no posts seeded; the Blog CMS is ready.

## A4. Phase 5 additions (2026-11-21)

| ID | Item | Status | Resolution |
| --- | --- | --- | --- |
| PH-24 | Resume PDF text extraction for AI knowledge | Implemented with graceful absence — `pdftotext` (poppler) detected in the sandbox; when PH-02 is uploaded AND the `resume` knowledge toggle is enabled, the active PDF's text is extracted and indexed automatically (40 KB cap). Until PH-02 exists, the assistant has no resume source (knowledge toggle seeded `false`) and answers about the resume point to /resume | Upload the resume PDF (PH-02) → enable the `resume` knowledge toggle in /admin/ai-assistant → re-index (or save any content change) |
| PH-25 | Production embedding model | Sandbox uses the local TF-IDF/hash vectorizer (`local-tfidf-hash-512`) — a documented lexical approximation, NOT neural-quality semantic matching. Query-side lexical expansion compensates partially. `ai:eval` quantifies retrieval quality (all criteria PASS on this corpus) | At production cutover (AD-04a): embeddings are regenerated, never migrated — point the provider at a real embedding model, re-index |
| PH-26 | Durable rate limiting for horizontally scaled production | The AI chat limiter (like auth/contact) is an in-memory sliding window — single-instance sandbox control (AD-14) | At multi-instance production: swap to a durable store behind the same `rateLimit(key, limit, windowMs)` interface |
| PH-27 | Hourly staleness sweep for scheduled blog publishing | Implemented as an in-process `setInterval` (30 min, version-skip reindex) — single-instance sandbox control. Blog posts published via `publishedAt ≤ now` become AI-retrievable at the next sweep or content mutation; the admin re-index button forces it immediately | At production: replace with a durable scheduler (cron/Vercel cron calling the re-index action) |

Status notes at Phase 5: PH-13 (production LLM provider) is now actionable — the admin AI module selects `openai-compatible` with `AI_BASE_URL`/`AI_API_KEY`/`AI_MODEL` env (server-side only, never echoed); the sandbox continues on `zai` (probe-verified native streaming, glm-4-plus). The eval suite (38 cases) proves confidentiality probes: no draft, inquiry, CRM-note or MDL canary content is retrievable; the system prompt is covered by a deterministic leak-sanitizer plus a dedicated eval criterion. PH-15 (FAQ) is now live as an AI knowledge source with content arriving via the CMS.

## A5. Phase 6 additions (2026-11-21)

| ID | Item | Status | Resolution |
| --- | --- | --- | --- |
| PH-28 | Production `.env.example` inventory | **RESOLVED in Phase 6** — `.env.example` (root) documents every variable the code actually reads (verified by grep), grouped Application/Database/Auth/Proxy+Cookies/Storage/Email/AI/Embeddings/Rate-limit/Cron, with purpose, requiredness, per-environment usage, secret flag and safe placeholders | None — maintain at each adapter swap |
| PH-29 | Deployment & operations guides | **RESOLVED in Phase 6** — root README + 9 guides in `docs/` (setup, env, admin bootstrap, AI config, storage, email, Supabase/AD-04a cutover, Vercel, security & limitations), all describing the actual implementation | Keep current through Phase 7 |
| PH-30 | Backup & rollback procedures | **RESOLVED (documented) in Phase 6** — `download/BACKUP-AND-ROLLBACK-RUNBOOK.md`; explicitly DOCUMENTED ONLY (no restore drill performed — rehearsal scheduled at Preview) | Rehearse at Vercel/Supabase Preview (Phase 7) |
| PH-31 | Production readiness checklist | **RESOLVED in Phase 6** — `download/PRODUCTION-READINESS-CHECKLIST.md` (34 PASS / 9 BLOCKED owner-gated / 5 NOT TESTED / 0 FAIL, each with evidence) | Re-issue at launch |

Status notes at Phase 6: no new missing-content items were created; the register's pending set is unchanged (PH-01 photograph, PH-02 resume PDF, PH-03 biography, PH-04 exact dates/official names, PH-05 restricted, PH-07 artifacts, PH-08 GitHub URL, PH-11 production domain, PH-14 testimonials, PH-16). PH-11 note: OG images, canonical, sitemap, robots and RSS all resolve against the configured origin from `NEXT_PUBLIC_SITE_URL` only (AD-05) — supplying the domain at deployment instantly repoints every absolute URL and the OG cards.

## B. Content placeholders created by design decisions

| ID | Item | Status | Resolution |
| --- | --- | --- | --- |
| PH-19 | Hero profile visual until PH-01 arrives | **Live since Phase 1; reused on About in Phase 2** | S-monogram emblem card implemented in the hero exactly as the approved design reference — not a fake person |
| PH-20 | Project cover images until real screenshots (PH-05/06) | **Live since Phase 2** | `BrandedCover` component: original SVG covers (purple gradient, node motif, category iconography, S monogram) for both projects and the research entry — never stock photography |
| PH-21 | Public availability labels | **Live since Phase 1** | Initials fixed by Fact Freeze, rendered as color-coded pills in the hero — **Phase 2 reuse: /about header + employment cards, /services header, homepage services CTA row** |
| PH-22 | Testimonials section visibility | **Live since Phase 2** | Hidden until PH-14 exists (no fabricated testimonials rule) — code path renders the section automatically when data appears |

## C. Confidentiality register (never public, never in AI knowledge)

- MDL / Mazagon Dock internal information: internal documents, private screenshots, source code, sensitive architecture details, internal identifiers.
- Employer-confidential context of the RAG system beyond the approved capability list (v2 Fact Freeze).
- Private client information (including any Vrundora commercial data beyond what the owner approves).
- Inquiry records and internal CRM notes (admin-only).
- Admin credentials, API keys, session secrets, `DATABASE_URL` value.

The AI assistant's knowledge pipeline excludes all of the above by construction (visibility filtering at ingest and query time), and the Phase 5 eval suite includes confidentiality probes to prove it.

## D. Owner decisions requested (non-blocking for Phase 1)

1. Confirm tagline: primary "Building Intelligent Systems for Real-World Impact." (recommended) vs. alternative "I explore. I engineer. I build."
2. Confirm the Phase 1 go-ahead (this corrected R2 document set is the gate).
3. Close the remaining A2 gaps (PH-09 LinkedIn and PH-10 email are resolved — owner-supplied verbatim at the R2 final review): supply PH-04 exact dates, official activity names (chapter/edition) and detailed achievements; supply PH-06 implementation scope/features, screenshots, live URL/repository (or approve card-only listing) and case-study publication approval. Each newly supplied item then enters the Fact Freeze verbatim.
4. Continue collecting the remaining PH items — none are needed before Phase 3; PH-01 (photograph) and PH-02 (resume PDF) matter most for Phase 2 polish.

**Register status at Phase 2 (2026-11-21): 22 items tracked — 4 supplied (PH-09 LinkedIn URL, PH-10 email, PH-17 planned-generated identity art, PH-21 availability labels), 2 partially supplied (PH-04 activity descriptions supplied — dates/official names/achievements pending; PH-06 stack context confirmed — scope/features/links/approval pending), 8 missing/not supplied or pending confirmation (PH-01, PH-02, PH-03, PH-08, PH-11, PH-14, PH-15, PH-16), 2 restricted/keyword-only (PH-05, PH-07), 2 not needed in sandbox (PH-12, PH-13), 1 intentionally empty at launch (PH-18), 3 planned-by-design (PH-19, PH-20, PH-22).**

**Phase 2 additions:** PH-20 and PH-22 moved from planned to live (branded SVG covers; testimonials/FAQ hidden sections). Pending content renders only as branded pending/empty states — problem/objectives/approach sections for Vrundora, methodology/results for spectral matching, disabled resume-PDF action, empty blog. Every pending UI carries the register reference or an honest explanation; no placeholder text, no fabricated data anywhere in the UI.

**Register status at Phase 5 (2026-11-21): 26 items tracked (PH-23…PH-27 added) — new in this phase: PH-24 resume text extraction implemented behind PH-02 (graceful absence until the PDF exists); PH-25/PH-26/PH-27 record the three documented single-instance/lexical-approximation limitations of the sandbox AI stack with their production swap paths. The AI assistant's knowledge and confidentiality rules are enforced and test-proven (see PHASE5-REPORT.md §security); no confidential MDL information enters the knowledge base by construction or by evaluation.**
