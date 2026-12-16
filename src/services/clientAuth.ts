/**
 * Client authentication — Sign Up / Sign In / One-Click Demo Login.
 *
 * Modes (first match wins):
 *  1. Supabase Auth  — when `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`
 *     are configured: standard email/password sign-up + password grant
 *     sign-in over the GoTrue REST API (no SDK dependency).
 *  2. Local fallback — seamless: accounts live in localStorage with a
 *     non-plaintext password hash, so sign-up/sign-in always work even
 *     when Supabase is unreachable or unconfigured (demo deployments).
 *  3. Demo login     — instant investor walkthrough, no typing needed.
 *
 * The session is persisted and restored across reloads; nothing here is
 * a server secret and no password is ever stored verbatim.
 */

import { useSyncExternalStore } from 'react';

const ENV = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
const SUPABASE_URL = (ENV.VITE_SUPABASE_URL ?? '').replace(/\/+$/, '');
const SUPABASE_ANON_KEY = ENV.VITE_SUPABASE_ANON_KEY ?? '';
const SUPABASE_AUTH_ENABLED = SUPABASE_URL !== '' && SUPABASE_ANON_KEY !== '';

const USERS_KEY = 'bssglobal.client.users';
const SESSION_KEY = 'bssglobal.client.session';

export interface ClientUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  nationalityIso2: string;
  provider: 'supabase' | 'local' | 'demo';
}

interface StoredUser {
  fullName: string;
  email: string;
  phone: string;
  nationalityIso2: string;
  pwHash: string;
}

export interface ClientAuthState {
  user: ClientUser | null;
  modalOpen: boolean;
}

/** Tiny deterministic hash — demo-grade, never store raw passwords. */
function hashPassword(password: string): string {
  let h = 5381;
  for (let i = 0; i < password.length; i++) h = ((h << 5) + h + password.charCodeAt(i)) | 0;
  return `h${(h >>> 0).toString(16)}`;
}

function readUsers(): StoredUser[] {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY) ?? '[]') as StoredUser[];
  } catch {
    return [];
  }
}

function writeUsers(users: StoredUser[]): void {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function loadSession(): ClientUser | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as ClientUser) : null;
  } catch {
    return null;
  }
}

function persistSession(user: ClientUser | null): void {
  if (user) localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  else localStorage.removeItem(SESSION_KEY);
}

// ── Tiny observable store (works across header, portal, wizard) ──

let state: ClientAuthState = { user: loadSession(), modalOpen: false };
const listeners = new Set<() => void>();

function emit(): void {
  state = { ...state };
  listeners.forEach((l) => l());
}

function setState(patch: Partial<ClientAuthState>): void {
  state = { ...state, ...patch };
  emit();
}

export function subscribeClientAuth(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getClientAuthState(): ClientAuthState {
  return state;
}

export function useClientAuth(): ClientAuthState {
  return useSyncExternalStore(subscribeClientAuth, getClientAuthState, getClientAuthState);
}

export function openAuthModal(): void {
  setState({ modalOpen: true });
}

export function closeAuthModal(): void {
  setState({ modalOpen: false });
}

// ── Supabase GoTrue REST helpers (used only when configured) ──

async function supabaseRequest(path: string, body: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const msg = typeof json.error_description === 'string' ? json.error_description : typeof json.msg === 'string' ? json.msg : 'Authentication failed';
    throw new Error(msg);
  }
  return json;
}

interface SignUpInput {
  fullName: string;
  email: string;
  phone: string;
  nationalityIso2: string;
  password: string;
}

function localSignUp(input: SignUpInput): ClientUser {
  const users = readUsers();
  const email = input.email.trim().toLowerCase();
  const phone = input.phone.trim();
  if (!email && !phone) throw new Error('Email or phone is required.');
  if (users.some((u) => (email && u.email === email) || (phone && u.phone === phone))) {
    throw new Error('An account with these details already exists — sign in instead.');
  }
  if (input.password.length < 4) throw new Error('Password must be at least 4 characters.');
  users.push({
    fullName: input.fullName.trim() || 'Traveler',
    email,
    phone,
    nationalityIso2: input.nationalityIso2,
    pwHash: hashPassword(input.password),
  });
  writeUsers(users);
  return {
    id: `usr-${Date.now().toString(36)}`,
    fullName: input.fullName.trim() || 'Traveler',
    email,
    phone,
    nationalityIso2: input.nationalityIso2,
    provider: 'local',
  };
}

export async function signUp(input: SignUpInput): Promise<ClientUser> {
  let user: ClientUser | null = null;
  if (SUPABASE_AUTH_ENABLED) {
    try {
      const json = await supabaseRequest('signup', {
        email: input.email.trim(),
        password: input.password,
        data: { full_name: input.fullName, phone: input.phone, nationality: input.nationalityIso2 },
      });
      const supaUser = (json.user ?? json) as { id?: string };
      user = {
        id: supaUser.id ?? `usr-${Date.now().toString(36)}`,
        fullName: input.fullName.trim() || 'Traveler',
        email: input.email.trim().toLowerCase(),
        phone: input.phone.trim(),
        nationalityIso2: input.nationalityIso2,
        provider: 'supabase',
      };
    } catch {
      user = null; // seamless local fallback
    }
  }
  if (!user) user = localSignUp(input);
  persistSession(user);
  setState({ user, modalOpen: false });
  return user;
}

export async function signIn(identifier: string, password: string): Promise<ClientUser> {
  const id = identifier.trim();
  let user: ClientUser | null = null;

  if (SUPABASE_AUTH_ENABLED && id.includes('@')) {
    try {
      const json = await supabaseRequest('token?grant_type=password', { email: id, password });
      const supaUser = (json.user ?? {}) as { id?: string; user_metadata?: Record<string, unknown> };
      const meta = supaUser.user_metadata ?? {};
      user = {
        id: supaUser.id ?? `usr-${Date.now().toString(36)}`,
        fullName: (typeof meta.full_name === 'string' && meta.full_name) || id.split('@')[0] || 'Traveler',
        email: id.toLowerCase(),
        phone: typeof meta.phone === 'string' ? meta.phone : '',
        nationalityIso2: (typeof meta.nationality === 'string' && meta.nationality) || 'BD',
        provider: 'supabase',
      };
    } catch {
      user = null; // fall through to local
    }
  }

  if (!user) {
    const found = readUsers().find(
      (u) => (id.includes('@') && u.email === id.toLowerCase()) || (!id.includes('@') && u.phone === id),
    );
    if (!found || found.pwHash !== hashPassword(password)) {
      throw new Error('No account matches those details. Try again or use the demo login.');
    }
    user = {
      id: `usr-${found.email || found.phone}`,
      fullName: found.fullName,
      email: found.email,
      phone: found.phone,
      nationalityIso2: found.nationalityIso2,
      provider: 'local',
    };
  }

  persistSession(user);
  setState({ user, modalOpen: false });
  return user;
}

export function demoLogin(): ClientUser {
  const user: ClientUser = {
    id: 'usr-demo-client',
    fullName: 'Demo Traveler',
    email: 'demo@bssglobal.app',
    phone: '+8801700000000',
    nationalityIso2: 'BD',
    provider: 'demo',
  };
  persistSession(user);
  setState({ user, modalOpen: false });
  return user;
}

export function signOut(): void {
  persistSession(null);
  setState({ user: null, modalOpen: false });
}

/** Saved profile for wizard auto-fill. */
export function savedProfile(): { fullName: string; nationalityIso2: string } | null {
  const u = state.user;
  return u ? { fullName: u.fullName, nationalityIso2: u.nationalityIso2 } : null;
}
