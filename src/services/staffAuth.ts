/**
 * Staff authentication for the internal portals (/admin, /cockpit).
 *
 * LIVE (production default): staff sign in through Supabase Auth
 * (VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY). The account's
 * `user_metadata.role` must be one of the BSS Global staff roles;
 * /admin additionally requires `super_admin`.
 *
 * DEMO (`?demo=true` or VITE_DEMO_MODE=true): the portals open without
 * sign-in and the instant role switcher is available — never in production.
 *
 * A signed-in staff session is cached in localStorage so refreshes keep
 * you signed in on that device.
 */

import { useEffect, useState } from 'react';
import type { StaffRole } from '@/types/ecosystem';

const ENV = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
const SUPABASE_URL = (ENV.VITE_SUPABASE_URL ?? '').replace(/\/+$/, '');
const SUPABASE_ANON_KEY = ENV.VITE_SUPABASE_ANON_KEY ?? '';
const SESSION_KEY = 'bssglobal.staff.session';

export interface StaffUser {
  id: string;
  email: string;
  fullName: string;
  role: StaffRole;
  provider: 'supabase';
}

const STAFF_ROLES: readonly StaffRole[] = ['super_admin', 'senior_manager', 'work_permit_b2b', 'visa_consultant'];

let session: StaffUser | null = readSession();
const listeners = new Set<() => void>();

function readSession(): StaffUser | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as StaffUser) : null;
  } catch {
    return null;
  }
}

function setSession(user: StaffUser | null): void {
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

export async function signInStaff(email: string, password: string): Promise<StaffSignInResult> {
  const trimmed = email.trim().toLowerCase();
  if (!trimmed || !password) return { ok: false, error: 'Enter your staff email and password.' };
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return {
      ok: false,
      error:
        'Staff sign-in needs Supabase Auth (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY). For the demo build open ?demo=true.',
    };
  }
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY },
      body: JSON.stringify({ email: trimmed, password }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error_description?: string; message?: string; msg?: string };
      return { ok: false, error: body.error_description ?? body.message ?? body.msg ?? 'Sign-in failed — check your credentials.' };
    }
    const json = (await res.json()) as {
      user?: { id: string; email?: string; user_metadata?: Record<string, unknown> };
    };
    const meta = json.user?.user_metadata ?? {};
    const role = typeof meta.role === 'string' ? (meta.role as StaffRole) : null;
    if (!role || !STAFF_ROLES.includes(role)) {
      return { ok: false, error: 'This account is not a BSS Global staff account.' };
    }
    const fullName = typeof meta.fullName === 'string' && meta.fullName ? meta.fullName : trimmed;
    setSession({
      id: json.user?.id ?? trimmed,
      email: trimmed,
      fullName,
      role,
      provider: 'supabase',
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
