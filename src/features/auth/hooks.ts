import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import type { LoginInput, ProfileInput, RegisterInput } from "./schemas";
import type { RoleKey } from "@prisma/client";
import { errorMessage, fetchApi } from "@/lib/client-api";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: RoleKey;
  storeId: string | null;
}

export function useAuth() {
  const { data: user, isLoading } = useQuery<SessionUser | null>({
    queryKey: ["auth", "me"],
    queryFn: () => fetchApi("/api/auth/me"),
  });

  return { user, isLoading };
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: (data: ProfileInput) =>
      fetchApi<SessionUser>("/api/auth/me", {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    onSuccess: (updated) => {
      toast.success("Profil berhasil diperbarui");
      queryClient.setQueryData(["auth", "me"], updated);
      router.refresh();
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err, "Gagal memperbarui profil"));
    },
  });
}

export function useLogin() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: ({ next: _next, ...data }: LoginInput & { next?: string }) =>
      fetchApi<{ id: string; role: RoleKey }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: (data, variables) => {
      toast.success("Berhasil masuk");
      queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      router.refresh();

      const next = variables?.next;
      if (next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")) {
        router.push(next);
        return;
      }

      if (data.role === "ADMIN") router.push("/admin");
      else if (data.role === "STORE_OWNER") router.push("/dashboard/store");
      else router.push("/orders");
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err, "Gagal masuk"));
    },
  });
}

export function useRegister() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: ({ next: _next, ...data }: RegisterInput & { next?: string }) =>
      fetchApi<{ id: string; role: RoleKey }>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: (data, variables) => {
      toast.success("Pendaftaran berhasil");
      queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      router.refresh();

      const next = variables?.next;
      if (next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")) {
        router.push(next);
        return;
      }

      if (data.role === "STORE_OWNER") router.push("/dashboard/store");
      else router.push("/orders");
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err, "Gagal mendaftar"));
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: () => fetchApi("/api/auth/logout", { method: "POST" }),
    onSuccess: () => {
      toast.success("Berhasil keluar");
      queryClient.clear();
      router.push("/login");
      router.refresh();
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err, "Gagal keluar"));
    },
  });
}
