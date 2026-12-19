"use client";

import { ArrowDown, ArrowUp, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { moveHomeSectionAction, updateHomeSectionAction } from "@/server/actions/settings";

export type HomeSectionRow = {
  id: string;
  key: string;
  title: string;
  description: string;
  isEnabled: boolean;
  config: Record<string, unknown>;
  isProjects: boolean;
  isResearch: boolean;
};

type SectionDraft = {
  title: string;
  description: string;
  featuredCount: number;
  featuredSlug: string;
};

function sectionToDraft(section: HomeSectionRow): SectionDraft {
  return {
    title: section.title,
    description: section.description,
    featuredCount: Number(section.config.featuredCount ?? 3),
    featuredSlug: String(section.config.featuredResearchSlug ?? ""),
  };
}

/**
 * Homepage section management (v2 §9.2 #3): enable/disable, reorder,
 * titles/descriptions and featured-content selectors. Changes revalidate
 * the homepage immediately.
 */
export function HomepageSectionsEditor({ sections }: { sections: HomeSectionRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [prevSections, setPrevSections] = useState(sections);
  const [drafts, setDrafts] = useState<Record<string, SectionDraft>>(() =>
    Object.fromEntries(sections.map((section) => [section.id, sectionToDraft(section)]))
  );
  const [savingId, setSavingId] = useState<string | null>(null);

  if (prevSections !== sections) {
    setPrevSections(sections);
    setDrafts(Object.fromEntries(sections.map((section) => [section.id, sectionToDraft(section)])));
  }

  const setDraft = (section: HomeSectionRow, patch: Partial<SectionDraft>) =>
    setDrafts((prev) => ({
      ...prev,
      [section.id]: { ...(prev[section.id] ?? sectionToDraft(section)), ...patch },
    }));

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, id: string | null = null) =>
    startTransition(async () => {
      if (id) setSavingId(id);
      try {
        const result = await fn();
        if (result.ok) {
          toast.success("Homepage updated — the public page revalidated.");
          router.refresh();
        } else {
          toast.error(result.error ?? "Update failed.");
        }
      } catch {
        toast.error("Update failed.");
      } finally {
        setSavingId(null);
      }
    });

  return (
    <div className="flex flex-col gap-3">
      {sections.map((section, index) => {
        const draft = drafts[section.id] ?? sectionToDraft(section);
        return (
          <div key={section.id} className="rounded-xl border border-border bg-card p-4 shadow-e1">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-brand-100 font-mono text-xs font-semibold text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">{section.key}</p>
                  <p className="text-xs text-ink-faint">{section.description || "Section"}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {savingId === section.id && pending ? <Loader2 className="size-4 animate-spin text-ink-faint" aria-hidden="true" /> : null}
                <div className="flex items-center gap-1">
                  <Button variant="outline" size="icon" className="size-9" aria-label={`Move ${section.title} up`} disabled={index === 0 || pending} onClick={() => run(() => moveHomeSectionAction(section.id, "up"))}>
                    <ArrowUp className="size-4" aria-hidden="true" />
                  </Button>
                  <Button variant="outline" size="icon" className="size-9" aria-label={`Move ${section.title} down`} disabled={index === sections.length - 1 || pending} onClick={() => run(() => moveHomeSectionAction(section.id, "down"))}>
                    <ArrowDown className="size-4" aria-hidden="true" />
                  </Button>
                </div>
                <Badge variant="outline" className={section.isEnabled ? "border-success/30 bg-success-tint text-success" : "border-border bg-bg-subtle text-ink-muted"}>
                  {section.isEnabled ? "live" : "hidden"}
                </Badge>
                <Switch
                  checked={section.isEnabled}
                  disabled={pending}
                  onCheckedChange={(checked) => run(() => updateHomeSectionAction(section.id, { isEnabled: checked }), section.id)}
                  aria-label={`${section.isEnabled ? "Disable" : "Enable"} ${section.title}`}
                />
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${section.id}-title`} className="text-xs">Section title</Label>
                <Input id={`${section.id}-title`} value={draft.title} onChange={(event) => setDraft(section, { title: event.target.value })} className="h-10" maxLength={120} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${section.id}-desc`} className="text-xs">Section description</Label>
                <Input id={`${section.id}-desc`} value={draft.description} onChange={(event) => setDraft(section, { description: event.target.value })} className="h-10" maxLength={300} />
              </div>
              {section.isProjects ? (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`${section.id}-count`} className="text-xs">Featured projects shown</Label>
                  <Input id={`${section.id}-count`} type="number" min={1} max={6} value={draft.featuredCount} onChange={(event) => setDraft(section, { featuredCount: Number(event.target.value) })} className="h-10" />
                  <p className="text-xs text-ink-faint">Which projects are featured is managed by the “Featured” switch in the Projects module.</p>
                </div>
              ) : null}
              {section.isResearch ? (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`${section.id}-slug`} className="text-xs">Featured research slug</Label>
                  <Input id={`${section.id}-slug`} value={draft.featuredSlug} onChange={(event) => setDraft(section, { featuredSlug: event.target.value })} className="h-10" placeholder="spectral-matching" />
                </div>
              ) : null}
            </div>

            <div className="mt-3 flex justify-end">
              <Button variant="outline" size="sm" className="h-9" disabled={pending} onClick={() => run(() => updateHomeSectionAction(section.id, { title: draft.title, description: draft.description, featuredCount: section.isProjects ? draft.featuredCount : undefined, featuredSlug: section.isResearch ? draft.featuredSlug : undefined }), section.id)}>
                Save section
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
