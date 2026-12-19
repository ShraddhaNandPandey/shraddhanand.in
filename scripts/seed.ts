/**
 * Idempotent seed (Master Prompt v2 §10) — run: `bun scripts/seed.ts`
 *
 * Seeds: Profile (Fact Freeze verbatim), SiteSettings, Navigation, HomeSection
 * defaults, the Fact Freeze projects/research/services/experience/education/
 * skills, AI configuration defaults (Phase 5 prep) and knowledge-source
 * visibility rows.
 *
 * NEVER seeds: admin credentials (first admin arrives via the one-time setup
 * flow, AD-05), blog posts (PH-18), testimonials (PH-14), FAQs (PH-15),
 * pricing or inquiries. Re-running is always safe.
 *
 * Content source of truth: src/lib/content/* (Fact Freeze verbatim + owner-
 * supplied values reconciled in PROJECT-PLACEHOLDERS.md §A2).
 */
import { db } from "../src/lib/adapters/db";
import { fromJson, toJson } from "../src/lib/serialize";
import { SITE, NAV_ITEMS, FOOTER_COLUMNS } from "../src/lib/site";
import { PROJECTS } from "../src/lib/content/projects";
import { RESEARCH } from "../src/lib/content/research";
import { ROLES, EDUCATION } from "../src/lib/content/experience";
import { SKILL_GROUPS, SERVICES } from "../src/lib/content/skills";
import { SUGGESTED_QUESTIONS } from "../src/lib/content/ai";

const log = (step: string) => console.info(`[seed] ${step}`);

async function seedProfile() {
  const existing = await db.profile.findUnique({ where: { id: "profile" } });
  const data = {
    brandName: SITE.brandName,
    professionalName: SITE.legalName,
    identityLine: SITE.identityLine,
    tagline: SITE.tagline,
    intro: SITE.intro,
    bioTwoLine: SITE.bioTwoLine,
    bioParagraphsJson: toJson([SITE.intro]),
    email: SITE.email,
    linkedinUrl: SITE.linkedin,
    githubUrl: null, // PH-08 — pending owner confirmation, never invented
    socialLinksJson: toJson([{ label: "LinkedIn", href: SITE.linkedin }, { label: "Email", href: `mailto:${SITE.email}` }]),
    location: null,
    photoStatus: "pending", // PH-01 — monogram emblem until a real photo arrives
    employmentStatus: "actively_seeking",
    employmentLabel: "Actively Seeking Job Opportunities",
    freelanceStatus: "available",
    freelanceLabel: "Available for Freelance Projects",
  };
  await db.profile.upsert({ where: { id: "profile" }, create: { id: "profile", ...data }, update: data });
  log("Profile — Fact Freeze identity + availability (PH-01/PH-08 pending)");
}

async function seedSiteSettings() {
  const data = {
    siteName: SITE.brandName,
    siteDescription: SITE.intro,
    contactEmail: SITE.email,
    copyright: `© ${new Date().getFullYear()} Shraddha Nand Pandey`,
    maintenanceMode: false,
    contactFormEnabled: true,
    sitemapEnabled: true,
    analyticsEnabled: true,
    robotsExtraJson: "[]",
    seoOverridesJson: "{}",
  };
  await db.siteSettings.upsert({ where: { id: "site" }, create: { id: "site", ...data }, update: data });
  log("SiteSettings");
}

async function seedNavigation() {
  const count = await db.navigationItem.count();
  if (count > 0) {
    log(`Navigation — skipped (${count} existing rows)`);
    return;
  }
  let order = 0;
  for (const item of NAV_ITEMS) {
    await db.navigationItem.create({
      data: { label: item.label, href: item.href, location: "header", sortOrder: order++, isVisible: true, isExternal: false },
    });
  }
  const locationMap: Record<string, string> = {
    Explore: "footer-explore",
    Services: "footer-services",
    Legal: "footer-legal",
  };
  for (const column of FOOTER_COLUMNS) {
    let footerOrder = 0;
    for (const link of column.links) {
      await db.navigationItem.create({
        data: { label: link.label, href: link.href, location: locationMap[column.heading]!, sortOrder: footerOrder++, isVisible: true, isExternal: false },
      });
    }
  }
  log(`Navigation — ${NAV_ITEMS.length} header + ${FOOTER_COLUMNS.reduce((n, c) => n + c.links.length, 0)} footer items`);
}

const HOME_SECTIONS: { key: string; title: string; description: string; isEnabled: boolean; config: Record<string, unknown> }[] = [
  { key: "hero", title: "Hero", description: "Identity, tagline, availability and profile card.", isEnabled: true, config: {} },
  { key: "snapshot", title: "Professional snapshot", description: "Education, experience, focus areas and core stack.", isEnabled: true, config: {} },
  {
    key: "projects",
    title: "Featured projects",
    description: "Admin-curated featured projects.",
    isEnabled: true,
    config: { featuredProjectSlugs: PROJECTS.filter((p) => p.featured).map((p) => p.slug), featuredCount: 2 },
  },
  { key: "expertise", title: "Technical expertise", description: "Capability areas grounded in Fact Freeze skills.", isEnabled: true, config: {} },
  { key: "experience", title: "Experience highlights", description: "Most recent roles.", isEnabled: true, config: { count: 3 } },
  {
    key: "research",
    title: "Research highlights",
    description: "Independent research.",
    isEnabled: true,
    config: { featuredResearchSlug: RESEARCH[0]?.slug ?? null },
  },
  { key: "ai", title: "Ask Shraddhanand AI", description: "Assistant introduction with suggested questions.", isEnabled: true, config: {} },
  { key: "services", title: "Freelance services", description: "Service cards with availability badges.", isEnabled: true, config: { count: 3 } },
  // PH-18: no posts exist — section stays disabled until the owner publishes.
  { key: "writing", title: "Latest writing", description: "Latest blog articles.", isEnabled: false, config: { count: 3 } },
  { key: "cta", title: "Contact CTA", description: "Three contact pathways.", isEnabled: true, config: {} },
];

async function seedHomeSections() {
  let order = 0;
  for (const section of HOME_SECTIONS) {
    const data = {
      key: section.key,
      title: section.title,
      description: section.description,
      isEnabled: section.isEnabled,
      sortOrder: order++,
      configJson: toJson(section.config),
    };
    await db.homeSection.upsert({ where: { key: section.key }, create: data, update: { sortOrder: data.sortOrder, description: data.description, title: data.title } });
  }
  log(`HomeSection — ${HOME_SECTIONS.length} sections (writing disabled: PH-18)`);
}

const PROJECT_PENDING_SECTIONS: Record<string, string[]> = {
  vrundora: ["problem", "objectives", "approach", "challenges"],
};

async function seedProjects() {
  for (const [index, project] of PROJECTS.entries()) {
    const data = {
      slug: project.slug,
      title: project.title,
      category: project.category,
      status: project.status ?? null,
      summary: project.summary,
      technologiesJson: toJson(project.technologies),
      confidential: project.confidential ?? false,
      featured: project.featured ?? false,
      coverKind: project.cover,
      caseStudyJson: toJson(project.caseStudy),
      pendingSectionsJson: toJson(PROJECT_PENDING_SECTIONS[project.slug] ?? []),
      publicationStatus: "published",
      publishedAt: new Date(),
      sortOrder: index,
    };
    await db.project.upsert({ where: { slug: project.slug }, create: data, update: data });
  }
  log(`Project — ${PROJECTS.length} Fact Freeze projects (MDL confidentiality flag preserved)`);
}

async function seedResearch() {
  for (const entry of RESEARCH) {
    const data = {
      slug: entry.slug,
      title: entry.title,
      status: "In Progress",
      isIndependent: true,
      summary: entry.summary,
      areasJson: toJson(entry.areas),
      categoriesJson: toJson(entry.categories),
      coverKind: entry.cover,
      overviewJson: toJson(entry.detail.overview),
      objectivesText: entry.detail.objectives?.text ?? null,
      objectivesPending: entry.detail.objectives?.pending ?? true,
      methodologyText: entry.detail.methodology?.text ?? null,
      methodologyPending: entry.detail.methodology?.pending ?? true,
      resultsText: entry.detail.results?.text ?? null,
      resultsPending: entry.detail.results?.pending ?? true,
      limitationsText: entry.detail.limitations?.text ?? null,
      limitationsPending: entry.detail.limitations?.pending ?? true,
      publicationStatus: "published",
      publishedAt: new Date(),
    };
    await db.research.upsert({ where: { slug: entry.slug }, create: data, update: data });
  }
  log(`Research — ${RESEARCH.length} entry (independent, no invented results — PH-07)`);
}

async function seedServices() {
  for (const [index, service] of SERVICES.entries()) {
    const data = {
      slug: service.slug,
      name: service.name,
      description: service.description,
      deliverablesJson: toJson(service.deliverables),
      technologiesJson: toJson(service.technologies),
      pricingNote: null, // never fabricated (PH rules)
      sortOrder: index,
      isVisible: true,
      publicationStatus: "published",
    };
    await db.service.upsert({ where: { slug: service.slug }, create: data, update: data });
  }
  log(`Service — ${SERVICES.length} services`);
}

async function seedExperience() {
  const count = await db.experience.count();
  if (count > 0) {
    log(`Experience — skipped (${count} existing rows)`);
    return;
  }
  for (const [index, role] of ROLES.entries()) {
    await db.experience.create({
      data: {
        title: role.title,
        organization: role.organization,
        location: role.location ?? null,
        period: role.period,
        isCurrent: role.current ?? false,
        responsibilitiesJson: toJson(role.responsibilities),
        tagsJson: toJson(role.tags),
        sortOrder: index,
        isVisible: true,
      },
    });
  }
  log(`Experience — ${ROLES.length} Fact Freeze roles (dates never altered)`);
}

async function seedEducation() {
  const count = await db.education.count();
  if (count > 0) {
    log(`Education — skipped (${count} existing rows)`);
    return;
  }
  for (const [index, entry] of EDUCATION.entries()) {
    await db.education.create({
      data: {
        degree: entry.degree,
        institution: entry.institution,
        board: entry.board ?? null,
        period: entry.period,
        score: entry.score,
        scoreLabel: entry.scoreLabel,
        sortOrder: index,
        isVisible: true,
      },
    });
  }
  log(`Education — ${EDUCATION.length} entries`);
}

async function seedSkills() {
  for (const [index, group] of SKILL_GROUPS.entries()) {
    const category = await db.skillCategory.upsert({
      where: { name: group.name },
      create: { name: group.name, sortOrder: index, isVisible: true },
      update: { sortOrder: index },
    });
    for (const [skillIndex, skillName] of group.skills.entries()) {
      const existing = await db.skill.findFirst({ where: { categoryId: category.id, name: skillName } });
      if (!existing) {
        await db.skill.create({ data: { categoryId: category.id, name: skillName, sortOrder: skillIndex, isVisible: true } });
      }
    }
  }
  log(`Skills — ${SKILL_GROUPS.length} groups, exact Fact Freeze grouping`);
}

async function seedAIConfiguration() {
  const data = {
    enabled: true, // Phase 5: grounded assistant live (admin can disable)
    provider: "zai", // probe-verified sandbox default (AD-08)
    model: "glm-4-plus", // runtime probe recorded model
    embeddingModel: "local-tfidf-hash-512", // AD-09 sandbox vectorizer
    systemPrompt: null,
    systemPromptVersion: 1,
    knowledgeSourcesJson: toJson({
      profile: true,
      projects: true,
      research: true,
      experience: true,
      education: true,
      skills: true,
      services: true,
      blog: true,
      faq: true,
      availability: true,
      resume: false, // PH-02 — no approved PDF exists yet
    }),
    retrievalTopK: 6,
    retrievalThreshold: 0.2,
    hybridWeight: 0.5,
    welcomeMessage: "Hi! I'm Shraddha's AI assistant. Ask me about his experience, projects and skills.",
    suggestedQuestionsJson: toJson(SUGGESTED_QUESTIONS),
    rateLimitPer10Min: 10,
    dailyCap: 200,
    maxInputChars: 2000,
    maxOutputTokens: 1024,
  };
  await db.aIConfiguration.upsert({ where: { id: "ai" }, create: { id: "ai", ...data }, update: {} });
  log("AIConfiguration — Phase 5 live defaults (zai, native streaming verified)");
}

async function seedKnowledgeSources() {
  const count = await db.aIKnowledgeDocument.count();
  if (count > 0) {
    log(`AIKnowledgeDocument — skipped (${count} existing rows)`);
    return;
  }
  const sources: { sourceType: string; sourceSlug: string | null; title: string }[] = [
    { sourceType: "profile", sourceSlug: null, title: "Professional profile" },
    ...PROJECTS.map((p) => ({ sourceType: "project", sourceSlug: p.slug, title: p.title })),
    ...RESEARCH.map((r) => ({ sourceType: "research", sourceSlug: r.slug, title: r.title })),
    { sourceType: "experience", sourceSlug: null, title: "Experience timeline" },
    { sourceType: "education", sourceSlug: null, title: "Education" },
    { sourceType: "skills", sourceSlug: null, title: "Skills" },
    ...SERVICES.map((s) => ({ sourceType: "service", sourceSlug: s.slug, title: s.name })),
    { sourceType: "faq", sourceSlug: null, title: "Frequently asked questions" },
    { sourceType: "availability", sourceSlug: null, title: "Availability and contact" },
  ];
  for (const source of sources) {
    await db.aIKnowledgeDocument.create({ data: { ...source, isVisible: true, chunkCount: 0 } });
  }
  log(`AIKnowledgeDocument — ${sources.length} visibility rows (no chunks until Phase 5)`);
}

async function main() {
  log("start");
  await seedProfile();
  await seedSiteSettings();
  await seedNavigation();
  await seedHomeSections();
  await seedProjects();
  await seedResearch();
  await seedServices();
  await seedExperience();
  await seedEducation();
  await seedSkills();
  await seedAIConfiguration();
  await seedKnowledgeSources();

  const counts = {
    profile: await db.profile.count(),
    siteSettings: await db.siteSettings.count(),
    navigation: await db.navigationItem.count(),
    homeSections: await db.homeSection.count(),
    projects: await db.project.count(),
    research: await db.research.count(),
    services: await db.service.count(),
    experience: await db.experience.count(),
    education: await db.education.count(),
    skillCategories: await db.skillCategory.count(),
    skills: await db.skill.count(),
    adminUsers: await db.adminUser.count(),
    blogPosts: await db.blogPost.count(),
    testimonials: await db.testimonial.count(),
    faqs: await db.fAQ.count(),
    inquiries: await db.inquiry.count(),
    aiConfig: await db.aIConfiguration.count(),
    knowledge: await db.aIKnowledgeDocument.count(),
  };
  log(`done — ${JSON.stringify(counts)}`);
  console.info("[seed] No admin user seeded — first admin arrives via /admin/setup (AD-05). No blog posts/testimonials/FAQs/inquiries seeded (PH-18/14/15).");
}

main()
  .catch((error) => {
    console.error("[seed] FAILED", error);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
