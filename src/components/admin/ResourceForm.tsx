"use client";

import { AlertTriangle, CheckCircle2, Eye, EyeOff, Loader2, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { saveResource } from "@/server/actions/resource";
import { cn } from "@/lib/utils";

/**
 * Unified admin form (v2 §9.1) — one pattern for every resource: grouped
 * sections, inline validation errors, unsaved-changes guard, markdown
 * preview for blog content, tags/lines editors. The server-side Zod schema
 * in the registry is authoritative; client validation is convenience only.
 */

export type FormField = {
  name: string;
  label: string;
  type: "text" | "textarea" | "number" | "switch" | "select" | "tags" | "lines" | "markdown" | "slug";
  group: string;
  required?: boolean;
  help?: string;
  placeholder?: string;
  options?: { value: string; label: string }[];
  defaultValue?: string | number | boolean | string[];
  fullWidth?: boolean;
  maxLength?: number;
};

type Values = Record<string, string | number | boolean | string[]>;

function initialValues(fields: FormField[], initial: Record<string, unknown>): Values {
  const values: Values = {};
  for (const field of fields) {
    const raw = initial[field.name];
    if (field.type === "switch") values[field.name] = Boolean(raw ?? field.defaultValue ?? false);
    else if (field.type === "tags" || field.type === "lines") values[field.name] = Array.isArray(raw) ? raw.map(String) : [];
    else if (field.type === "number") values[field.name] = typeof raw === "number" ? raw : Number(raw ?? 0);
    else if (field.type === "select")
      values[field.name] = raw === undefined || raw === null || raw === ""
        ? String(field.defaultValue ?? field.options?.[0]?.value ?? "")
        : String(raw);
    else values[field.name] = raw === undefined || raw === null ? String(field.defaultValue ?? "") : String(raw);
  }
  return values;
}

export function ResourceForm({
  resourceKey,
  label,
  basePath,
  fields,
  id,
  initial,
}: {
  resourceKey: string;
  label: string;
  basePath: string;
  fields: FormField[];
  id: string | null;
  initial: Record<string, unknown>;
}) {
  const router = useRouter();
  const [values, setValues] = useState<Values>(() => initialValues(fields, initial));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [pending, startTransition] = useTransition();

  const initialSnapshot = useMemo(() => JSON.stringify(initialValues(fields, initial)), [fields, initial]);
  const groups = useMemo(() => {
    const map = new Map<string, FormField[]>();
    for (const field of fields) {
      const list = map.get(field.group) ?? [];
      list.push(field);
      map.set(field.group, list);
    }
    return [...map.entries()];
  }, [fields]);

  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (dirty && JSON.stringify(values) !== initialSnapshot) {
        event.preventDefault();
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty, values, initialSnapshot]);

  const setField = (name: string, value: string | number | boolean | string[]) => {
    setValues((prev) => ({ ...prev, [name]: value }));
    setDirty(true);
    setErrors((prev) => ({ ...prev, [name]: "" }));
  };

  const submit = () => {
    setFormError(null);
    // Client-side required checks (server Zod remains authoritative).
    const nextErrors: Record<string, string> = {};
    for (const field of fields) {
      const value = values[field.name];
      const allowBlankAutoSlug = !id && (field.type === "slug" || field.name === "slug");
      if (field.required && !allowBlankAutoSlug) {
        if (field.type === "tags" || field.type === "lines") {
          if (!Array.isArray(value) || value.length === 0) nextErrors[field.name] = `${field.label} is required.`;
        } else if (typeof value === "string" && value.trim() === "") {
          nextErrors[field.name] = `${field.label} is required.`;
        }
      }
      if (field.maxLength && typeof value === "string" && value.length > field.maxLength) {
        nextErrors[field.name] = `Keep this under ${field.maxLength} characters.`;
      }
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setFormError("Some fields need attention before saving.");
      return;
    }

    startTransition(async () => {
      const result = await saveResource(resourceKey, id, values as Record<string, unknown>);
      if (result.ok) {
        toast.success(id ? `${label} saved — public pages revalidated.` : `${label} created.`);
        setDirty(false);
        router.push(basePath);
        router.refresh();
      } else {
        setFormError(result.error);
        if (result.fieldErrors) {
          const mapped: Record<string, string> = {};
          for (const [key, messages] of Object.entries(result.fieldErrors)) {
            if (messages?.length) mapped[key] = messages[0]!;
          }
          setErrors(mapped);
        }
        toast.error(result.error);
      }
    });
  };

  const renderField = (field: FormField) => {
    const value = values[field.name];
    const error = errors[field.name];
    const describedBy = error ? `${field.name}-error` : field.help ? `${field.name}-help` : undefined;

    if (field.type === "switch") {
      return (
        <div key={field.name} className={cn("flex items-start justify-between gap-4 rounded-lg border border-border bg-card px-4 py-3", field.fullWidth && "sm:col-span-2")}>
          <div>
            <Label htmlFor={field.name} className="text-sm">{field.label}</Label>
            {field.help ? <p id={`${field.name}-help`} className="mt-1 text-xs leading-relaxed text-ink-faint">{field.help}</p> : null}
          </div>
          <Switch id={field.name} checked={Boolean(value)} onCheckedChange={(checked) => setField(field.name, checked)} aria-describedby={describedBy} />
        </div>
      );
    }

    return (
      <div key={field.name} className={cn("flex flex-col gap-1.5", (field.fullWidth || field.type === "markdown" || field.type === "textarea") && "sm:col-span-2")}>
        <div className="flex items-center justify-between">
          <Label htmlFor={field.name} className="text-sm">
            {field.label}
            {field.required ? <span aria-hidden="true" className="text-error"> *</span> : null}
          </Label>
          {field.type === "markdown" ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => setPreview((p) => !p)} className="h-8 gap-1.5 text-xs">
              {preview ? <EyeOff className="size-3.5" aria-hidden="true" /> : <Eye className="size-3.5" aria-hidden="true" />}
              {preview ? "Edit" : "Preview"}
            </Button>
          ) : null}
        </div>

        {field.type === "markdown" && preview ? (
          <div className="prose-brand min-h-[240px] overflow-x-auto break-words rounded-lg border border-border bg-bg-subtle px-4 py-3 text-sm" aria-live="polite">
            <ReactMarkdown>{String(value || "_Nothing to preview yet._")}</ReactMarkdown>
          </div>
        ) : field.type === "markdown" || field.type === "textarea" ? (
          <Textarea
            id={field.name}
            value={String(value)}
            onChange={(event) => setField(field.name, event.target.value)}
            rows={field.type === "markdown" ? 16 : 4}
            placeholder={field.placeholder}
            maxLength={field.maxLength}
            aria-invalid={Boolean(error)}
            aria-describedby={describedBy}
          />
        ) : field.type === "tags" ? (
          <TagEditor
            value={Array.isArray(value) ? value : []}
            onChange={(next) => setField(field.name, next)}
            placeholder={field.placeholder ?? "Add and press Enter"}
            id={field.name}
            aria-describedby={describedBy}
          />
        ) : field.type === "lines" ? (
          <LinesEditor
            value={Array.isArray(value) ? value : []}
            onChange={(next) => setField(field.name, next)}
            placeholder={field.placeholder ?? "One line per item"}
            id={field.name}
            aria-describedby={describedBy}
          />
        ) : field.type === "select" ? (
          <select
            id={field.name}
            value={String(value)}
            onChange={(event) => setField(field.name, event.target.value)}
            aria-describedby={describedBy}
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
            onChange={(event) => setField(field.name, field.type === "number" ? Number(event.target.value) : event.target.value)}
            placeholder={field.placeholder ?? (field.type === "slug" ? "Auto-generated from the title" : undefined)}
            maxLength={field.maxLength}
            aria-invalid={Boolean(error)}
            aria-describedby={describedBy}
            className="h-11"
          />
        )}

        {error ? (
          <p id={`${field.name}-error`} role="alert" className="flex items-center gap-1.5 text-xs text-error">
            <AlertTriangle className="size-3" aria-hidden="true" /> {error}
          </p>
        ) : field.help ? (
          <p id={`${field.name}-help`} className="text-xs leading-relaxed text-ink-faint">{field.help}</p>
        ) : null}
      </div>
    );
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      noValidate
      className="flex flex-col gap-8"
    >
      {formError ? (
        <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-error/30 bg-error-tint px-4 py-3 text-sm text-ink">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-error" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      ) : null}

      {groups.map(([group, groupFields]) => (
        <fieldset key={group} className="min-w-0 rounded-xl border border-border bg-bg-subtle/60 p-5">
          <legend className="px-2 font-heading text-sm font-semibold uppercase tracking-wide text-ink-muted">{group}</legend>
          <div className="grid gap-5 sm:grid-cols-2">{groupFields.map(renderField)}</div>
        </fieldset>
      ))}

      <div className="sticky bottom-4 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card/95 p-4 shadow-e2 backdrop-blur">
        <Button type="submit" disabled={pending} className="h-11 px-5">
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
          {pending ? "Saving…" : id ? "Save changes" : `Create ${label.toLowerCase()}`}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.push(basePath)} className="h-11" disabled={pending}>
          Cancel
        </Button>
        <p className="ml-auto flex items-center gap-1.5 text-xs text-ink-faint">
          <CheckCircle2 className="size-3.5 text-success" aria-hidden="true" />
          Saving revalidates the affected public pages immediately.
        </p>
      </div>
    </form>
  );
}

function TagEditor({
  value,
  onChange,
  placeholder,
  id,
  "aria-describedby": describedBy,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  id: string;
  "aria-describedby"?: string;
}) {
  const [draft, setDraft] = useState("");
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-1.5" role="list">
        {value.map((tag) => (
          <span key={tag} role="listitem" className="inline-flex items-center gap-1 rounded-full border border-border bg-brand-100 px-2.5 py-1 text-xs text-brand-900 dark:bg-brand-950 dark:text-brand-100">
            {tag}
            <button
              type="button"
              onClick={() => onChange(value.filter((t) => t !== tag))}
              aria-label={`Remove ${tag}`}
              className="rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              ×
            </button>
          </span>
        ))}
      </div>
      <Input
        id={id}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder={placeholder}
        aria-describedby={describedBy}
        className="h-11"
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === ",") {
            event.preventDefault();
            const next = draft.trim();
            if (next && !value.includes(next)) onChange([...value, next]);
            setDraft("");
          } else if (event.key === "Backspace" && draft === "" && value.length) {
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={() => {
          const next = draft.trim();
          if (next && !value.includes(next)) onChange([...value, next]);
          setDraft("");
        }}
      />
    </div>
  );
}

function LinesEditor({
  value,
  onChange,
  placeholder,
  id,
  "aria-describedby": ariaDescribedby,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  id: string;
  "aria-describedby"?: string;
}) {
  return (
    <Textarea
      id={id}
      value={value.join("\n")}
      onChange={(event) => onChange(event.target.value.split("\n").map((line) => line.replace(/^\s+/, "")).filter((line, index, all) => line !== "" || (index > 0 && all[index - 1] !== "")))}
      rows={Math.max(3, value.length + 2)}
      placeholder={placeholder}
      aria-describedby={ariaDescribedby}
    />
  );
}
