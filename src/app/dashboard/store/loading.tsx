import { Skeleton } from "@/components/ui/skeleton";

export default function StoreDashboardLoading() {
  return (
    <div className="space-y-8" role="status" aria-live="polite">
      <span className="sr-only">Memuat dashboard toko...</span>
      <Skeleton className="h-10 w-64 rounded-full" />
      <div className="grid grid-cols-1 gap-4 xs:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-44 w-full rounded-[1.75rem]" />
        ))}
      </div>
    </div>
  );
}
