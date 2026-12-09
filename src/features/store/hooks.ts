"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { errorMessage, fetchApi } from "@/lib/client-api";

export interface StoreDocumentItem {
  id: string;
  type: "STOREFRONT_PHOTO" | "BUSINESS_LICENSE" | "OTHER";
  filePath: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export function useUpdateStoreSettings() {
  const router = useRouter();

  return useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      fetchApi("/api/store/settings", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      toast.success("Pengaturan toko berhasil disimpan!");
      router.refresh();
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err, "Gagal menyimpan pengaturan"));
    },
  });
}

export function useStoreDocuments() {
  return useQuery({
    queryKey: ["store", "documents"],
    queryFn: () => fetchApi<StoreDocumentItem[]>("/api/store/documents"),
  });
}

export function useAddStoreDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { type: StoreDocumentItem["type"]; fileId: string }) =>
      fetchApi<StoreDocumentItem>("/api/store/documents", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      toast.success("Dokumen verifikasi ditambahkan.");
      queryClient.invalidateQueries({ queryKey: ["store", "documents"] });
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err, "Gagal menambahkan dokumen"));
    },
  });
}

export function useDeleteStoreDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      fetchApi(`/api/store/documents?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      toast.success("Dokumen dihapus.");
      queryClient.invalidateQueries({ queryKey: ["store", "documents"] });
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err, "Gagal menghapus dokumen"));
    },
  });
}
