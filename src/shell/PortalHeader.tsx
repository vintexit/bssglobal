/**
 * Zone 1 of the 3-zone app shell — fixed 56px top bar.
 * Contains the segmented portal switcher (all 3 portals, shared
 * live state) and the role switcher popover that drives RBAC.
 */

import { useState } from 'react';
import {
  Check,
  ChevronDown,
  Globe2,
  Headphones,
  Plane,
  ShieldCheck,
  UserCog,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { PortalId, StaffRole } from '@/types/ecosystem';

const PORTALS: ReadonlyArray<{ id: PortalId; label: string; icon: LucideIcon }> = [
  { id: 'client', label: 'Client', icon: Plane },
  { id: 'admin', label: 'Admin', icon: ShieldCheck },
  { id: 'cockpit', label: 'Cockpit', icon: Headphones },
];

const ROLE_LABELS: Record<StaffRole, string> = {
  super_admin: 'Super Admin',
  senior_manager: 'Sr. Manager',
  work_permit_b2b: 'B2B Officer',
  visa_consultant: 'Visa Consultant',
};

const ROLE_ORDER: readonly StaffRole[] = ['super_admin', 'senior_manager', 'work_permit_b2b', 'visa_consultant'];

export function PortalHeader({
  activePortal,
  activeRole,
  onSwitchPortal,
  onSwitchRole,
}: {
  activePortal: PortalId;
  activeRole: StaffRole;
  onSwitchPortal: (portal: PortalId) => void;
  onSwitchRole: (role: StaffRole) => void;
}) {
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);

  return (
    <header
      data-testid="app-header"
      className="relative z-40 flex h-[56px] shrink-0 items-center justify-between gap-2 border-b border-[#0B2545]/10 bg-white/90 px-3 backdrop-blur-[8px]"
    >
      {/* Brand mark */}
      <div className="flex shrink-0 items-center gap-1.5">
        <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#006CE4] text-white shadow-sm">
          <Globe2 size={18} strokeWidth={2.2} />
        </span>
        <span className="hidden text-[13px] font-extrabold tracking-tight text-[#0B2545] sm:block">
          BSS Global
        </span>
      </div>

      {/* Segmented portal switcher */}
      <nav
        aria-label="Portal switcher"
        className="flex min-w-0 flex-1 items-center gap-1 rounded-full border border-white/80 bg-[#F4F7FB] p-1 shadow-inner"
      >
        {PORTALS.map(({ id, label, icon: Icon }) => {
          const active = id === activePortal;
          return (
            <button
              key={id}
              type="button"
              data-testid={`portal-segment-${id}`}
              aria-pressed={active}
              onClick={() => onSwitchPortal(id)}
              className={`flex h-8 min-w-0 flex-1 items-center justify-center gap-1 rounded-full px-1.5 text-[11px] font-bold transition-colors ${
                active
                  ? 'bg-[#0B2545] text-white shadow-[0_4px_12px_rgba(11,37,69,0.35)]'
                  : 'text-[#0B2545]/70 hover:bg-white'
              }`}
            >
              <Icon size={13} strokeWidth={2.4} />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Role switcher (RBAC) */}
      <div className="relative shrink-0">
        <button
          type="button"
          data-testid="role-switcher"
          aria-haspopup="menu"
          aria-expanded={roleMenuOpen}
          onClick={() => setRoleMenuOpen((open) => !open)}
          className="flex h-9 items-center gap-1 rounded-full border border-[#0B2545]/15 bg-white px-2.5 text-[11px] font-bold text-[#0B2545] shadow-sm"
        >
          <UserCog size={15} strokeWidth={2.2} className="text-[#006CE4]" />
          <span className="max-w-[64px] truncate">{ROLE_LABELS[activeRole]}</span>
          <ChevronDown size={13} strokeWidth={2.5} className="text-[#0B2545]/50" />
        </button>

        {roleMenuOpen && (
          <>
            {/* click-outside catcher */}
            <button
              type="button"
              aria-hidden="true"
              tabIndex={-1}
              className="fixed inset-0 z-40 cursor-default"
              onClick={() => setRoleMenuOpen(false)}
            />
            <div
              role="menu"
              className="absolute right-0 top-full z-50 mt-1.5 w-48 overflow-hidden rounded-2xl border border-[#0B2545]/10 bg-white py-1 shadow-[0_16px_40px_rgba(11,37,69,0.22)]"
            >
              {ROLE_ORDER.map((role) => (
                <button
                  key={role}
                  type="button"
                  role="menuitem"
                  data-testid={`role-option-${role}`}
                  onClick={() => {
                    onSwitchRole(role);
                    setRoleMenuOpen(false);
                  }}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[13px] font-semibold text-[#0B2545] hover:bg-[#F4F7FB]"
                >
                  {ROLE_LABELS[role]}
                  {role === activeRole && <Check size={14} strokeWidth={3} className="text-[#059669]" />}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </header>
  );
}
