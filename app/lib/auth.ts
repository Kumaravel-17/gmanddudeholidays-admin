'use server';

import { cookies } from 'next/headers';

const API_URL = process.env.API_URL;
const TOKEN_COOKIE = 'gmd_token';

export type AuthState = { ok: boolean; error?: string } | null;


async function callAuth(path: 'login' | 'register', payload: Record<string, string>): Promise<AuthState> {
  try {
    const res = await fetch(`${API_URL}/api/auth/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const body = await res.json();

    if (!res.ok) return { ok: false, error: body.message || 'Request failed' };
    if (!body.token) return { ok: false, error: 'Server did not return a token' };

    (await cookies()).set(TOKEN_COOKIE, body.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24, 
    });
    return { ok: true };
  } catch {
    return { ok: false, error: 'Cannot reach the API server. Is it running?' };
  }
}

export async function loginAction(_prev: AuthState, formData: FormData) {
  return callAuth('login', {
    email: String(formData.get('email') ?? ''),
    password: String(formData.get('password') ?? ''),
  });
}

export async function registerAction(_prev: AuthState, formData: FormData) {
  return callAuth('register', {
    name: String(formData.get('name') ?? ''),
    email: String(formData.get('email') ?? ''),
    password: String(formData.get('password') ?? ''),
  });
}

// Tells the API to invalidate the token (bumps tokenVersion), then clears the cookie.
// The cookie is cleared even if the API is down, so the user is always logged out locally.
export async function logoutAction() {
  const store = await cookies();
  const token = store.get(TOKEN_COOKIE)?.value;

  if (token) {
    try {
      await fetch(`${API_URL}/api/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      // API unreachable: still log out locally.
    }
  }

  store.delete(TOKEN_COOKIE);
}

export async function getToken() {
  return (await cookies()).get(TOKEN_COOKIE)?.value;
}
