/** The address in .env.example, so a fresh setup works without a frontend .env.local. */
export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001';

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
  }
}

async function call<T>(path: string, accessToken: string, init: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string; message?: string; code?: string } | null;
    throw new ApiError(body?.error ?? body?.message ?? `Request failed (${res.status})`, res.status, body?.code);
  }
  return res.json() as Promise<T>;
}

export const apiGet = <T>(path: string, accessToken: string) => call<T>(path, accessToken, {});

export const apiSend = <T>(method: 'POST' | 'DELETE', path: string, accessToken: string, body?: unknown) =>
  call<T>(path, accessToken, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
