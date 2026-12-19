"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { revokeSessionAction } from "@/server/actions/auth";

export function RevokeSessionButton({ sessionId, current }: { sessionId: string; current: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="sm" className="h-9" disabled={pending}>
          {current ? "Sign out this session" : "Revoke"}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{current ? "Sign out this session?" : "Revoke this session?"}</AlertDialogTitle>
          <AlertDialogDescription>
            The session is revoked server-side immediately and the audit log records it. Revoking another session signs that browser out.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={(event) => {
              event.preventDefault();
              startTransition(async () => {
                const formData = new FormData();
                formData.set("sessionId", sessionId);
                try {
                  const result = await revokeSessionAction(formData);
                  if (!result.ok) {
                    toast.error(result.error ?? "Failed to revoke session.");
                    router.refresh();
                    return;
                  }
                  toast.success(current ? "Signed out." : "Session revoked.");
                  router.refresh();
                } catch {
                  toast.error("Failed to revoke session. Please try again.");
                }
              });
            }}
          >
            {current ? "Sign out" : "Revoke session"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
