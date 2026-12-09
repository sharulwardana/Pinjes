import { ProductCard, type ProductCardData } from "@/components/product-card";

/**
 * Grid otomatis: jumlah kolom menyesuaikan lebar layar (1 kolom di Mobile S,
 * 6+ kolom di 4K) tanpa perlu breakpoint tambahan.
 */
export function HomeProductFeed({ initialProducts }: { initialProducts: ProductCardData[] }) {
  return (
    <div className="grid grid-cols-1 gap-3.5 xs:grid-cols-2 xs:gap-4 md:grid-cols-3 md:gap-6 lg:grid-cols-4">
      {initialProducts.map((product, i) => (
        <ProductCard key={product.id} product={product} priority={i < 2} />
      ))}
    </div>
  );
}

