export interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
    fields?: Record<string, string>;
  };
}

export class ApiError extends Error {
  readonly code: string;
  readonly fields: Record<string, string>;

  constructor(code: string, message: string, fields: Record<string, string> = {}) {
    super(message);
    this.code = code;
    this.fields = fields;
  }
}

export async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  if (response.status === 204) return undefined as T;
  const data = (await response.json()) as T & ApiErrorPayload;
  if (!response.ok) {
    throw new ApiError(
      data.error?.code ?? "unavailable",
      data.error?.message ?? "Request failed.",
      data.error?.fields ?? {},
    );
  }
  return data;
}

/** Reads every page of a cursor-paginated list endpoint. */
export async function requestJsonList<T>(path: string): Promise<T[]> {
  const items: T[] = [];
  let cursor: string | undefined;
  do {
    const url = `${path}?limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`;
    const page = await requestJson<{ items: T[]; nextCursor?: string }>(url);
    items.push(...page.items);
    cursor = page.nextCursor;
  } while (cursor);
  return items;
}
