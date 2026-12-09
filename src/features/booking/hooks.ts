import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import type { CreateBookingInput } from "./schemas";
import { errorMessage, fetchApi, uploadFileRequest } from "@/lib/client-api";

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
      const uploaded = await uploadFileRequest(data.file, "payment-proof");

      // 2. Hubungkan ke pesanan
      return fetchApi("/api/bookings/payment", {
        method: "POST",
        body: JSON.stringify({
          bookingId: data.bookingId,
          fileId: uploaded.path,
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
    mutationFn: ({ bookingId, status, reason }: { bookingId: string; status: string; reason?: string }) =>
      fetchApi("/api/bookings/status", {
        method: "POST",
        body: JSON.stringify({ bookingId, status, ...(reason ? { reason } : {}) }),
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
