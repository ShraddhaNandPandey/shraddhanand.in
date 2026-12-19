"use client";

import { CheckCircle2, KeyRound } from "lucide-react";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changePasswordAction, type AuthFormState } from "@/server/actions/auth";

const initial: AuthFormState = {};

export function PasswordChangeForm() {
  const [state, action, pending] = useActionState(changePasswordAction, initial);

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.error ? (
        <div role="alert" className="rounded-lg border border-error/30 bg-error-tint px-4 py-3 text-sm text-ink">{state.error}</div>
      ) : null}
      {state.ok ? (
        <div role="status" className="flex items-center gap-2 rounded-lg border border-success/30 bg-success-tint px-4 py-3 text-sm text-ink">
          <CheckCircle2 className="size-4 text-success" aria-hidden="true" />
          {state.message}
        </div>
      ) : null}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="current_password">Current password</Label>
        <Input id="current_password" name="current_password" type="password" autoComplete="current-password" required className="h-11" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="new_password">New password (min. 12 characters)</Label>
        <Input id="new_password" name="new_password" type="password" autoComplete="new-password" required minLength={12} className="h-11" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="confirm_password">Confirm new password</Label>
        <Input id="confirm_password" name="confirm_password" type="password" autoComplete="new-password" required minLength={12} className="h-11" />
      </div>
      <Button type="submit" disabled={pending} className="h-11 self-start px-5">
        <KeyRound className="size-4" aria-hidden="true" />
        {pending ? "Changing…" : "Change password"}
      </Button>
      <p className="text-xs text-ink-faint">Changing the password revokes every other active session immediately (rotation, AD-05).</p>
    </form>
  );
}
