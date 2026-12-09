import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import type { CreateBookingInput } from "./schemas";
import { errorMessage, fetchApi } from "@/lib/client-api";

export function useCreateBooking() {
  const router = useRouter();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateBookingInput) =>
      fetchApi<{ id: string; code: string }>("/api/bookings", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: (data) => {
      toast.success("Pesanan berhasil dibuat!");
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      router.push(`/orders/${data.code}`);
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err, "Gagal membuat pesanan"));
    },
  });
}

export function useUploadPayment() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: async (data: {
      bookingId: string;
      file: File;
      senderName: string;
      method?: "BANK_TRANSFER" | "QRIS";
    }) => {
      // 1. Upload file
      const fd = new FormData();
      fd.append("kind", "payment-proof");
      fd.append("file", data.file);

      const upRes = await fetch("/api/files/upload", {
        method: "POST",
        body: fd,
      });
      const upJson = await upRes.json();
      if (!upRes.ok) throw new Error(upJson.message || "Gagal upload bukti pembayaran");

      // 2. Hubungkan ke pesanan
      return fetchApi("/api/bookings/payment", {
        method: "POST",
        body: JSON.stringify({
          bookingId: data.bookingId,
          fileId: upJson.data.path,
          senderName: data.senderName,
          method: data.method ?? "BANK_TRANSFER",
        }),
      });
    },
    onSuccess: () => {
      toast.success("Bukti pembayaran berhasil diunggah!");
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      router.refresh();
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err, "Gagal mengunggah bukti pembayaran"));
    },
  });
}

export function useConfirmPayment() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: (bookingId: string) =>
      fetchApi("/api/bookings/payment/confirm", {
        method: "POST",
        body: JSON.stringify({ bookingId }),
      }),
    onSuccess: () => {
      toast.success("Pembayaran dikonfirmasi!");
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      router.refresh();
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err, "Gagal konfirmasi"));
    },
  });
}

export function useUpdateBookingStatus() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: ({ bookingId, status }: { bookingId: string; status: string }) =>
      fetchApi("/api/bookings/status", {
        method: "POST",
        body: JSON.stringify({ bookingId, status }),
      }),
    onSuccess: () => {
      toast.success("Status pesanan berhasil diperbarui.");
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      router.refresh();
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err, "Gagal memperbarui status."));
    },
  });
}
