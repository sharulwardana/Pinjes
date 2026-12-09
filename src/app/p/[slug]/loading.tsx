import { Skeleton } from "@/components/ui/skeleton";

export default function ProductDetailLoading() {
  return (
    <div className="shell space-y-8 pb-12 pt-6" role="status" aria-live="polite">
      <span className="sr-only">Memuat detail barang...</span>
      <div className="space-y-4">
        <Skeleton className="h-4 w-56 rounded-full" />
        <Skeleton className="h-12 w-full max-w-2xl rounded-2xl" />
        <Skeleton className="h-10 w-64 rounded-full" />
      </div>
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7 2xl:col-span-8">
          <Skeleton className="aspect-4/3 w-full rounded-4xl" />
          <Skeleton className="h-44 w-full rounded-4xl" />
        </div>
        <div className="lg:col-span-5 2xl:col-span-4">
          <Skeleton className="h-136 w-full rounded-4xl" />
        </div>
      </div>
    </div>
  );
}
