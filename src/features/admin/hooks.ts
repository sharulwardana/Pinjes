import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { Prisma } from "@prisma/client";
import { errorMessage, fetchApi } from "@/lib/client-api";

type DepositWithStore = Prisma.DepositGetPayload<{
  include: { store: { select: { id: true; name: true } } };
}>;

export interface PendingStore {
  id: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  whatsapp: string;
  description: string;
  bankName: string | null;
  bankAccountName: string | null;
  bankAccountNumber: string | null;
  qrisImagePath: string | null;
  submittedAt: string | null;
  owner: { name: string; email: string };
  documents?: { id: string; type: "STOREFRONT_PHOTO" | "BUSINESS_LICENSE" | "OTHER"; filePath: string; mimeType: string }[];
}

export interface AdminOverviewData {
  overview: {
    usersCount: number;
    activeStoresCount: number;
    activeProductsCount: number;
    activeBookingsCount: number;
    completedBookingsCount: number;
    totalDepositBalance: number;
  };
  stores: {
    id: string;
    name: string;
    slug: string;
    city: string;
    status: "DRAFT" | "PENDING_REVIEW" | "ACTIVE" | "REJECTED" | "SUSPENDED";
    depositBalance: number;
    rejectionReason: string | null;
    createdAt: string;
    owner: { name: string; email: string };
    _count: { products: number; bookings: number };
  }[];
}

export interface AdminReviewItem {
  id: string;
  rating: number;
  comment: string;
  photoPath: string | null;
  isHidden: boolean;
  createdAt: string;
  customer: { name: string; email: string };
  product: { name: string; slug: string };
  store: { name: string };
}

export interface AdminSettingsFormValues {
  platform_name: string;
  service_fee: number;
  minimum_deposit: number;
  low_balance_threshold: number;
  payment_window_hours: number;
  admin_bank_name: string;
  admin_bank_account: string;
  admin_bank_account_name: string;
  support_whatsapp: string;
  maintenance_mode: boolean;
}

async function postJson(url: string, body: unknown) {
  return fetchApi(url, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function usePendingDeposits() {
  return useQuery({
    queryKey: ["admin-pending-deposits"],
    queryFn: () => fetchApi<DepositWithStore[]>("/api/admin/deposits"),
  });
}

export function useApproveDeposit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (depositId: string) => postJson("/api/admin/deposits/approve", { depositId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-pending-deposits"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      toast.success("Deposit berhasil disetujui.");
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err, "Gagal menyetujui deposit."));
    },
  });
}

export function useRejectDeposit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (v: { depositId: string; reason: string }) => postJson("/api/admin/deposits/reject", v),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-pending-deposits"] });
      toast.success("Deposit ditolak.");
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err, "Gagal menolak deposit."));
    },
  });
}

export function usePendingStores() {
  return useQuery({
    queryKey: ["admin-pending-stores"],
    queryFn: () => fetchApi<PendingStore[]>("/api/admin/stores"),
  });
}

export function useApproveStore() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (storeId: string) => postJson("/api/admin/stores/approve", { storeId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-pending-stores"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      toast.success("Toko disetujui.");
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err, "Gagal menyetujui toko."));
    },
  });
}

export function useRejectStore() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (v: { storeId: string; reason: string }) => postJson("/api/admin/stores/reject", v),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-pending-stores"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      toast.success("Toko ditolak.");
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err, "Gagal menolak toko."));
    },
  });
}

export function useAdminOverview() {
  return useQuery({
    queryKey: ["admin-overview"],
    queryFn: () => fetchApi<AdminOverviewData>("/api/admin/overview"),
  });
}

export function useToggleStoreStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (v: { storeId: string; action: "SUSPEND" | "REACTIVATE"; reason?: string }) =>
      postJson("/api/admin/stores/status", v),
    onSuccess: (_, v) => {
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      toast.success(v.action === "SUSPEND" ? "Toko dinonaktifkan." : "Toko diaktifkan kembali.");
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err, "Gagal mengubah status toko."));
    },
  });
}

export function useAdminReviews() {
  return useQuery({
    queryKey: ["admin-reviews"],
    queryFn: () => fetchApi<AdminReviewItem[]>("/api/admin/reviews"),
  });
}

export function useToggleReviewVisibility() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (v: { reviewId: string; hidden: boolean }) => postJson("/api/admin/reviews", v),
    onSuccess: (_, v) => {
      queryClient.invalidateQueries({ queryKey: ["admin-reviews"] });
      toast.success(v.hidden ? "Ulasan disembunyikan." : "Ulasan ditampilkan.");
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err, "Gagal memperbarui visibilitas ulasan."));
    },
  });
}

export function useAdminSettings() {
  return useQuery({
    queryKey: ["admin-settings"],
    queryFn: () => fetchApi<AdminSettingsFormValues>("/api/admin/settings"),
  });
}

export function useUpdateAdminSettings() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: (v: AdminSettingsFormValues) => postJson("/api/admin/settings", v),
    onSuccess: (updated) => {
      queryClient.setQueryData(["admin-settings"], updated);
      toast.success("Pengaturan platform disimpan.");
      router.refresh();
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err, "Gagal menyimpan pengaturan platform."));
    },
  });
}
