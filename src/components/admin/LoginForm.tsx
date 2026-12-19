"use client";

import { AlertTriangle, LogIn } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signInAction, type AuthFormState } from "@/server/actions/auth";

const initial: AuthFormState = {};

export function LoginForm({ nextPath }: { nextPath: string }) {
  const [state, action, pending] = useActionState(signInAction, initial);

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.error ? (
        <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-error/30 bg-error-tint px-4 py-3 text-sm text-ink">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-error" aria-hidden="true" />
          <span>{state.error}</span>
        </div>
      ) : null}
      <input type="hidden" name="next" value={nextPath} />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required maxLength={254} className="h-11" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">Password</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required maxLength={200} className="h-11" />
      </div>
      <Button type="submit" className="h-11" disabled={pending}>
        <LogIn className="size-4" aria-hidden="true" />
        {pending ? "Signing in…" : "Sign in"}
      </Button>
      <p className="text-center text-xs leading-relaxed text-ink-faint">
        Single-owner account. No public registration exists.
        <br />
        First-time here? <Link href="/admin/setup" className="text-brand-600 underline-offset-2 dark:text-brand-300">Complete the one-time setup</Link>.
      </p>
    </form>
  );
}
