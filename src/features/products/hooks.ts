import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import type { CreateProductInput } from "./schemas";
import { PRODUCT_CATEGORIES } from "./schemas";
import { errorMessage, fetchApi } from "@/lib/client-api";

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export interface StoreProduct {
  id: string;
  name: string;
  category: ProductCategory;
  description: string;
  pricePerDay: number;
  securityDeposit?: number;
  deposit?: number;
  stock: number;
  minRentalDays?: number;
  maxRentalDays?: number;
  rentalTerms?: string;
  status: "ACTIVE" | "DRAFT" | "INACTIVE";
  photos: string[];
}

export interface ProductBlockedDate {
  id: string;
  date: string;
  type: "BLOCKED" | "MAINTENANCE";
  note: string | null;
}

export function useCreateProduct() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: (data: CreateProductInput) =>
      fetchApi("/api/store/products", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      toast.success("Barang berhasil ditambahkan");
      queryClient.invalidateQueries({ queryKey: ["store", "products"] });
      router.push("/dashboard/store/products");
      router.refresh();
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err, "Gagal menambahkan barang"));
    },
  });
}

export function useUploadProductImage() {
  return useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append("kind", "product");
      fd.append("file", file);

      const res = await fetch("/api/files/upload", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Gagal upload gambar");
      return json.data.path as string;
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err, "Gagal upload gambar"));
    },
  });
}

export function useStoreProduct(id: string) {
  return useQuery({
    queryKey: ["store", "products", id],
    queryFn: () => fetchApi<StoreProduct>(`/api/store/products/${id}`),
    enabled: Boolean(id),
  });
}

export function useUpdateProduct() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: CreateProductInput }) =>
      fetchApi(`/api/store/products/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    onSuccess: (_, variables) => {
      toast.success("Barang berhasil diperbarui");
      queryClient.invalidateQueries({ queryKey: ["store", "products"] });
      queryClient.invalidateQueries({ queryKey: ["store", "products", variables.id] });
      router.push("/dashboard/store/products");
      router.refresh();
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err, "Gagal memperbarui barang"));
    },
  });
}

export function useDeleteProduct() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: (id: string) =>
      fetchApi(`/api/store/products/${id}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      toast.success("Barang berhasil dinonaktifkan");
      queryClient.invalidateQueries({ queryKey: ["store", "products"] });
      router.push("/dashboard/store/products");
      router.refresh();
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err, "Gagal menonaktifkan barang"));
    },
  });
}

export function useProductBlockedDates(productId: string) {
  return useQuery({
    queryKey: ["store", "products", productId, "availability"],
    queryFn: () => fetchApi<ProductBlockedDate[]>(`/api/store/products/${productId}/availability`),
    enabled: Boolean(productId),
  });
}

export function useToggleProductBlock(productId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { date: string; blocked: boolean; type?: "BLOCKED" | "MAINTENANCE"; note?: string }) =>
      fetchApi(`/api/store/products/${productId}/availability`, {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: (_, v) => {
      toast.success(v.blocked ? "Tanggal berhasil diblokir." : "Blokir tanggal dibuka.");
      queryClient.invalidateQueries({ queryKey: ["store", "products", productId, "availability"] });
      queryClient.invalidateQueries({ queryKey: ["product-calendar", productId] });
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err, "Gagal memperbarui ketersediaan."));
    },
  });
}
