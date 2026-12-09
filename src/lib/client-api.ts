export interface ApiErrorBody {
  message?: string;
  errors?: Record<string, string[]>;
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly info: ApiErrorBody;

  constructor(message: string, status: number, info: ApiErrorBody = {}) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.info = info;
  }
}

export function extractFirstApiError(body: ApiErrorBody | null | undefined, fallback = "Terjadi kesalahan"): string {
  const firstField = Object.values(body?.errors ?? {}).flat().find((msg) => typeof msg === "string" && msg.trim());
  return firstField || body?.message || fallback;
}

export async function fetchApi<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers ?? {}),
    },
  });

  const json = (await res.json().catch(() => ({}))) as { data?: T } & ApiErrorBody;
  if (!res.ok) {
    throw new ApiClientError(extractFirstApiError(json, "Terjadi kesalahan"), res.status, json);
  }

  return json.data as T;
}

export async function uploadFileRequest(
  file: File,
  kind: "product" | "store-logo" | "store-cover" | "qris" | "store-doc" | "deposit-proof" | "payment-proof" | "review",
): Promise<{ path: string; mimeType: string; sizeBytes: number }> {
  const fd = new FormData();
  fd.append("kind", kind);
  fd.append("file", file);

  const res = await fetch("/api/files/upload", {
    method: "POST",
    body: fd,
  });
  const json = (await res.json().catch(() => ({}))) as {
    data?: { path: string; mimeType: string; sizeBytes: number };
  } & ApiErrorBody;

  if (!res.ok || !json.data) {
    throw new ApiClientError(extractFirstApiError(json, "Gagal mengunggah file."), res.status, json);
  }
  return json.data;
}

export function errorMessage(error: unknown, fallback = "Terjadi kesalahan") {
  if (error instanceof ApiClientError) {
    return extractFirstApiError(error.info, error.message || fallback);
  }
  return error instanceof Error && error.message ? error.message : fallback;
}
