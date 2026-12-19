"use client";

import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  deleteNavigationItemAction, moveNavigationItemAction, saveNavigationItemAction,
} from "@/server/actions/settings";

export type NavItemRow = {
  id: string;
  label: string;
  href: string;
  location: string;
  locationLabel: string;
  isVisible: boolean;
  isExternal: boolean;
};

const LOCATIONS = [
  { value: "header", label: "Main navigation" },
  { value: "footer-explore", label: "Footer — Explore" },
  { value: "footer-services", label: "Footer — Services" },
  { value: "footer-legal", label: "Footer — Legal" },
];

/**
 * Navigation module (v2 §9.2 #16) — public navigation and footer link
 * management with order and visibility.
 */
export function NavigationEditor({ items }: { items: NavItemRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState<NavItemRow | "new" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<NavItemRow | null>(null);
  const [form, setForm] = useState({ label: "", href: "", location: "header", isVisible: true, isExternal: false });

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    startTransition(async () => {
      const result = await fn();
      if (result.ok) {
        toast.success("Navigation updated — the public site revalidated.");
        router.refresh();
      } else {
        toast.error(result.error ?? "Update failed.");
      }
    });

  const openNew = (location: string) => {
    setEditing("new");
    setForm({ label: "", href: "", location, isVisible: true, isExternal: false });
  };

  const openEdit = (item: NavItemRow) => {
    setEditing(item);
    setForm({ label: item.label, href: item.href, location: item.location, isVisible: item.isVisible, isExternal: item.isExternal });
  };

  return (
    <div className="flex flex-col gap-8">
      {LOCATIONS.map((location) => {
        const group = items.filter((item) => item.location === location.value);
        return (
          <section key={location.value} aria-labelledby={`nav-${location.value}`} className="rounded-xl border border-border bg-card p-5 shadow-e1">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 id={`nav-${location.value}`} className="font-heading text-base font-semibold text-foreground">{location.label}</h2>
              <Button variant="outline" size="sm" className="h-9 gap-1.5" onClick={() => openNew(location.value)}>
                <Plus className="size-4" aria-hidden="true" /> Add link
              </Button>
            </div>
            {group.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border-strong px-4 py-6 text-center text-sm text-ink-muted">No links in this area yet.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {group.map((item, index) => (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-bg-subtle px-3 py-2.5">
                    <div className="min-w-0 max-w-full flex-1">
                      <p className="truncate text-sm font-medium text-ink">
                        {item.label} <span className="text-xs text-ink-faint">→ {item.href}</span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <Badge variant="outline" className={item.isVisible ? "border-success/30 bg-success-tint text-success" : "border-border bg-bg-subtle text-ink-muted"}>
                        {item.isVisible ? "visible" : "hidden"}
                      </Badge>
                      <Button variant="ghost" size="icon" className="size-9" aria-label={`Move ${item.label} up`} disabled={index === 0 || pending} onClick={() => run(() => moveNavigationItemAction(item.id, "up"))}>
                        <ArrowUp className="size-4" aria-hidden="true" />
                      </Button>
                      <Button variant="ghost" size="icon" className="size-9" aria-label={`Move ${item.label} down`} disabled={index === group.length - 1 || pending} onClick={() => run(() => runOrder(item.id, "down"))}>
                        <ArrowDown className="size-4" aria-hidden="true" />
                      </Button>
                      <Button variant="ghost" size="icon" className="size-9" aria-label={`Edit ${item.label}`} onClick={() => openEdit(item)}>
                        <Pencil className="size-4" aria-hidden="true" />
                      </Button>
                      <Button variant="ghost" size="icon" className="size-9" aria-label={item.isVisible ? `Hide ${item.label}` : `Show ${item.label}`} disabled={pending} onClick={() => run(() => saveNavigationItemAction(item.id, { ...item, isVisible: !item.isVisible }))}>
                        {item.isVisible ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
                      </Button>
                      <Button variant="ghost" size="icon" className="size-9 text-error" aria-label={`Delete ${item.label}`} disabled={pending} onClick={() => setConfirmDelete(item)}>
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing === "new" ? "Add navigation link" : "Edit navigation link"}</DialogTitle>
            <DialogDescription>Links appear in the public navigation or footer exactly in the managed order.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="nav-label">Label</Label>
              <Input id="nav-label" value={form.label} onChange={(event) => setForm({ ...form, label: event.target.value })} maxLength={60} className="h-11" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="nav-href">URL or path</Label>
              <Input id="nav-href" value={form.href} onChange={(event) => setForm({ ...form, href: event.target.value })} maxLength={200} className="h-11" placeholder="/projects or https://…" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="nav-location">Location</Label>
              <select id="nav-location" value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} className="flex h-11 w-full rounded-md border border-input bg-transparent px-3 text-sm">
                {LOCATIONS.map((location) => (
                  <option key={location.value} value={location.value}>{location.label}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3">
              <Label htmlFor="nav-external" className="text-sm">External link (opens in a new tab)</Label>
              <Switch id="nav-external" checked={form.isExternal} onCheckedChange={(checked) => setForm({ ...form, isExternal: checked })} />
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3">
              <Label htmlFor="nav-visible" className="text-sm">Visible</Label>
              <Switch id="nav-visible" checked={form.isVisible} onCheckedChange={(checked) => setForm({ ...form, isVisible: checked })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button
              disabled={pending || !form.label.trim() || !form.href.trim()}
              onClick={() => {
                const id = editing !== "new" && editing ? editing.id : null;
                startTransition(async () => {
                  const result = await saveNavigationItemAction(id, form);
                  if (result.ok) {
                    toast.success("Link saved.");
                    setEditing(null);
                    router.refresh();
                  } else {
                    toast.error(result.error ?? "Save failed.");
                  }
                });
              }}
            >
              Save link
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDelete !== null} onOpenChange={(open) => !open && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{confirmDelete?.label}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This navigation link will be removed and the public site navigation will be revalidated immediately.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-error text-white hover:bg-error/90"
              onClick={(event) => {
                event.preventDefault();
                const item = confirmDelete;
                setConfirmDelete(null);
                if (item) void run(() => deleteNavigationItemAction(item.id));
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );

  function runOrder(id: string, direction: "up" | "down") {
    return moveNavigationItemAction(id, direction);
  }
}
