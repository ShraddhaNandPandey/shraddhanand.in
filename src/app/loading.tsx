import { Skeleton } from "@/components/ui/skeleton";

/** Branded loading state (v2 §4.7) — skeleton mirrors the hero layout. */
export default function Loading() {
  return (
    <div className="bg-bg-tint">
      <div className="mx-auto max-w-[1200px] px-6 py-10 max-[380px]:px-4 lg:py-16">
        <div className="grid gap-10 rounded-xl border border-border bg-card p-8 shadow-e1 lg:grid-cols-[1.1fr_0.9fr] lg:p-12">
          <div className="flex flex-col gap-5">
            <div className="flex gap-2">
              <Skeleton className="h-7 w-64 rounded-full" />
              <Skeleton className="h-7 w-56 rounded-full" />
            </div>
            <Skeleton className="h-4 w-72" />
            <Skeleton className="h-10 w-full max-w-xl" />
            <Skeleton className="h-10 w-4/5 max-w-lg" />
            <Skeleton className="h-4 w-full max-w-xl" />
            <div className="flex gap-3 pt-2">
              <Skeleton className="h-11 w-48 rounded-md" />
              <Skeleton className="h-11 w-44 rounded-md" />
              <Skeleton className="h-11 w-40 rounded-md" />
            </div>
            <div className="mt-2 flex flex-col gap-2 border-t border-border pt-5">
              <Skeleton className="h-4 w-80" />
              <Skeleton className="h-4 w-64" />
            </div>
          </div>
          <div className="flex items-center justify-center">
            <Skeleton className="min-h-[340px] w-full rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}
