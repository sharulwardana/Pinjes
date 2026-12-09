import { Skeleton } from "@/components/ui/skeleton";

export default function OrdersLoading() {
  return (
    <div className="shell space-y-8 pb-12 pt-6" role="status" aria-live="polite">
      <span className="sr-only">Memuat pesanan...</span>
      <Skeleton className="h-10 w-56 rounded-full" />
      <div className="flex gap-2 overflow-hidden">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-28 shrink-0 rounded-full" />
        ))}
      </div>
      <div className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(min(100%,24rem),1fr))]">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-44 w-full rounded-[1.75rem]" />
        ))}
      </div>
    </div>
  );
}
