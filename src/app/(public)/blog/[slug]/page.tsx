import { ArrowLeft, CalendarDays, Clock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BrandMark } from "@/components/brand/BrandMark";
import { StatusBadge } from "@/components/public/StatusBadge";
import { CodeBlock, CopyLinkButton } from "@/components/public/blog/CodeBlock";
import { ReadingProgress } from "@/components/public/blog/ReadingProgress";
import { TableOfContents } from "@/components/public/blog/TableOfContents";
import { readingTime, tableOfContents } from "@/lib/content/blog";
import { getPostBySlug, getPublishedPosts } from "@/lib/content-db";
import type { BlogPost } from "@/lib/content/types";
import { breadcrumbJsonLd, buildMetadata, JsonLd, SITE_URL } from "@/lib/seo";
import { SITE } from "@/lib/site";

/**
 * Blog article template (v2 §7.7, Phase 2 §9). Fully implemented — TOC
 * with scroll-spy, reading progress, prose styling, author block, reading
 * time, related articles and share links — and renders only for real,
 * published posts. Unknown slugs render the branded not-found (PH-18: no
 * fabricated articles, no invented author credentials).
 */

export async function generateStaticParams() {
  return (await getPublishedPosts()).map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) return buildMetadata({ title: "Article not found", description: "", path: `/blog/${slug}` });
  return buildMetadata({
    title: post.title,
    description: post.excerpt,
    path: `/blog/${post.slug}`,
    type: "article",
  });
}

function ArticleBody({ post }: { post: BlogPost }) {
  return (
    <div className="flex flex-col gap-5">
      {post.blocks.map((block) => {
        switch (block.kind) {
          case "h2":
            return (
              <h2 key={block.id} id={block.id} className="scroll-mt-24 text-h3 font-semibold uppercase tracking-[0.04em] text-foreground">
                {block.text}
              </h2>
            );
          case "h3":
            return (
              <h3 key={block.id} id={block.id} className="scroll-mt-24 text-h4 font-semibold uppercase tracking-[0.03em] text-foreground">
                {block.text}
              </h3>
            );
          case "code":
            return <CodeBlock key={block.code.slice(0, 40)} language={block.language} code={block.code} />;
          case "list":
            return (
              <ul key={block.items.join("|").slice(0, 40)} className="flex flex-col gap-2">
                {block.items.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 leading-relaxed text-ink-muted">
                    <span aria-hidden="true" className="mt-2.5 size-1.5 shrink-0 rounded-none bg-foreground/60" />
                    <span className="min-w-0 break-words">{item}</span>
                  </li>
                ))}
              </ul>
            );
          default:
            return (
              <p key={block.text.slice(0, 40)} className="leading-relaxed text-ink-muted">
                {block.text}
              </p>
            );
        }
      })}
    </div>
  );
}

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) notFound();

  const toc = tableOfContents(post);
  const minutes = readingTime(post);
  const url = new URL(`/blog/${post.slug}`, SITE_URL).toString();
  const shareText = encodeURIComponent(post.title);
  const allPosts = await getPublishedPosts();
  const related = allPosts.filter((item) => item.slug !== post.slug && item.category === post.category).slice(0, 3);

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Blog", path: "/blog" },
          { name: post.title, path: `/blog/${post.slug}` },
        ])}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BlogPosting",
          headline: post.title,
          description: post.excerpt,
          datePublished: post.publishedAt,
          dateModified: post.updatedAt ?? post.publishedAt,
          author: { "@type": "Person", name: SITE.legalName, url: SITE_URL },
          url,
        }}
      />

      <ReadingProgress />

      <article className="bg-background">
        <div className="mx-auto max-w-[1200px] px-6 py-12 max-[380px]:px-4 lg:py-16">
          <Link
            href="/blog"
            className="inline-flex min-h-11 items-center gap-2 rounded-none px-2 font-mono text-xs font-medium uppercase tracking-[0.12em] text-ink-muted outline-none transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            All articles
          </Link>

          <header className="mt-6 flex max-w-3xl flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge label={post.category} tone="neutral" />
              {post.tags.map((tag) => (
                <StatusBadge key={tag} label={`#${tag}`} tone="muted" className="py-1" />
              ))}
            </div>
            <h1 className="text-h1 font-semibold uppercase tracking-[0.04em] text-foreground">
              {post.title}
            </h1>
            <p className="text-body-l text-ink-muted">{post.excerpt}</p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-xs uppercase tracking-[0.08em] text-ink-faint">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-4" aria-hidden="true" />
                <time dateTime={post.publishedAt}>{post.publishedAt}</time>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="size-4" aria-hidden="true" />
                {minutes} min read
              </span>
            </div>
          </header>

          <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_260px]">
            <div className="min-w-0">
              <ArticleBody post={post} />

              {/* Author block (v2 §7.7) */}
              <aside className="mt-12 flex flex-col gap-3 rounded-none border border-border bg-bg-subtle p-6 sm:flex-row sm:items-center">
                <span className="flex size-14 shrink-0 items-center justify-center rounded-none border border-border-strong bg-card">
                  <BrandMark variant="mark" size={34} />
                </span>
                <div>
                  <p className="font-heading font-semibold uppercase tracking-[0.04em] text-foreground">
                    {SITE.legalName}
                  </p>
                  <p className="text-sm leading-relaxed text-ink-muted">
                    {SITE.identityLine}. Writes about practical AI systems, RAG and software
                    engineering.
                  </p>
                </div>
              </aside>

              {/* Share links */}
              <section aria-labelledby="share" className="mt-10">
                <h2 id="share" className="text-h4 font-semibold uppercase tracking-[0.04em] text-foreground">
                  Share this article
                </h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a
                    href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center rounded-none border border-border bg-card px-4 font-mono text-xs font-medium uppercase tracking-[0.1em] text-ink-muted outline-none transition-colors hover:border-foreground hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    Share on LinkedIn
                  </a>
                  <a
                    href={`https://twitter.com/intent/tweet?text=${shareText}&url=${encodeURIComponent(url)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center rounded-none border border-border bg-card px-4 font-mono text-xs font-medium uppercase tracking-[0.1em] text-ink-muted outline-none transition-colors hover:border-foreground hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    Share on X
                  </a>
                  <a
                    href={`mailto:?subject=${shareText}&body=${encodeURIComponent(url)}`}
                    className="inline-flex min-h-11 items-center rounded-none border border-border bg-card px-4 font-mono text-xs font-medium uppercase tracking-[0.1em] text-ink-muted outline-none transition-colors hover:border-foreground hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    Share by email
                  </a>
                  <CopyLinkButton url={url} />
                </div>
              </section>

              {/* Related articles */}
              {related.length > 0 ? (
                <section aria-labelledby="related" className="mt-12">
                  <h2 id="related" className="text-h4 font-semibold uppercase tracking-[0.04em] text-foreground">
                    Related articles
                  </h2>
                  <div className="mt-4 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                    {related.map((item) => (
                      <Link
                        key={item.slug}
                        href={`/blog/${item.slug}`}
                        className="min-w-0 break-words rounded-none border border-border bg-card p-5 outline-none transition-all duration-250 hover:-translate-y-0.5 hover:border-foreground/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                      >
                        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
                          {item.category}
                        </p>
                        <h3 className="mt-1.5 font-heading text-h4 font-semibold uppercase tracking-[0.03em] text-foreground">
                          {item.title}
                        </h3>
                      </Link>
                    ))}
                  </div>
                </section>
              ) : null}
            </div>

            {/* TOC sidebar */}
            <div className="hidden lg:block">
              <div className="branded-scrollbar sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto">
                <TableOfContents entries={toc} />
              </div>
            </div>
          </div>

          <p className="mt-12 border-t border-border pt-6 text-sm text-ink-muted">
            Questions or feedback? Reach me at{" "}
            <a
              href={`mailto:${SITE.email}`}
              className="font-medium text-foreground underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              {SITE.email}
            </a>
            .
          </p>
        </div>
      </article>
    </>
  );
}
