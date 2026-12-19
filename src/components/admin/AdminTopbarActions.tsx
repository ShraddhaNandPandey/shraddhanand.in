"use client";

import { LogOut } from "lucide-react";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { setAvailabilityQuickToggle, type AvailabilityKind } from "@/server/actions/availability";
import { signOutAction } from "@/server/actions/auth";

/**
 * Topbar actions — live availability quick-toggles (employment / freelance,
 * independent) and sign-out. Toggles set the canonical status + standard
 * wording (custom labels live in the Availability module).
 */
export function AdminTopbarActions({
  employmentEnabled,
  freelanceEnabled,
}: {
  employmentEnabled: boolean;
  freelanceEnabled: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic(
    { employment: employmentEnabled, freelance: freelanceEnabled },
    (state, update: { kind: AvailabilityKind; value: boolean }) => ({
      ...state,
      [update.kind]: update.value,
    })
  );

  const toggle = (kind: AvailabilityKind, value: boolean) => {
    startTransition(async () => {
      setOptimistic({ kind, value });
      try {
        const result = await setAvailabilityQuickToggle(kind, value);
        if (!result?.ok) {
          toast.error("Failed to update availability.");
        }
      } catch {
        toast.error("Failed to update availability.");
      }
    });
  };

  return (
    <div className="flex items-center gap-2 sm:gap-4">
      <TooltipProvider delayDuration={0}>
        <div className="hidden items-center gap-4 xl:flex">
          <label className="flex items-center gap-2 text-xs font-medium text-ink-muted">
            <Tooltip>
              <TooltipTrigger asChild>
                <span>
                  <Switch
                    checked={optimistic.employment}
                    disabled={pending}
                    onCheckedChange={(value) => toggle("employment", value)}
                    aria-label="Employment availability quick-toggle"
                  />
                </span>
              </TooltipTrigger>
              <TooltipContent>Employment availability — reflects live on the public site. Standard wording; customize in Availability.</TooltipContent>
            </Tooltip>
            Employment
          </label>
          <label className="flex items-center gap-2 text-xs font-medium text-ink-muted">
            <Tooltip>
              <TooltipTrigger asChild>
                <span>
                  <Switch
                    checked={optimistic.freelance}
                    disabled={pending}
                    onCheckedChange={(value) => toggle("freelance", value)}
                    aria-label="Freelance availability quick-toggle"
                  />
                </span>
              </TooltipTrigger>
              <TooltipContent>Freelance availability — reflects live on the public site. Standard wording; customize in Availability.</TooltipContent>
            </Tooltip>
            Freelance
          </label>
        </div>
      </TooltipProvider>
      <form action={signOutAction}>
        <Button variant="ghost" type="submit" className="h-11 gap-2 px-2.5 text-ink-muted sm:px-4" aria-label="Sign out of the admin panel">
          <LogOut className="size-4" aria-hidden="true" />
          <span className="hidden min-[380px]:inline">Sign out</span>
        </Button>
      </form>
    </div>
  );
}
