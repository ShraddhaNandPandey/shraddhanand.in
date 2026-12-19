import type { Metadata } from "next";
import { LearningExplorer } from "@/components/public/LearningExplorer";
import { LearningMicroFooter } from "@/components/public/LearningMicroFooter";
import { getPublishedLearningFeed, getTodayIso } from "@/lib/learning-db";
import { getPublicBillingConfig } from "@/lib/razorpay";
import { breadcrumbJsonLd, buildMetadata, JsonLd } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildMetadata({
  title: "Daily Learning",
  description:
    "Daily engineering learning library by Shraddha Nand Pandey — AI, LLMs, RAG, automation, and software concepts explained in simple, plain English.",
  path: "/learning",
});

export default async function LearningPage() {
  const { entries, stats, viewer } = await getPublishedLearningFeed();
  const todayIso = getTodayIso();
  const billing = getPublicBillingConfig();

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Daily Learning", path: "/learning" },
        ])}
      />
      <section className="bg-background" aria-label="Daily learning library">
        <div className="mx-auto max-w-[1200px] px-6 py-7 max-[380px]:px-4 lg:py-9">
          <LearningExplorer
            entries={entries}
            stats={stats}
            todayIso={todayIso}
            viewer={viewer}
            billing={billing}
          />
        </div>
      </section>
      <LearningMicroFooter />
    </>
  );
}
