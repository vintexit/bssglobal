/**
 * Staff authentication for the internal portals (/admin, /cockpit).
 *
 * LIVE (production default): staff sign in through Supabase Auth
 * (VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY). Authorization comes
 * ONLY from `app_metadata.role` — the claim that is writable exclusively
 * by the service role / admin tooling. `user_metadata` is client-writable
 * and is NEVER trusted for roles (a user who sets
 * `user_metadata.role = "super_admin"` themselves is denied).
 * /admin additionally requires `super_admin`.
 *
 * DEMO (`?demo=true` or VITE_DEMO_MODE=true): the portals open without
 * sign-in and the instant role switcher is available — never in production.
 *
 * A signed-in staff session is cached in localStorage so refreshes keep
 * you signed in on that device. The cache is a UX convenience only — the
 * FastAPI backend re-enforces RBAC on every request.
 */

import { useEffect, useState } from 'react';
import type { StaffRole } from '@/types/ecosystem';

function env(): Record<string, string | undefined> {
  // import.meta.env is the browser source of truth; process.env (guarded —
  // absent in browsers) lets node-based tests stub values with vi.stubEnv.
  const procEnv = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
  return { ...(procEnv ?? {}), ...metaEnv };
}

const SESSION_KEY = 'bssglobal.staff.session';

export interface StaffUser {
  id: string;
  email: string;
  fullName: string;
  role: StaffRole;
  provider: 'supabase';
}

/**
 * The signed-in staff session also carries the Supabase access token, because
 * the orchestrator authorises staff calls by that token. Without it the panel
 * only sends the public anon key and every protected endpoint answers 403.
 */
interface StaffSessionRecord extends StaffUser {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
}

const STAFF_ROLES: readonly StaffRole[] = ['super_admin', 'senior_manager', 'work_permit_b2b', 'visa_consultant'];

let session: StaffSessionRecord | null = readSession();
const listeners = new Set<() => void>();

function readSession(): StaffSessionRecord | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as StaffSessionRecord) : null;
  } catch {
    return null;
  }
}

function setSession(user: StaffSessionRecord | null): void {
  session = user;
  try {
    if (user) window.localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    else window.localStorage.removeItem(SESSION_KEY);
  } catch {
    /* storage unavailable — in-memory session only */
  }
  for (const listener of listeners) listener();
}

export function useStaffAuth(): { user: StaffUser | null } {
  const [, bump] = useState(0);
  useEffect(() => {
    const listener = () => bump((n) => n + 1);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return { user: session };
}

export function signOutStaff(): void {
  setSession(null);
}

/** Immediate session read (for post-sign-in flows — not reactive). */
export function getStaffSession(): StaffUser | null {
  return session;
}

export interface StaffSignInResult {
  ok: boolean;
  error?: string;
}

/**
 * Resolve the staff role from a Supabase Auth user object.
 *
 * SECURITY: the role is read from `app_metadata.role` ONLY (server /
 * service-role writable). `user_metadata` is editable by the signed-in
 * user and must never grant staff access — spoofing
 * `user_metadata.role = "super_admin"` returns null (denied) here.
 */
export function staffRoleFromAuthUser(user: {
  app_metadata?: Record<string, unknown> | null;
  user_metadata?: Record<string, unknown> | null;
}): StaffRole | null {
  const appMeta = user.app_metadata ?? {};
  const role = typeof appMeta.role === 'string' ? (appMeta.role as StaffRole) : null;
  return role && STAFF_ROLES.includes(role) ? role : null;
}

export async function signInStaff(email: string, password: string): Promise<StaffSignInResult> {
  const trimmed = email.trim().toLowerCase();
  if (!trimmed || !password) return { ok: false, error: 'Enter your staff email and password.' };
  const supabaseUrl = (env().VITE_SUPABASE_URL ?? '').replace(/\/+$/, '');
  const anonKey = env().VITE_SUPABASE_ANON_KEY ?? '';
  if (!supabaseUrl || !anonKey) {
    return {
      ok: false,
      error:
        'Staff sign-in needs Supabase Auth (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY). For the demo build open ?demo=true.',
    };
  }
  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: anonKey },
      body: JSON.stringify({ email: trimmed, password }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error_description?: string; message?: string; msg?: string };
      return { ok: false, error: body.error_description ?? body.message ?? body.msg ?? 'Sign-in failed — check your credentials.' };
    }
    const json = (await res.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      user?: {
        id: string;
        email?: string;
        app_metadata?: Record<string, unknown> | null;
        user_metadata?: Record<string, unknown> | null;
      };
    };
    // Authorization: app_metadata.role only — never user_metadata.
    const role = staffRoleFromAuthUser(json.user ?? {});
    if (!role) {
      return { ok: false, error: 'This account is not a BSS Global staff account.' };
    }
    // Display name only (user-editable metadata, never authorization).
    const displayMeta = json.user?.user_metadata ?? {};
    const fullName =
      typeof displayMeta.fullName === 'string' && displayMeta.fullName ? displayMeta.fullName : trimmed;
    setSession({
      id: json.user?.id ?? trimmed,
      email: trimmed,
      fullName,
      role,
      provider: 'supabase',
      accessToken: json.access_token,
      refreshToken: json.refresh_token,
      expiresAt: json.expires_in ? Date.now() + json.expires_in * 1000 : undefined,
    });
    return { ok: true };
  } catch {
    return { ok: false, error: 'Network error while contacting the auth service — try again.' };
  }
}

/** Role allowed on a given internal portal. */
export function roleAllowedOnPortal(role: StaffRole, portal: 'admin' | 'cockpit'): boolean {
  return portal === 'admin' ? role === 'super_admin' : STAFF_ROLES.includes(role);
}

/**
 * True when the portal must show the staff sign-in gate (production mode).
 * Demo mode opens the portals without sign-in — never enabled in production.
 */
export function staffGateActive(
  portal: 'admin' | 'cockpit',
  demoMode: boolean,
  user: StaffUser | null,
): boolean {
  return !demoMode && !(user && roleAllowedOnPortal(user.role, portal));
}


/** Refresh the Supabase access token before it expires. */
async function refreshStaffSession(): Promise<string | null> {
  const current = readSession();
  if (!current?.refreshToken) return null;
  const supabaseUrl = (env().VITE_SUPABASE_URL ?? '').replace(/\/+$/, '');
  const anonKey = env().VITE_SUPABASE_ANON_KEY ?? '';
  if (!supabaseUrl || !anonKey) return null;
  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: anonKey },
      body: JSON.stringify({ refresh_token: current.refreshToken }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };
    if (!json.access_token) return null;
    setSession({
      ...current,
      accessToken: json.access_token,
      refreshToken: json.refresh_token ?? current.refreshToken,
      expiresAt: json.expires_in ? Date.now() + json.expires_in * 1000 : undefined,
    });
    return json.access_token;
  } catch {
    return null;
  }
}

/**
 * The bearer token the orchestrator should receive for staff calls.
 * Returns null when nobody is signed in, so callers can fall back.
 */
export async function getStaffAccessToken(): Promise<string | null> {
  const current = readSession();
  if (!current) return null;
  const expiringSoon = current.expiresAt ? current.expiresAt - Date.now() < 60_000 : false;
  if (!current.accessToken || expiringSoon) {
    return (await refreshStaffSession()) ?? current.accessToken ?? null;
  }
  return current.accessToken;
}

// ── The account itself ──────────────────────────────────────
// A staff member owns their profile: display name, email and password. All
// three go through Supabase Auth with the signed-in access token, so the
// server stays the only authority — nothing here can grant a role.

function authEnv(): { url: string; anon: string } {
  return {
    url: (env().VITE_SUPABASE_URL ?? '').replace(/\/+$/, ''),
    anon: env().VITE_SUPABASE_ANON_KEY ?? '',
  };
}

export interface AccountResult {
  ok: boolean;
  error?: string;
  message?: string;
}

async function updateAuthUser(body: Record<string, unknown>): Promise<AccountResult> {
  const token = await getStaffAccessToken();
  if (!token) return { ok: false, error: 'Your session ended — sign in again to change your account.' };
  const { url, anon } = authEnv();
  if (!url || !anon) {
    return { ok: false, error: 'Account changes need Supabase Auth. The demo build has no real account to change.' };
  }
  try {
    const res = await fetch(`${url}/auth/v1/user`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', apikey: anon, Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const body2 = (await res.json().catch(() => ({}))) as { error_description?: string; message?: string; msg?: string };
      return { ok: false, error: body2.error_description ?? body2.message ?? body2.msg ?? 'The auth service refused that change.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Network error while contacting the auth service — try again.' };
  }
}

/** Rename yourself. Display name only: it never changes authorization. */
export async function updateStaffName(fullName: string): Promise<AccountResult> {
  const clean = fullName.trim();
  if (clean.length < 2) return { ok: false, error: 'Enter the name you want on your files.' };
  const result = await updateAuthUser({ data: { fullName: clean } });
  if (result.ok) {
    const current = readSession();
    if (current) setSession({ ...current, fullName: clean });
    return { ok: true, message: 'Name updated.' };
  }
  return result;
}

/**
 * Ask Supabase to move the account to a new email. Supabase mails a
 * confirmation link; the address only changes once it is opened, so the
 * session keeps the old email until then.
 */
export async function requestStaffEmailChange(email: string): Promise<AccountResult> {
  const clean = email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean)) return { ok: false, error: 'That does not look like an email address.' };
  const current = readSession();
  if (current && current.email.toLowerCase() === clean) return { ok: false, error: 'That is already your email address.' };
  const result = await updateAuthUser({ email: clean });
  return result.ok
    ? { ok: true, message: `Confirmation sent to ${clean}. The address changes only after you open that link.` }
    : result;
}

/** Change your own password, proving the current one first. */
export async function changeStaffPassword(currentPassword: string, nextPassword: string): Promise<AccountResult> {
  if (nextPassword.length < 8) return { ok: false, error: 'Use at least 8 characters.' };
  if (nextPassword === currentPassword) return { ok: false, error: 'The new password is the same as the old one.' };
  const current = readSession();
  if (!current) return { ok: false, error: 'Sign in again to change your password.' };
  const proof = await signInStaff(current.email, currentPassword);
  if (!proof.ok) return { ok: false, error: 'That current password is not right.' };
  const result = await updateAuthUser({ password: nextPassword });
  return result.ok ? { ok: true, message: 'Password changed. Other devices keep their session until it expires.' } : result;
}

/** Sign out of every device, not only this browser. */
export async function signOutEverywhere(): Promise<AccountResult> {
  const token = await getStaffAccessToken();
  const { url, anon } = authEnv();
  if (token && url && anon) {
    try {
      await fetch(`${url}/auth/v1/logout?scope=global`, {
        method: 'POST',
        headers: { apikey: anon, Authorization: `Bearer ${token}` },
      });
    } catch {
      /* the local session still goes — the server will expire the rest */
    }
  }
  signOutStaff();
  return { ok: true, message: 'Signed out on every device.' };
}

export interface StaffAccountDetail extends StaffUser {
  signedInUntil: number | null;
}

/** Everything the account page shows about the signed-in person. */
export function getStaffAccount(): StaffAccountDetail | null {
  const current = readSession();
  if (!current) return null;
  return {
    id: current.id,
    email: current.email,
    fullName: current.fullName,
    role: current.role,
    provider: current.provider,
    signedInUntil: current.expiresAt ?? null,
  };
}
