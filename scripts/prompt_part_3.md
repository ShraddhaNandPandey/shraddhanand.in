
---

## 9. ADMIN PANEL v2

The owner must be able to manage the entire website without touching source code. Admin URL: `/admin`.

### 9.1 UX standards

- App shell: collapsible sidebar (22 modules grouped as Content / Communication / Configuration), topbar with search, availability quick-toggles and a "view site" link.
- Unified table pattern: search, filters, sortable columns, pagination, bulk-select actions, row status badges.
- Unified form pattern: grouped sections, inline Zod-validated errors, unsaved-changes guard, media-picker integration, live preview where applicable.
- Destructive actions require a confirmation dialog. Every mutation is written to the audit log.
- Responsive down to mobile; touch targets at least 44px.

### 9.2 Modules

1. **Dashboard** — real database statistics only, never fabricated analytics: published/draft projects, published blogs, research entries, new inquiries (last 7 days), AI usage (last 7 days), employment and freelance availability quick-toggles, recent audit trail, quick actions.
2. **Profile** — brand name, professional name, headline, biography, profile image, email, LinkedIn, GitHub and other social links.
3. **Homepage** — hero headline, description, CTAs and image; section enable/disable plus drag-to-reorder; featured project/research/article selectors; professional snapshot editor; footer editor; live preview.
4. **Projects CMS** — full CRUD with draft / publish / unpublish / archive / delete / duplicate / feature / reorder; case-study builder with ordered optional sections; multi-media gallery; confidentiality flag; slug and SEO panel; live preview.
5. **Experience CMS** — full CRUD with ordering.
6. **Education CMS** — full CRUD with ordering.
7. **Skills CMS** — full CRUD for categories and skills with ordering.
8. **Research CMS** — full CRUD; status workflow (Idea / In Progress / Completed / Published); PDFs, images, charts and diagrams; publication flag.
9. **Blog CMS** — markdown editor with preview; cover images; categories and tags; TOC; SEO panel; draft / publish / unpublish / archive / delete.
10. **Services CMS** — full CRUD; deliverables, technologies, optional pricing, ordering.
11. **Testimonials (new)** — full CRUD with a consent checkbox and source field; the UI states clearly that only genuine testimonials may be added.
12. **FAQ (new)** — full CRUD with category and ordering; surfaced on the Services page.
13. **Resume management** — upload, replace and activate resume versions; version history; last-updated stamp.
14. **Inquiries (lightweight CRM)** — statuses New → Reviewed → Contacted → In Discussion → Proposal Sent → Converted / Closed; full inquiry view; private internal notes (never public, never in AI knowledge); search, filter, sort; CSV export; archiving.
15. **Media Library** — images and PDFs (project screenshots, research documents, blog images, profile photographs) with preview, search, metadata, alt text, type/size validation and reference-checked safe deletion.
16. **Navigation** — public navigation and footer link management.
17. **SEO** — global title and description, Open Graph image, per-page metadata, canonical URL, sitemap visibility, robots settings.
18. **AI Assistant** — the controls listed in Section 8.7.
19. **Availability** — two independent controls: Employment (Actively seeking opportunities / Open to opportunities / Not currently looking) and Freelance (Available / Limited availability / Unavailable), each with editable display labels.
20. **Analytics** — privacy-conscious: page views, top content, AI usage, inquiry funnel; no cross-site tracking; nothing invented — only real events.
21. **General Settings** — website name, logo, favicon, contact information, social links, footer, copyright, maintenance mode, contact form status.
22. **Security** — change password; active sessions list with revoke; filterable audit log viewer; data export.

---

## 10. DATABASE DESIGN

Prisma with PostgreSQL in production; the sandbox-compatible database in development.

**Models (32)**

- Identity and settings: AdminUser, Profile, SiteSettings, NavigationItem, HomeSection.
- Content: Project, ProjectMedia, Experience, Education, SkillCategory, Skill, Research, ResearchMedia, Publication, Service, Testimonial, FAQ, BlogPost, BlogCategory, BlogTag, BlogPostTag, ResumeVersion, MediaAsset.
- Engagement: Inquiry, InquiryNote, AnalyticsEvent.
- AI: AIConfiguration, AIKnowledgeDocument, AIConversation, AIMessage (with token usage and feedback reference), AIFeedback.
- Integrity: AuditLog.

**Conventions**

- UUID primary keys; explicit foreign keys with intentional restrict/cascade behavior.
- Unique constraints on slugs and emails; indexes on publication state, foreign keys, timestamps and frequently searched fields.
- createdAt/updatedAt on every model; publication states (draft / published / archived); soft deletion (deletedAt) on content tables.
- Database transactions for multi-table operations.
- Large binary files are never stored in PostgreSQL — object storage only, with storage keys and metadata in the database.
- Versioned migrations plus an idempotent seed script: admin user (via the one-time setup flow), profile from the Fact Freeze, navigation, site settings. The seed never fabricates projects, testimonials or blog posts.

---

## 11. SECURITY

Security is mandatory. Verify every item in this checklist before delivery.

**Authentication and authorization**
- Hashed credentials (argon2 or bcrypt); secure session cookies (HttpOnly, Secure, SameSite=Lax) with rotation on login and defined expiry.
- No public admin registration. Server-side authorization is verified on every admin route handler and Server Action — never rely on hiding frontend routes.
- Session listing and revocation available to the admin.

**Input and validation**
- Zod validation at every boundary; parameterized queries via Prisma; output encoding to prevent XSS.
- File uploads validated by MIME sniffing, extension and size; images re-processed on ingest.

**Web defenses**
- CSRF protection on state-changing requests.
- Security headers: Content-Security-Policy, X-Frame-Options DENY, X-Content-Type-Options nosniff, Referrer-Policy, Permissions-Policy.
- Rate limiting on authentication, contact and AI endpoints.

**Secrets and data**
- Environment-based secrets; nothing hardcoded; no secrets in client bundles, logs or error messages.
- AI API keys never sent to the browser; the system prompt never disclosed.
- Appropriate Supabase Row Level Security policies if any client-side Supabase access exists.
- Audit log for all admin mutations (actor, action, entity, diff summary, IP, timestamp).

**Supply chain**
- Minimal dependency surface; lockfile committed; no abandoned packages; versions pinned to stable releases.

---

## 12. PERFORMANCE, SEO AND ACCESSIBILITY

**Performance**
- Server Components by default; Client Components only where needed; route-level code splitting.
- Optimized images (next/image, correctly sized sources); font optimization and subsetting (next/font).
- Efficient queries with pagination everywhere; controlled caching with revalidation after content changes (revalidateTag).
- Core Web Vitals targets on mid-tier mobile: LCP < 2.5s, CLS < 0.1, INP < 200ms.
- The public website must remain fast even with the AI assistant enabled (the widget is lazy-loaded; chat is isolated from page rendering).

**SEO**
- Dynamic per-route metadata; canonical URLs; Open Graph and Twitter cards.
- Dynamic branded Open Graph images generated per page (next/og).
- Structured data (JSON-LD): Person, WebSite, BlogPosting, Article, BreadcrumbList.
- `sitemap.xml`, `robots.txt` (admin-controlled), `/rss.xml`.

**Accessibility**
- Section 4.10 enforced site-wide, including the admin panel; automated axe checks in the test suite.

---

## 13. TESTING AND QUALITY GATES

Automated tests (Vitest and/or Playwright) covering:

- **Public website** — page rendering; navigation and command palette; project filtering and search; blog publishing visibility rules; resume access; contact submission; theme toggle persistence.
- **Admin** — authentication (login, logout, expiry); authorization (unauthenticated access redirects; unauthorized API calls return 401/403); CRUD operations per module; media uploads; resume replacement; inquiry workflow; homepage settings; audit logging.
- **AI assistant** — the golden-question eval suite (Section 8.6); grounded answers; unknown questions; provider failure fallback; rate limiting; confidentiality probes (no admin data, no employer secrets).
- **Security** — session tampering; invalid input handling; malicious uploads; CSRF; security headers.
- **Performance** — production build validation; image optimization; query efficiency; Core Web Vitals checks.

Rule: never claim a feature is tested unless a passing test proves it.

---

## 14. IMPLEMENTATION PHASES

Complete and validate each phase — including its Definition of Done — before starting the next.

**Phase 0 — Inspection and plan**
- Inspect the workspace/repository; identify the environment's available database, storage and tooling; identify existing compatible dependencies; present the implementation plan and list missing credentials or configuration requirements.
- DoD: environment report written; adapter configuration chosen; plan and open questions recorded.

**Phase 1 — Foundation**
- Initialize/verify Next.js, TypeScript (strict), Tailwind, shadcn/ui; implement the design tokens of Section 4; build the public layout (navigation, footer, theme toggle, command palette), the admin layout shell, and the monogram/wordmark.
- DoD: production build passes; navigation, theme and palette work; tokens documented.

**Phase 2 — Public website**
- All public routes with realistic seeded content from the Fact Freeze; responsive behavior; loading, empty and error states.
- DoD: every route renders without errors at 320px, 768px and 1440px; placeholders registered in `PROJECT-PLACEHOLDERS.md`.

**Phase 3 — Database and backend**
- Prisma schema, migrations, seed; storage, email and AI adapters; auth module; contact pipeline; `.env.example`.
- DoD: migrations run cleanly; seed data matches the Fact Freeze; the contact flow works end-to-end in sandbox mode.

**Phase 4 — Admin authentication and CMS**
- Secure admin login; dashboard; all 22 modules with the unified UX standards; audit logging; inquiry CRM; media library; availability settings.
- DoD: full CRUD verified per module; unauthorized access is blocked; the audit trail records mutations.

**Phase 5 — Ask Shraddhanand AI**
- Provider abstraction; knowledge ingestion; embedding generation; vector storage; hybrid retrieval; grounded streaming chat (widget plus page); citations; guardrails; admin AI controls; the eval suite.
- DoD: `npm run ai:eval` passes; provider-failure fallback verified; rate limits enforced.

**Phase 6 — Quality and production readiness**
- Responsive and accessibility passes; SEO (metadata, OG images, sitemap, robots, JSON-LD, RSS); performance optimization; security checklist review; automated test suite; deployment guides.
- DoD: every acceptance criterion in Section 15 checked; production deployment guide complete.

---

## 15. FINAL ACCEPTANCE CRITERIA

The application is complete only when all of the following hold:

1. All specified public pages work at mobile, tablet and desktop breakpoints.
2. The website matches the v2 design system (tokens, typography, states, motion).
3. All Fact Freeze information is represented accurately.
4. Projects are fully managed through the Admin Panel.
5. Research is fully managed through the Admin Panel.
6. Blog publishing, drafting and archiving work end-to-end.
7. The active resume PDF can be replaced through the Admin Panel.
8. Contact inquiries are stored securely and managed in the lightweight CRM.
9. The Admin Panel is protected by server-side authorization on every operation.
10. All public website content is manageable through the Admin Panel.
11. Employment and freelance availability operate independently and reflect live across the site.
12. Ask Shraddhanand AI answers only from verified knowledge.
13. AI responses never invent professional information.
14. AI provider failures degrade gracefully; the website never breaks.
15. Media uploads work with validation and safe deletion.
16. SEO metadata, sitemap, robots, RSS and dynamic Open Graph images are implemented.
17. Responsive design passes at 320px, 768px, 1024px and 1440px.
18. Database migrations run cleanly; the seed script is idempotent.
19. Automated tests pass, including the AI golden-question eval.
20. No critical security issues remain (Section 11 checklist verified).
21. Dark and system themes work with persistence and no flash of wrong theme.
22. The command palette searches pages and content from the keyboard.
23. AI chat streams responses with citations and captures feedback.
24. Blog articles have a table of contents, reading progress, view counters and related posts.
25. Testimonials and FAQ are admin-managed; only genuine, consented testimonials display.
26. The audit log records admin mutations; sessions can be reviewed and revoked.
27. The project runs end-to-end in the sandbox with zero external credentials, and the production swap is documented.

---

## 16. FINAL DELIVERABLES

- Complete source code.
- Prisma schema and migrations.
- Seed scripts.
- `.env.example` covering both sandbox and production modes.
- README with architecture overview and the adapter map.
- Installation and local development guide.
- Admin bootstrap guide (first-admin setup, password change).
- AI configuration guide (provider setup, knowledge ingestion, running the eval suite).
- Storage and email configuration guide.
- Supabase/production swap guide.
- Vercel deployment guide.
- Test report.
- Security checklist summary.
- `PROJECT-PLACEHOLDERS.md` (every placeholder and how to resolve it).
- Known limitations.
- Production readiness checklist.

---

## 17. ABSOLUTE RULES

**Never**
- Fabricate facts, metrics, achievements, publications, clients or testimonials.
- Expose secrets, API keys or the AI system prompt.
- Publish confidential employer (MDL / Mazagon Dock) or client information.
- Block the build on missing external credentials.
- Rely on hidden frontend routes as a security mechanism.
- Use localStorage as the authoritative source for portfolio content (preferences only).
- Skip a phase's Definition-of-Done gate.
- Use generic stock photography in place of genuine project screenshots.

**Always**
- Verify facts against Section 3.4 before rendering them.
- Validate input server-side; audit admin mutations.
- Mark unknowns as placeholders and register them.
- Keep business logic out of UI components.
- Keep the website fully functional when the AI assistant is disabled or its provider is down.
- Build for long-term maintainability, not just a visually impressive demonstration.

Start with Phase 0: inspect the workspace and present the implementation plan. Do not skip architectural planning or security considerations.
