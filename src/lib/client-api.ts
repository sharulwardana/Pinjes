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

export async function fetchApi<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers ?? {}),
    },
  });

  const json = (await res.json()) as { data?: T } & ApiErrorBody;
  if (!res.ok) {
    throw new ApiClientError(json.message ?? "Terjadi kesalahan", res.status, json);
  }

  return json.data as T;
}

export function errorMessage(error: unknown, fallback = "Terjadi kesalahan") {
  return error instanceof Error && error.message ? error.message : fallback;
}
