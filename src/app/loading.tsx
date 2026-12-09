import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="shell space-y-12 py-10" role="status" aria-live="polite">
      <span className="sr-only">Memuat halaman...</span>
      <div className="grid items-center gap-8 lg:grid-cols-[1.15fr_1fr]">
        <div className="space-y-5">
          <Skeleton className="h-4 w-48 rounded-full" />
          <Skeleton className="h-24 w-full max-w-xl rounded-3xl" />
          <Skeleton className="h-6 w-full max-w-md rounded-full" />
          <Skeleton className="h-14 w-full max-w-xl rounded-full" />
        </div>
        <Skeleton className="h-80 w-full rounded-4xl lg:h-120" />
      </div>
    </div>
  );
}
