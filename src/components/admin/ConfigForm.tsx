"use client";

import { Loader2, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

/**
 * Unified config form for singleton modules (Profile, Settings, SEO,
 * Availability, AI configuration). Same visual grammar as ResourceForm;
 * the save action is a server action passed from the server page.
 */

export type ConfigField = {
  name: string;
  label: string;
  type: "text" | "textarea" | "number" | "switch" | "select" | "tags" | "lines";
  group: string;
  required?: boolean;
  help?: string;
  placeholder?: string;
  options?: { value: string; label: string }[];
  fullWidth?: boolean;
  maxLength?: number;
};

type Values = Record<string, string | number | boolean | string[]>;

export function ConfigForm({
  fields,
  initial,
  save,
  submitLabel = "Save changes",
}: {
  fields: ConfigField[];
  initial: Record<string, unknown>;
  save: (values: Values) => Promise<{ ok: boolean; error?: string }>;
  submitLabel?: string;
}) {
  const router = useRouter();
  const [values, setValues] = useState<Values>(() => {
    const out: Values = {};
    for (const field of fields) {
      const raw = initial[field.name];
      if (field.type === "switch") out[field.name] = Boolean(raw);
      else if (field.type === "tags" || field.type === "lines") out[field.name] = Array.isArray(raw) ? raw.map(String) : [];
      else if (field.type === "number") {
        const parsed = typeof raw === "number" ? raw : Number(raw ?? 0);
        out[field.name] = Number.isFinite(parsed) ? parsed : 0;
      } else out[field.name] = raw === undefined || raw === null ? "" : String(raw);
    }
    return out;
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const setField = (name: string, value: string | number | boolean | string[]) =>
    setValues((prev) => ({ ...prev, [name]: value }));

  const submit = () => {
    setError(null);
    startTransition(async () => {
      const result = await save(values);
      if (result.ok) {
        toast.success("Saved — public pages revalidated.");
        router.refresh();
      } else {
        setError(result.error ?? "Save failed.");
        toast.error(result.error ?? "Save failed.");
      }
    });
  };

  const groups = new Map<string, ConfigField[]>();
  for (const field of fields) {
    const list = groups.get(field.group) ?? [];
    list.push(field);
    groups.set(field.group, list);
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      noValidate
      className="flex flex-col gap-8"
    >
      {error ? (
        <div role="alert" className="rounded-lg border border-error/30 bg-error-tint px-4 py-3 text-sm text-ink">
          {error}
        </div>
      ) : null}
      {[...groups.entries()].map(([group, groupFields]) => (
        <fieldset key={group} className="min-w-0 rounded-xl border border-border bg-bg-subtle/60 p-5">
          <legend className="px-2 font-heading text-sm font-semibold uppercase tracking-wide text-ink-muted">{group}</legend>
          <div className="grid gap-5 sm:grid-cols-2">
            {groupFields.map((field) => {
              const value = values[field.name];
              if (field.type === "switch") {
                return (
                  <div key={field.name} className={cn("flex items-start justify-between gap-4 rounded-lg border border-border bg-card px-4 py-3", field.fullWidth && "sm:col-span-2")}>
                    <div>
                      <Label htmlFor={field.name} className="text-sm">{field.label}</Label>
                      {field.help ? <p className="mt-1 text-xs leading-relaxed text-ink-faint">{field.help}</p> : null}
                    </div>
                    <Switch id={field.name} checked={Boolean(value)} onCheckedChange={(checked) => setField(field.name, checked)} />
                  </div>
                );
              }
              return (
                <div key={field.name} className={cn("flex flex-col gap-1.5", (field.fullWidth || field.type === "textarea") && "sm:col-span-2")}>
                  <Label htmlFor={field.name} className="text-sm">
                    {field.label}
                    {field.required ? <span aria-hidden="true" className="text-error"> *</span> : null}
                  </Label>
                  {field.type === "textarea" ? (
                    <Textarea
                      id={field.name}
                      value={String(value)}
                      onChange={(event) => setField(field.name, event.target.value)}
                      rows={4}
                      maxLength={field.maxLength}
                      placeholder={field.placeholder}
                    />
                  ) : field.type === "lines" ? (
                    <Textarea
                      id={field.name}
                      value={(Array.isArray(value) ? value : []).join("\n")}
                      onChange={(event) => setField(field.name, event.target.value.split("\n"))}
                      rows={Math.max(3, (Array.isArray(value) ? value.length : 0) + 2)}
                      placeholder={field.placeholder}
                    />
                  ) : field.type === "tags" ? (
                    <Input
                      id={field.name}
                      value={(Array.isArray(value) ? value : []).join(", ")}
                      onChange={(event) => setField(field.name, event.target.value.split(",").map((tag) => tag.trim()).filter(Boolean))}
                      placeholder={field.placeholder}
                      className="h-11"
                    />
                  ) : field.type === "select" ? (
                    <select
                      id={field.name}
                      value={String(value)}
                      onChange={(event) => setField(field.name, event.target.value)}
                      className="flex h-11 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      {(field.options ?? []).map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                  ) : (
                    <Input
                      id={field.name}
                      type={field.type === "number" ? "number" : "text"}
                      value={String(value)}
                      onChange={(event) => {
                        if (field.type !== "number") {
                          setField(field.name, event.target.value);
                          return;
                        }
                        const next = event.target.value;
                        if (next === "") {
                          setField(field.name, "");
                        } else {
                          const parsed = Number(next);
                          if (!Number.isNaN(parsed)) setField(field.name, parsed);
                        }
                      }}
                      maxLength={field.maxLength}
                      placeholder={field.placeholder}
                      className="h-11"
                    />
                  )}
                  {field.help ? <p className="text-xs leading-relaxed text-ink-faint">{field.help}</p> : null}
                </div>
              );
            })}
          </div>
        </fieldset>
      ))}
      <div className="sticky bottom-4 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card/95 p-4 shadow-e2 backdrop-blur">
        <Button type="submit" disabled={pending} className="h-11 px-5">
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
          {pending ? "Saving…" : submitLabel}
        </Button>
        <p className="text-xs text-ink-faint">Every save is audit-logged and revalidates affected public pages.</p>
      </div>
    </form>
  );
}
