import { cn } from "@/lib/cn";

type Props = { className?: string; lines?: number };

export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={cn("bg-white/10 animate-pulse rounded-xl", className)} aria-hidden="true" />
  );
}

export function SkeletonCard({ lines = 3 }: Props) {
  return (
    <div className="glass p-5 space-y-3">
      <Skeleton className="h-4 w-1/3" />
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} className={`h-3 ${i === lines - 1 ? "w-2/3" : "w-full"}`} />
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2">
      <Skeleton className="h-10 w-full rounded-xl" />
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-12 w-full rounded-lg" />
      ))}
    </div>
  );
}
