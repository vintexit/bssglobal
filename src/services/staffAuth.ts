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
