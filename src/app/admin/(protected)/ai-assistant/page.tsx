import { guardAdminPage } from "@/lib/admin/page-guard";
import type { Metadata } from "next";
import fs from "node:fs";
import path from "node:path";
import { db } from "@/lib/adapters/db";
import { vectorStore } from "@/lib/adapters/vector";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { ConfigForm, type ConfigField } from "@/components/admin/ConfigForm";
import { KnowledgeSourcesList, type KnowledgeRow } from "@/components/admin/KnowledgeSourcesList";
import { ReindexButton } from "@/components/admin/ReindexButton";
import { saveAIConfigAction } from "@/server/actions/settings";
import { fromJson } from "@/lib/serialize";

export const metadata: Metadata = { title: "AI Assistant" };
export const dynamic = "force-dynamic";

/**
 * AI assistant configuration + live AI operations (v2 §8.7, authorization §15):
 * enable/disable, provider/model (secrets stay in env, never echoed),
 * retrieval parameters, welcome message, suggested questions, per-source
 * knowledge visibility, re-index trigger, usage statistics, feedback review,
 * conversation log viewer and golden-eval results.
 */

type EvalReport = {
  generatedAt?: string;
  provider?: string;
  verdict?: string;
  totals?: { questions?: number; passed?: number; failed?: number };
  criteria?: { id: string; description: string; target: number; actual: number; pass: boolean }[];
  failures?: { question: string; category: string; issues: string[] }[];
};

function loadEvalReport(): EvalReport | null {
  try {
    const filePath = path.join(process.cwd(), "reports", "ai-eval-report.json");
    const raw = fs.readFileSync(filePath, "utf8");
    return JSON.parse(raw) as EvalReport;
  } catch {
    return null;
  }
}

function statCard(label: string, value: string | number, hint?: string) {
  return (
    <div key={label} className="rounded-xl border border-border bg-card p-4 shadow-e1">
      <p className="text-xs font-medium uppercase tracking-wide text-ink-faint">{label}</p>
      <p className="mt-1 font-heading text-2xl font-semibold text-foreground">{value}</p>
      {hint ? <p className="mt-1 text-xs text-ink-faint">{hint}</p> : null}
    </div>
  );
}

export default async function AdminAIAssistantPage() {
  const pageGuard = await guardAdminPage();
  if ("screen" in pageGuard) return pageGuard.screen;

  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [config, knowledge, conversations7d, messages7d, tokens7d, refusals7d, feedbackRows, recentConversations, feedbackAgg] =
    await Promise.all([
      db.aIConfiguration.findUnique({ where: { id: "ai" } }),
      db.aIKnowledgeDocument.findMany({ orderBy: [{ sourceType: "asc" }, { title: "asc" }] }),
      db.aIConversation.count({ where: { createdAt: { gte: weekAgo } } }),
      db.aIMessage.count({ where: { createdAt: { gte: weekAgo }, role: "user" } }),
      db.aIMessage.aggregate({ where: { createdAt: { gte: weekAgo }, role: "assistant" }, _sum: { promptTokens: true, completionTokens: true } }),
      db.aIMessage.count({ where: { createdAt: { gte: weekAgo }, role: "assistant", model: { startsWith: "guardrail:" } } }),
      db.aIFeedback.findMany({ orderBy: { createdAt: "desc" }, take: 8, include: { message: { select: { content: true } } } }),
      db.aIConversation.findMany({ orderBy: { lastMessageAt: "desc" }, take: 8, include: { messages: { orderBy: { createdAt: "asc" }, take: 4, select: { id: true, role: true, content: true } } } }),
      db.aIFeedback.groupBy({ by: ["rating"], _count: { rating: true } }),
    ]);

  if (!config) {
    return (
      <>
        <AdminPageHeader title="AI Assistant" />
        <p className="rounded-lg border border-border bg-card p-4 text-sm text-ink-muted">AI configuration row missing — re-run the seed.</p>
      </>
    );
  }

  const vectorStats = vectorStore.stats();
  const totalChunks = knowledge.reduce((sum, doc) => sum + doc.chunkCount, 0);
  const upCount = feedbackAgg.find((row) => row.rating === "up")?._count.rating ?? 0;
  const downCount = feedbackAgg.find((row) => row.rating === "down")?._count.rating ?? 0;
  const feedbackRatio = upCount + downCount > 0 ? Math.round((upCount / (upCount + downCount)) * 100) : null;
  const evalReport = loadEvalReport();

  const knowledgeRows: KnowledgeRow[] = knowledge.map((doc) => ({
    id: doc.id,
    sourceType: doc.sourceType,
    sourceSlug: doc.sourceSlug,
    title: doc.title,
    isVisible: doc.isVisible,
  }));

  const fields: ConfigField[] = [
    { name: "enabled", label: "Assistant enabled", type: "switch", group: "Assistant", help: "Controls the floating widget and the /ai-assistant page. Disabled → both surfaces show an honest unavailable state." },
    {
      name: "provider", label: "Provider", type: "select", group: "Assistant", required: true,
      options: [
        { value: "mock", label: "Mock (deterministic test responses, never grounded)" },
        { value: "zai", label: "z-ai SDK (sandbox platform provider)" },
        { value: "openai-compatible", label: "OpenAI-compatible endpoint (production)" },
      ],
      help: "API keys are never stored here — AI_API_KEY lives in the environment, server-side only, and is never echoed back.",
    },
    { name: "model", label: "Model", type: "text", group: "Assistant", maxLength: 120 },
    { name: "embeddingModel", label: "Embedding model", type: "text", group: "Assistant", maxLength: 120, help: "Sandbox: local-tfidf-hash-512 (lexical approximation, not neural quality). Production: the provider's embedding model." },
    { name: "welcomeMessage", label: "Welcome message", type: "textarea", group: "Assistant", maxLength: 300, fullWidth: true },
    { name: "suggestedQuestions", label: "Suggested questions", type: "lines", group: "Assistant", fullWidth: true, help: "One question per line (max 12). Questions must be answerable from published content." },
    { name: "retrievalTopK", label: "Retrieval top-k (4–6)", type: "number", group: "Retrieval", help: "Clamped to 4–6 at runtime per the approved architecture." },
    { name: "retrievalThreshold", label: "Similarity threshold (0–1)", type: "number", group: "Retrieval", help: "Fused-score floor — below it the assistant says it does not have enough verified information." },
    { name: "hybridWeight", label: "Hybrid weight (0=keyword, 1=vector)", type: "number", group: "Retrieval" },
    { name: "rateLimitPer10Min", label: "Rate limit / 10 min / IP", type: "number", group: "Guardrails" },
    { name: "dailyCap", label: "Global daily cap", type: "number", group: "Guardrails" },
    { name: "maxInputChars", label: "Max input characters", type: "number", group: "Guardrails" },
  ];

  return (
    <>
      <AdminPageHeader
        title="AI assistant configuration"
        description="Enable/disable, provider and retrieval parameters, welcome message, suggested questions, knowledge-source visibility, re-indexing, usage and feedback."
      />

      {/* Live status */}
      <section aria-labelledby="ai-status-heading" className="mb-8">
        <h2 id="ai-status-heading" className="mb-3 font-heading text-lg font-semibold text-foreground">Live status</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {statCard("Assistant", config.enabled ? "Enabled" : "Disabled", config.provider === "mock" ? "mock provider — responses are NOT grounded" : `provider: ${config.provider}`)}
          {statCard("Knowledge chunks", totalChunks, vectorStats.ready ? `index ready · ${vectorStats.sources} sources` : "index not built yet")}
          {statCard("Conversations (7d)", conversations7d, `${messages7d} visitor messages`)}
          {statCard("Tokens (7d)", (tokens7d._sum.promptTokens ?? 0) + (tokens7d._sum.completionTokens ?? 0), `prompt ${tokens7d._sum.promptTokens ?? 0} · completion ${tokens7d._sum.completionTokens ?? 0}`)}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <ReindexButton chunkCount={totalChunks} />
          <p className="text-xs text-ink-faint">
            Re-collects all published sources, re-chunks changed content, removes stale chunks and rebuilds the vector index.
            Changes to published content also re-index automatically.
          </p>
        </div>
        {config.provider === "mock" ? (
          <p className="mt-3 rounded-lg border border-warn/40 bg-warn-tint p-3 text-sm text-ink">
            The provider is set to <strong>mock</strong>: replies are deterministic echo responses, clearly labeled, and never grounded answers.
          </p>
        ) : null}
      </section>

      <ConfigForm
        fields={fields}
        initial={{
          enabled: config.enabled,
          provider: config.provider,
          model: config.model ?? "",
          embeddingModel: config.embeddingModel ?? "",
          welcomeMessage: config.welcomeMessage ?? "",
          suggestedQuestions: fromJson<string[]>(config.suggestedQuestionsJson, []),
          retrievalTopK: config.retrievalTopK,
          retrievalThreshold: config.retrievalThreshold,
          hybridWeight: config.hybridWeight,
          rateLimitPer10Min: config.rateLimitPer10Min,
          dailyCap: config.dailyCap,
          maxInputChars: config.maxInputChars,
        }}
        save={saveAIConfigAction}
      />

      {/* Knowledge sources */}
      <section aria-labelledby="knowledge-heading" className="mt-10">
        <h2 id="knowledge-heading" className="font-heading text-lg font-semibold text-foreground">Knowledge sources</h2>
        <p className="mb-4 mt-1 text-sm text-ink-muted">
          Visibility of each approved content source in the assistant&apos;s knowledge base. Confidential MDL material, inquiries and admin data are excluded by construction and never appear here.
        </p>
        <KnowledgeSourcesList rows={knowledgeRows} />
      </section>

      {/* Usage + refusals */}
      <section aria-labelledby="usage-heading" className="mt-10">
        <h2 id="usage-heading" className="mb-3 font-heading text-lg font-semibold text-foreground">Usage and guardrails (last 7 days)</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {statCard("Messages (7d)", messages7d, `daily cap ${config.dailyCap}`)}
          {statCard("No-evidence refusals", refusals7d, "deterministic uncertainty responses")}
          {statCard("Feedback (all-time)", feedbackRatio === null ? "—" : `${feedbackRatio}% 👍`, `${upCount} up · ${downCount} down`)}
          {statCard("Rate limit", `${config.rateLimitPer10Min}/10min`, "per IP, in-memory (single instance)")}
        </div>
      </section>

      {/* Feedback review */}
      <section aria-labelledby="feedback-heading" className="mt-10">
        <h2 id="feedback-heading" className="mb-3 font-heading text-lg font-semibold text-foreground">Recent feedback</h2>
        {feedbackRows.length === 0 ? (
          <p className="rounded-lg border border-border bg-card p-4 text-sm text-ink-muted">No visitor feedback yet — ratings and comments will appear here.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {feedbackRows.map((row) => (
              <li key={row.id} className="rounded-lg border border-border bg-card p-3 text-sm">
                <div className="flex items-center gap-2">
                  <span className={row.rating === "up" ? "font-semibold text-success" : "font-semibold text-error"}>
                    {row.rating === "up" ? "👍 Helpful" : "👎 Not helpful"}
                  </span>
                  <span className="text-xs text-ink-faint">{row.createdAt.toISOString().slice(0, 16).replace("T", " ")}</span>
                </div>
                <p className="mt-1 line-clamp-2 text-ink-muted">{row.message.content.slice(0, 200)}</p>
                {row.comment ? <p className="mt-1 text-xs italic text-ink-faint">“{row.comment}”</p> : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Conversation log viewer */}
      <section aria-labelledby="conversations-heading" className="mt-10">
        <h2 id="conversations-heading" className="mb-3 font-heading text-lg font-semibold text-foreground">Recent conversations</h2>
        {recentConversations.length === 0 ? (
          <p className="rounded-lg border border-border bg-card p-4 text-sm text-ink-muted">No conversations yet. Visitor messages are stored in PII-minimal form (emails and phone numbers redacted).</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {recentConversations.map((conversation) => (
              <li key={conversation.id} className="rounded-lg border border-border bg-card p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="truncate text-sm font-medium text-ink">{conversation.title ?? "(untitled)"}</p>
                  <p className="text-xs text-ink-faint">
                    {conversation.messageCount} messages · {conversation.promptTokens + conversation.completionTokens} tokens ·{" "}
                    {conversation.lastMessageAt ? conversation.lastMessageAt.toISOString().slice(0, 16).replace("T", " ") : conversation.createdAt.toISOString().slice(0, 16).replace("T", " ")}
                  </p>
                </div>
                <ul className="mt-2 flex flex-col gap-1">
                  {conversation.messages.slice(0, 4).map((message) => (
                    <li key={message.id} className="line-clamp-1 text-xs text-ink-muted">
                      <span className={message.role === "user" ? "font-semibold text-brand-700 dark:text-brand-300" : "font-semibold text-ink-faint"}>
                        {message.role === "user" ? "Visitor" : "Assistant"}:
                      </span>{" "}
                      {message.content.slice(0, 160)}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Golden eval results */}
      <section aria-labelledby="eval-heading" className="mt-10">
        <h2 id="eval-heading" className="mb-3 font-heading text-lg font-semibold text-foreground">Golden evaluation suite</h2>
        {!evalReport ? (
          <p className="rounded-lg border border-border bg-card p-4 text-sm text-ink-muted">
            No evaluation report found — run <code className="rounded bg-bg-subtle px-1.5 py-0.5 text-xs">bun run ai:eval</code> to generate{" "}
            <code className="rounded bg-bg-subtle px-1.5 py-0.5 text-xs">reports/ai-eval-report.json</code>.
          </p>
        ) : (
          <div className="rounded-xl border border-border bg-card p-4 shadow-e1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm">
                <span className="font-semibold text-ink">Verdict:</span>{" "}
                <span className={evalReport.verdict === "PASS" ? "font-semibold text-success" : "font-semibold text-error"}>{evalReport.verdict ?? "unknown"}</span>
                {" · "}
                <span className="text-ink-faint">
                  {evalReport.totals?.passed ?? 0}/{evalReport.totals?.questions ?? 0} cases passed · provider {evalReport.provider ?? "?"} · {evalReport.generatedAt?.slice(0, 16).replace("T", " ")}
                </span>
              </p>
            </div>
            <table className="mt-3 w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-ink-faint">
                  <th className="py-2 pr-4 font-medium">Criterion</th>
                  <th className="py-2 pr-4 font-medium">Actual</th>
                  <th className="py-2 pr-4 font-medium">Target</th>
                  <th className="py-2 font-medium">Result</th>
                </tr>
              </thead>
              <tbody>
                {(evalReport.criteria ?? []).map((criterion) => (
                  <tr key={criterion.id} className="border-b border-border/60 last:border-0">
                    <td className="py-2 pr-4 text-ink">{criterion.description}</td>
                    <td className="py-2 pr-4 tabular-nums text-ink-muted">{Math.round(criterion.actual * 100)}%</td>
                    <td className="py-2 pr-4 tabular-nums text-ink-muted">{Math.round(criterion.target * 100)}%</td>
                    <td className={`py-2 font-semibold ${criterion.pass ? "text-success" : "text-error"}`}>{criterion.pass ? "PASS" : "FAIL"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {evalReport.failures && evalReport.failures.length > 0 ? (
              <div className="mt-3 rounded-lg border border-error/30 bg-error-tint p-3">
                <p className="text-sm font-semibold text-error">Failures</p>
                <ul className="mt-1 flex flex-col gap-1 text-xs text-ink">
                  {evalReport.failures.map((failure) => (
                    <li key={`${failure.category}-${failure.question}`}>
                      [{failure.category}] {failure.question} — {failure.issues.join("; ")}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        )}
      </section>
    </>
  );
}
