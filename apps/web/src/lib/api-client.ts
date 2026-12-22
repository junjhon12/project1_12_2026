import type { ApiResponse, PaginationMeta } from "@provisions/shared";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
  }
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string | null;
  cache?: RequestCache;
}

export async function apiRequest<TData>(
  path: string,
  options: RequestOptions = {}
): Promise<{ data: TData; meta?: PaginationMeta }> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method ?? "GET",
    headers,
    credentials: "include",
    cache: options.cache ?? "no-store",
    ...(options.body !== undefined
      ? { body: JSON.stringify(options.body) }
      : {}),
  });

  const payload = (await response.json()) as ApiResponse<TData>;

  if (!response.ok || !payload.success) {
    const code = payload.success ? "INTERNAL_ERROR" : payload.error.code;
    const message = payload.success
      ? "Request failed"
      : payload.error.message;
    throw new ApiClientError(response.status, code, message);
  }

  return { data: payload.data, meta: payload.meta };
}

export function getHealthUrl(): string {
  return `${API_BASE_URL}/health`;
}