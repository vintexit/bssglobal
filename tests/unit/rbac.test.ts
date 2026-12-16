import { describe, expect, it } from 'vitest';
import {
  PermissionError,
  ROLE_PERMISSIONS,
  createEcosystem,
} from '@/services/apiGateway';
import type { Permission, StaffRole } from '@/types/ecosystem';

const ALL_ROLES: readonly StaffRole[] = ['super_admin', 'senior_manager', 'work_permit_b2b', 'visa_consultant'];

describe('4-role RBAC permission matrix', () => {
  it('super_admin holds every permission', () => {
    const gateway = createEcosystem();
    gateway.switchRole('super_admin');
    for (const action of Object.keys(Object.fromEntries(
      (Object.values(ROLE_PERMISSIONS).flat() as Permission[]).map((p) => [p, true]),
    )) as Permission[]) {
      expect(gateway.can(action)).toBe(true);
    }
  });

  it('API gateway tab is Super Admin exclusive', () => {
    const gateway = createEcosystem();
    for (const role of ALL_ROLES) {
      gateway.switchRole(role);
      expect(gateway.can('view_api_gateway')).toBe(role === 'super_admin');
    }
    gateway.switchRole('senior_manager');
    expect(() => gateway.assertCan('view_api_gateway')).toThrow(PermissionError);
    gateway.switchRole('super_admin');
    expect(() => gateway.assertCan('view_api_gateway')).not.toThrow();
  });

  it('financials: super_admin + senior_manager only', () => {
    const gateway = createEcosystem();
    for (const role of ALL_ROLES) {
      gateway.switchRole(role);
      const expected = role === 'super_admin' || role === 'senior_manager';
      expect(gateway.can('view_financials')).toBe(expected);
      if (!expected) {
        expect(() => gateway.getRevenueSnapshot('today')).toThrow(PermissionError);
      }
    }
  });

  it('AI skill editing: super_admin + senior_manager only', () => {
    const gateway = createEcosystem();
    for (const role of ALL_ROLES) {
      gateway.switchRole(role);
      expect(gateway.can('edit_ai_skills')).toBe(role === 'super_admin' || role === 'senior_manager');
    }
  });

  it('whisper/warm-transfer require manager tier', () => {
    const gateway = createEcosystem();
    for (const role of ALL_ROLES) {
      gateway.switchRole(role);
      const expected = role === 'super_admin' || role === 'senior_manager';
      expect(gateway.can('whisper_to_ai')).toBe(expected);
      expect(gateway.can('warm_transfer')).toBe(expected);
      expect(gateway.can('listen_live')).toBe(true); // all staff
      expect(gateway.can('resolve_handoff')).toBe(true); // all staff
    }
  });

  it('switchRole binds the session to a user holding that role', () => {
    const gateway = createEcosystem();
    for (const role of ALL_ROLES) {
      gateway.switchRole(role);
      const active = gateway.getActiveUser();
      expect(active.role).toBe(role);
      expect(gateway.getState().session.activeRole).toBe(role);
    }
  });

  it('PermissionError carries action + role for audit logs', () => {
    const gateway = createEcosystem();
    gateway.switchRole('visa_consultant');
    try {
      gateway.assertCan('manage_staff_access');
      expect.unreachable('should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(PermissionError);
      const permErr = err as PermissionError;
      expect(permErr.action).toBe('manage_staff_access');
      expect(permErr.role).toBe('visa_consultant');
    }
  });
});

describe('department-scoped handoff visibility (mirrors SQL RLS)', () => {
  it('managers see every ticket', () => {
    const gateway = createEcosystem();
    gateway.switchRole('super_admin');
    expect(gateway.getVisibleHandoffTickets()).toHaveLength(gateway.getState().handoffTickets.length);
    gateway.switchRole('senior_manager');
    expect(gateway.getVisibleHandoffTickets()).toHaveLength(gateway.getState().handoffTickets.length);
  });

  it('work_permit_b2b sees only work_permit_b2b tickets (or own assignments)', () => {
    const gateway = createEcosystem();
    gateway.switchRole('work_permit_b2b');
    const visible = gateway.getVisibleHandoffTickets();
    expect(visible.length).toBeGreaterThan(0);
    for (const ticket of visible) {
      const isOwn = ticket.assignedUserId === gateway.getActiveUser().id;
      expect(ticket.department === 'work_permit_b2b' || isOwn).toBe(true);
    }
    // the visa_ops ticket must NOT leak into this queue
    expect(visible.some((t) => t.department === 'visa_ops')).toBe(false);
  });

  it('visa_consultant sees only visa_ops tickets (or own assignments)', () => {
    const gateway = createEcosystem();
    gateway.switchRole('visa_consultant');
    const visible = gateway.getVisibleHandoffTickets();
    for (const ticket of visible) {
      const isOwn = ticket.assignedUserId === gateway.getActiveUser().id;
      expect(ticket.department === 'visa_ops' || isOwn).toBe(true);
    }
  });
});
