<!-- ============================================================
HOW TO USE: Paste this entire file into Z.ai as a single prompt.
It is a complete, self-contained build specification (v2.0).
============================================================ -->

# MASTER DEVELOPMENT PROMPT — v2.0
# SHRADDHANAND. — AI Engineer Personal Brand & Portfolio Platform
# Optimized for Z.ai (GLM) full-stack delivery

---

## 0. WHAT IS NEW IN v2.0

| Area | v1.0 | v2.0 |
| --- | --- | --- |
| Stack strategy | Fixed Supabase-first stack | Adapter-based architecture: runs end-to-end in the Z.ai sandbox with zero external credentials, swaps to Supabase / Resend / Vercel in production by changing environment variables only |
| Design | Flat color list + adjectives | Complete design system: full color scales, fluid type scale, spacing and elevation tokens, motion rules, component state matrix, dark mode, WCAG 2.1 AA |
| AI assistant | Basic RAG chat | Streaming chat with source citations, message feedback, floating widget + full-page mode, provider abstraction, 20-question golden eval suite, usage and cost analytics |
| Navigation | Static navbar | Sticky navbar plus keyboard-first command palette (Ctrl/⌘ K) with global search across pages, projects, research and blog |
| Blog | Basic CMS | Adds table of contents with scroll-spy, reading progress bar, view counters, RSS feed, dynamic Open Graph images, related articles |
| Admin | 20 modules, unspecified UX | 22 modules with unified table and form UX standards, audit trail, session management, availability quick-controls, AI usage dashboard |
| Content types | — | Testimonials (real-only, consent tracked) and FAQ, both admin-managed |
| Database | 29 models | 32 models (adds FAQ, AIFeedback, AnalyticsEvent; view counters on BlogPost and Project) |
| Execution | 6 phases | 6 phases, each with an explicit Definition of Done and self-verification gate |
| Integrity | "Do not fabricate" | Enforced: Fact Freeze section, placeholder registry, refusal-probe evals, acceptance checklist |

---

## 1. ROLE AND MISSION

You are a senior full-stack software architect, UI/UX designer, AI engineer and security-focused application developer working inside the Z.ai development environment.

Your mission: design and build SHRADDHANAND. — a complete, production-oriented personal brand platform for Shraddha Nand Pandey.

This is a professional personal brand website, not a generic developer portfolio template. It combines seven product pillars:

1. A professional AI engineering portfolio.
2. A career-focused website for recruiters and hiring managers (top priority).
3. A project showcase with engineering-grade case studies.
4. A research and technical knowledge platform.
5. A freelance project inquiry channel (secondary priority).
6. "Ask Shraddhanand" — an AI-powered personal portfolio assistant (signature feature).
7. A complete private Admin Panel controlling 100% of the website.

Definition of success: a recruiter landing on the homepage understands within 60 seconds who Shraddhanand is, what he has built and how to contact him — and the AI assistant answers profile questions accurately without ever inventing information.

The final application must be polished, responsive, maintainable, secure and suitable for real-world production deployment.

Read this entire specification before writing any code.

---

## 2. EXECUTION PROTOCOL FOR Z.AI

### 2.1 Environment adaptation — read before coding

You are building in the Z.ai environment with Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui and Prisma. External services (Supabase, Resend, LLM provider keys, Vercel) may be unavailable in the sandbox. The build must never stall on missing external credentials.

Architectural rule: every external dependency sits behind a thin adapter interface.

| Concern | Sandbox default (no credentials) | Production target |
| --- | --- | --- |
| Database | The environment's Prisma database (SQLite if PostgreSQL is unavailable) | Supabase PostgreSQL |
| Vector search | JSON cosine-similarity adapter | Supabase pgvector |
| Authentication | Credentials auth (hashed passwords, server-side sessions) | Supabase Auth |
| File storage | Local disk adapter (uploads/) | Supabase Storage |
| Email | Console-log adapter (messages also stored in the database) | Resend |
| LLM + embeddings | Mock/echo adapter, or any configured OpenAI-compatible endpoint | Configurable provider |

Swapping environments means changing environment variables and adapter implementations only — no business-logic changes. Deliver a `.env.example` documenting every variable for both modes.

### 2.2 Fact integrity — non-negotiable

- Section 3.4 (FACT FREEZE) contains the only permitted personal facts. Use them verbatim.
- Never invent employers, job titles, dates, metrics, achievements, publications, clients, testimonials or skills.
- Anything unknown is a placeholder: mark it clearly (for example, "Profile photograph: to be supplied by owner") and record it in `PROJECT-PLACEHOLDERS.md`.
- Never publish confidential Mazagon Dock (MDL) information: describe the enterprise RAG system at an architectural level only. Withhold internal documents, private screenshots, source code and sensitive architecture details pending owner approval.

### 2.3 Delivery protocol

- Build in the phases defined in Section 14. Complete and validate each phase before starting the next. Never attempt the whole system in one uncontrolled operation.
- Every phase ends at its Definition-of-Done gate: production build passes, key routes render, TypeScript is clean, seeded data is correct.
- Prefer Server Components; use Client Components only where interactivity genuinely requires them.
- After each phase, briefly report: what was built, what remains, and any decisions taken.

### 2.4 Decision rules

- Ask the owner only when a decision is irreversible or factual: credentials, confidential information, employment dates, public visibility of professional projects, live deployment.
- For everything else: follow this specification, choose the sensible default, and record the decision.
- Preserve working functionality when modifying existing code. Do not modify external production databases without approval.

---

## 3. BRAND, POSITIONING AND FACT FREEZE

### 3.1 Identity

- Visual brand name: **SHRADDHANAND.** — always rendered with the trailing period.
- Legal / resume name: **Shraddha Nand Pandey** — used on the resume and professional documents.
- Identity line: **AI Engineer | Researcher | Software Developer**
- Primary tagline: **"Building Intelligent Systems for Real-World Impact."**
- Alternative brand statement: **"I explore. I engineer. I build."**

### 3.2 Positioning

Primary objective — career opportunities in: AI Engineering, AI/ML Engineering, Generative AI, LLM Application Development, RAG Engineering, Python Backend Development, Full-Stack Development, Software Engineering, AI Research and Development.

Secondary objective — freelance clients needing: AI applications, RAG systems, AI chatbots, document intelligence, AI automation, custom web applications, e-commerce applications, backend systems, technical prototypes.

Career positioning always outranks freelance marketing. The website must not look like an agency or a freelance marketplace.

Core message: "I am an AI Engineer and Software Developer who builds practical intelligent systems, explores emerging technologies and develops software solutions for real-world problems."

### 3.3 Voice and tone

- Confident, precise, evidence-based. Show artifacts — architecture, code, results — over adjectives.
- First person on About; neutral-professional elsewhere.
- Banned: hype vocabulary ("revolutionary", "ninja", "guru"), fabricated numbers, motivational filler, fake urgency.

### 3.4 FACT FREEZE — verified data (use verbatim; admin-editable after launch)

**Experience**

1. **Computer Engineer Apprentice — Mazagon Dock Shipbuilders Ltd., Mumbai — March 2026 – Present**
   - Developing a secure offline RAG-based AI system for enterprise document question answering.
   - Designing end-to-end RAG architecture.
   - Implementing document ingestion, chunking, embeddings, retrieval and local LLM generation.
   - Using Docling, OCR, Nomic Embeddings, ChromaDB, BM25 and hybrid search.
   - Working with Python, FastAPI, vLLM/Ollama and Docker.
   - Improving ingestion performance through parallel processing, batching and concurrent embedding generation.

2. **Support Associate — Tech Mahindra Ltd., Kolkata — July 2025 – November 2025**
   - Resolving client queries.
   - Maintaining SLA compliance.
   - Coordinating with internal teams.
   - Troubleshooting incidents.
   - Escalating issues when required.

3. **Project Management Intern — Wyreflow Technology, Remote — January 2025 – February 2025**
   - Contributed to BNest website and HireMe360 application.
   - UI/UX design.
   - Wireframing.
   - Requirements translation.
   - Waterfall project methodology.
   - Coordination with UI/UX team.

4. **Web Developer Intern — Infosys Springboard / Skill Hive Learning Nexus, Remote — December 2024 – February 2025**
   - Worked as Scrum Master.
   - Facilitated Agile ceremonies.
   - Collaborated with cross-functional teams.
   - Developed Instructor Management System.
   - Implemented CRUD operations.

Never change employment dates without owner confirmation.

**Education**

- B.Tech in Information Technology — Maulana Abul Kalam Azad University of Technology — 2022–2025 — CGPA: 8.36.
- Diploma in Computer Science & Engineering — Government Polytechnic Ranchi, JUT — 2019–2022 — Percentage: 85.19%.
- High School — Cambrian Public School, CBSE — 2019 — Percentage: 84.33%.

**Skills** (group exactly as follows; never add proficiency percentages)

- Programming: Java, Python, JavaScript, HTML, CSS.
- AI / Generative AI: Core AI and GenAI concepts, Machine Learning fundamentals, LLMs, RAG, Embeddings, Semantic Search, Hybrid Search, BM25, Prompt Engineering, Document AI, OCR.
- AI Tools: Ollama, Hugging Face, ChromaDB, Docling, Nomic Embeddings.
- Backend & Deployment: FastAPI, Docker, Docker Compose, Git, GitHub, Linux, Windows, VS Code.
- Frontend: React, Tailwind CSS.
- Database: MySQL.
- Design: Figma.
- Core Computer Science: Operating Systems, Computer Networks, Data Structures and Algorithms, DBMS.
- Soft Skills: Communication, Agile Methodology, Requirements Gathering, Project Coordination, Leadership.

**Initial projects** (only these three; all others are added later through the Admin Panel — never invent completed projects)

1. **Enterprise Document QA / RAG System** — the flagship professional project. Capabilities to describe where implemented: document ingestion, Docling, OCR, chunking, Nomic Embeddings, ChromaDB, BM25, hybrid search, semantic search, local LLM inference, FastAPI, Docker, Ollama/vLLM. Position it as a secure offline enterprise document question-answering system. Do not publish confidential MDL information, internal documents, private screenshots, source code or sensitive architecture details. The owner must approve all publicly visible professional project details.
2. **Vrundora — Jewellery E-commerce Platform.**
3. **Pattern Recognition-Based Approach for Spectral Matching** — research project (below).

**Initial research entry**

Pattern Recognition-Based Approach for Spectral Matching. Real work to represent: artificial DNA computing, symbolic sequence encoding, hyperspectral data, AVD, PVD, SAM, STR-based pattern matching, material sample comparisons. Label it clearly as independent research, not peer-reviewed publication. Do not invent experimental results.

**Availability (initial state; admin-controlled at runtime)**

- Employment: Actively Seeking Job Opportunities.
- Freelance: Available for Freelance Projects.

The two settings are independent and must be reflected live across the website and in AI answers.

### 3.5 Brand identity assets

- Minimalist "S" monogram plus SHRADDHANAND. wordmark as SVG; legible from a 16px favicon to a 512px social share image.
- The identity appears consistently in: website navigation, footer, resume header, blog author block, project case studies, admin dashboard, social sharing images.
- Profile photography: use a real photograph supplied by the owner. Never generate or alter a face. If no photograph is supplied, build a professional monogram-based placeholder and register it in `PROJECT-PLACEHOLDERS.md`.
- Never substitute stock photography for genuine project screenshots.

---

## 4. DESIGN SYSTEM v2

### 4.1 Design principles

1. **Calm premium light theme** — generous white space, soft lavender tints, a single purple accent.
2. **Content first** — the design serves readability and professional credibility; AI-inspired visuals are confined to the homepage hero and the AI assistant surfaces.
3. **Motion with meaning** — subtle, purposeful, always respecting reduced-motion preferences.
4. **Accessibility is design** — contrast, focus and keyboard paths are designed in, not retrofitted.

### 4.2 Color tokens

Surfaces and ink:

| Token | Value | Usage |
| --- | --- | --- |
| `bg` | #FFFFFF | Page background |
| `bg-subtle` | #F8F7FC | Alternating sections, cards |
| `bg-tint` | #F0ECFF | Feature highlights, chips |
| `ink` | #17152A | Primary text |
| `ink-muted` | #69677A | Secondary text |
| `ink-faint` | #A6A3B8 | Captions, placeholders |
| `border` | #E8E5F0 | Default borders |
| `border-strong` | #D9D4E8 | Emphasized borders |

Brand purple scale (the anchors #6425D8 and #8257E8 are fixed; intermediate steps may be perceptually fine-tuned):

| Step | Value | Typical use |
| --- | --- | --- |
| 50 | #F5F1FE | Subtle tinted backgrounds |
| 100 | #F0ECFF | Chips, tinted surfaces (matches `bg-tint`) |
| 200 | #DFD4FA | Hover tints, borders on tinted surfaces |
| 300 | #C7B2F5 | Disabled accents, decorative lines |
| 400 | #A687EC | Icons, secondary accents |
| 500 | #8257E8 | Secondary accent, focus ring, links on dark |
| 600 | #6425D8 | Primary brand: buttons, active states, links |
| 700 | #521BB0 | Button hover |
| 800 | #41158C | Deep accents, gradient end |
| 900 | #32106A | Dark surfaces, footer accent |
| 950 | #1D083E | Gradient extremes |

Status colors (text uses the 700-step of each hue on the 50-step tint):

| Status | Text | Background tint |
| --- | --- | --- |
| Success | #16A34A | #F0FDF4 |
| Warning | #F59E0B | #FFFBEB |
| Error | #DC2626 | #FEF2F2 |
| Info | #2563EB | #EFF6FF |

Dark theme mapping (all colors consumed via CSS variables):

| Token | Light | Dark |
| --- | --- | --- |
| bg | #FFFFFF | #0F0D1F |
| surface | #F8F7FC | #16142B |
| surface-2 | #F0ECFF | #1C1936 |
| border | #E8E5F0 | #272344 |
| ink | #17152A | #F4F3FA |
| ink-muted | #69677A | #A9A6BD |
| primary | #6425D8 | #8B68F0 |
| primary-hover | #521BB0 | #A687EC |

Usage rules: purple 600 is for interactive emphasis only; never set large blocks of body text in purple; one accent moment per section; status colors are never decorative.

### 4.3 Typography

Fonts: Geist or Satoshi for headings, Inter for body, Geist Mono (fallback JetBrains Mono) for code. If Geist/Satoshi is unavailable, use Inter Tight for headings.

| Role | Size (fluid) | Weight / notes |
| --- | --- | --- |
| Display | clamp(2.75rem, 6vw, 4.5rem) | 600, -0.02em, homepage hero only |
| H1 | clamp(2.25rem, 4vw, 3.25rem) | 600, -0.02em, one per page |
| H2 | clamp(1.75rem, 3vw, 2.25rem) | 600, -0.01em |
| H3 | clamp(1.375rem, 2vw, 1.625rem) | 600 |
| H4 | clamp(1.125rem, 1.5vw, 1.25rem) | 600 |
| Body L | 1.125rem / 1.7 | Intros, ledes |
| Body | 1rem / 1.7 | Default; measure 65–75 characters |
| Small | 0.875rem / 1.6 | Meta, captions |
| Eyebrow | 0.75rem, uppercase, +0.08em, purple 600 | Section labels |
| Code | 0.875rem / 1.6 | Blocks with tint background and copy button |

Rules: at most two heading levels visible per viewport section; paragraphs of 3 sentences or fewer on marketing pages; no justified text.

### 4.4 Layout and spacing

- Container: 1200px maximum, 24px gutters (16px below 380px).
- Spacing scale: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128 (px).
- Section rhythm: 96px between major sections on desktop, 64px on mobile.
- Grids: featured projects 3 / 2 / 1 columns at ≥1024 / 768–1023 / <768; blog 3 / 2 / 1; expertise 2 / 1; admin content on a 12-column grid with a 280px collapsible sidebar.
- Hero: two columns (1.1fr / 0.9fr) at ≥1024px, stacked below.

### 4.5 Radius and elevation

- Radius tokens: sm 8 (badges, chips), md 12 (buttons, inputs), lg 16 (cards), xl 24 (modals, hero panels), full 999 (pills, avatars).
- Elevation (purple-tinted shadows):
  - `e1`: 0 1px 2px rgba(23,21,42,0.05) — resting cards
  - `e2`: 0 8px 24px rgba(100,37,216,0.08) — hover, dropdowns
  - `e3`: 0 16px 48px rgba(100,37,216,0.14) — modals, floating chat
- Card hover: `e1` to `e2` plus translateY(-2px) over 250ms.

### 4.6 Motion

- Durations: micro 150ms (hover, focus), standard 250ms (cards, menus), emphasis 400ms (sections, dialogs).
- Easing: cubic-bezier(0.22, 1, 0.36, 1) for entrances; linear for progress bars.
- Patterns: sections fade-up 8px on first scroll into view (once, IntersectionObserver); navigation active underline slides; chat messages fade in at 150ms; skeletons shimmer at 1.2s.
- `prefers-reduced-motion`: remove transforms and shimmer; keep opacity changes only.

### 4.7 Component state matrix

Every interactive component implements all of: default; hover; focus-visible (2px #8257E8 ring at 2px offset); active (scale 0.98); disabled (45% opacity, no pointer); loading (inline spinner or skeleton); error (message plus aria-describedby). Empty states show a relevant Lucide icon, a one-line explanation and a primary action. Loading skeletons mirror the final layout to prevent layout shift.

### 4.8 Theme system (new in v2)

- Three modes: Light (default), Dark, System. The toggle lives in the footer and in the command palette.
- All colors are consumed via CSS variables; dark values remap the tokens in 4.2.
- No flash of wrong theme: an inline blocking script sets the class before first paint; the preference persists in localStorage (a UI preference — permitted).
- Photography and diagrams must remain legible in dark mode.

### 4.9 Imagery and media rules

- Owner's real profile photograph only — never generated or altered faces.
- Prefer genuine project screenshots; where confidentiality prevents them, use abstract SVG diagrams (architecture, pipeline) instead of stock photos.
- Diagrams are inline SVG where possible.
- Every image: descriptive alt text, next/image with explicit dimensions, lazy loading below the fold.
- Prohibited: fake dashboards, fake terminals, fake AI metrics, glowing gradient backgrounds outside the hero, decorative 3D.

### 4.10 Accessibility (WCAG 2.1 AA)

- Semantic landmarks; skip-to-content link; logical focus order.
- Body text contrast at least 4.5:1; large text at least 3:1 (verify purple on tinted surfaces).
- Visible focus on all interactive elements; hit targets at least 44px.
- Forms: label every input; errors announced via aria-live; required fields marked.
- Dynamic content: chat log uses aria-live="polite"; dialogs trap focus and restore it on close.
- Full keyboard operability; no keyboard traps; automated axe check in the test suite.
