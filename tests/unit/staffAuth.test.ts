// @vitest-environment jsdom
/**
 * Staff RBAC claim-source security tests.
 *
 * CRITICAL: authorization must come from `app_metadata.role` (server /
 * service-role writable) ONLY. A user who writes
 * `user_metadata.role = "super_admin"` themselves must be DENIED access
 * to /admin and /cockpit — user_metadata is client-writable.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getStaffSession,
  roleAllowedOnPortal,
  signInStaff,
  signOutStaff,
  staffGateActive,
  staffRoleFromAuthUser,
} from '@/services/staffAuth';

const SPOOFED = {
  app_metadata: {} as Record<string, unknown>,
  user_metadata: { role: 'super_admin' } as Record<string, unknown>,
};

describe('staffRoleFromAuthUser — app_metadata.role is the only trusted claim', () => {
  it('DENIES a user whose user_metadata.role is self-written super_admin (empty app_metadata)', () => {
    expect(staffRoleFromAuthUser(SPOOFED)).toBeNull();
    expect(staffRoleFromAuthUser({ app_metadata: {}, user_metadata: { role: 'super_admin' } })).toBeNull();
  });

  it('DENIES when app_metadata.role is a client role even with spoofed user_metadata', () => {
    expect(
      staffRoleFromAuthUser({ app_metadata: { role: 'client' }, user_metadata: { role: 'super_admin' } }),
    ).toBeNull();
  });

  it('DENIES unknown or missing app_metadata.role values', () => {
    expect(staffRoleFromAuthUser({ app_metadata: { role: 'hacker' }, user_metadata: { role: 'super_admin' } })).toBeNull();
    expect(staffRoleFromAuthUser({ app_metadata: { role: 42 }, user_metadata: {} })).toBeNull();
    expect(staffRoleFromAuthUser({ user_metadata: { role: 'super_admin' } })).toBeNull();
  });

  it('GRANTS server-assigned app_metadata roles', () => {
    expect(staffRoleFromAuthUser({ app_metadata: { role: 'super_admin' }, user_metadata: {} })).toBe('super_admin');
    expect(staffRoleFromAuthUser({ app_metadata: { role: 'visa_consultant' } })).toBe('visa_consultant');
  });
});

describe('signInStaff against Supabase Auth — spoofed metadata is denied on /admin and /cockpit', () => {
  beforeEach(() => {
    signOutStaff();
    vi.stubEnv('VITE_SUPABASE_URL', 'https://test-project.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'test-anon-key');
    window.history.replaceState({}, '', '/');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    signOutStaff();
  });

  function stubAuthResponse(user: Record<string, unknown>): void {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ user }), { status: 200 })),
    );
  }

  it('DENIES user_metadata.role=super_admin with empty app_metadata — both portals stay gated', async () => {
    stubAuthResponse({ id: 'usr-1', email: 'attacker@example.com', ...SPOOFED });
    const result = await signInStaff('attacker@example.com', 'pw');
    expect(result.ok).toBe(false);
    expect(result.error).toContain('not a BSS Global staff account');
    expect(getStaffSession()).toBeNull();
    // /admin and /cockpit both stay behind the sign-in gate
    expect(staffGateActive('admin', false, getStaffSession())).toBe(true);
    expect(staffGateActive('cockpit', false, getStaffSession())).toBe(true);
  });

  it('DENIES app_metadata.role=client with spoofed user_metadata super_admin', async () => {
    stubAuthResponse({
      id: 'usr-2',
      email: 'client@example.com',
      app_metadata: { role: 'client' },
      user_metadata: { role: 'super_admin' },
    });
    const result = await signInStaff('client@example.com', 'pw');
    expect(result.ok).toBe(false);
    expect(staffGateActive('admin', false, getStaffSession())).toBe(true);
    expect(staffGateActive('cockpit', false, getStaffSession())).toBe(true);
  });

  it('GRANTS a server-provisioned app_metadata.role=super_admin (admin + cockpit open)', async () => {
    stubAuthResponse({
      id: 'usr-3',
      email: 'boss@example.com',
      app_metadata: { role: 'super_admin' },
      user_metadata: { fullName: 'Boss' },
    });
    const result = await signInStaff('boss@example.com', 'pw');
    expect(result.ok).toBe(true);
    const session = getStaffSession();
    expect(session?.role).toBe('super_admin');
    expect(session?.fullName).toBe('Boss');
    expect(staffGateActive('admin', false, session)).toBe(false);
    expect(staffGateActive('cockpit', false, session)).toBe(false);
  });

  it('portal matrix: admin is super_admin-only, cockpit is staff-wide', () => {
    expect(roleAllowedOnPortal('super_admin', 'admin')).toBe(true);
    expect(roleAllowedOnPortal('visa_consultant', 'admin')).toBe(false);
    expect(roleAllowedOnPortal('visa_consultant', 'cockpit')).toBe(true);
  });
});
