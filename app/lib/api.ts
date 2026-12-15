// Server-side only: imported by the 'use server' action files (buses.ts, bookings.ts).
import { getToken } from './auth';

// Shared fetch for server actions: calls the Express API with the JWT from the httpOnly cookie.
const API_URL = process.env.API_URL;

export type Result<T> = { ok: true; data: T } | { ok: false; error: string; unauthorized?: boolean };

export async function apiCall<T>(path: string, init: RequestInit = {}, auth = true): Promise<Result<T>> {
  try {
    const headers = new Headers(init.headers);
    if (auth) {
      const token = await getToken();
      if (!token) return { ok: false, error: 'You are signed out. Please log in again.', unauthorized: true };
      headers.set('Authorization', `Bearer ${token}`);
    }
    if (typeof init.body === 'string') headers.set('Content-Type', 'application/json');
    const res = await fetch(`${API_URL}${path}`, { ...init, headers, cache: 'no-store' });
    const body = await res.json().catch(() => ({}));

    if (res.status === 401) return { ok: false, error: 'Session expired. Please log in again.', unauthorized: true };
    if (!res.ok) return { ok: false, error: body.message || `Request failed (${res.status})` };
    return { ok: true, data: body as T };
  } catch {
    return { ok: false, error: 'Cannot reach the API server. Is it running?' };
  }
}
