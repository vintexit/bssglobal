/**
 * Zone 1 of the 3-zone app shell — fixed 56px top bar.
 * Portal switcher (3 portals, shared live state), Light/Dark glass
 * toggle (Admin + Cockpit), and the RBAC role switcher popover.
 *
 * NOTE: header uses backdrop-filter, which becomes the containing
 * block for `fixed` children — the click-outside catcher therefore
 * uses a document listener instead of a fixed scrim.
 */

import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Globe2,
  Headphones,
  Moon,
  Plane,
  ShieldCheck,
  Sun,
  UserCog,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { PortalId, StaffRole, Theme } from '@/types/ecosystem';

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
  theme,
  onSwitchPortal,
  onSwitchRole,
  onToggleTheme,
}: {
  activePortal: PortalId;
  activeRole: StaffRole;
  theme: Theme;
  onSwitchPortal: (portal: PortalId) => void;
  onSwitchRole: (role: StaffRole) => void;
  onToggleTheme: () => void;
}) {
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const menuRootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!roleMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRootRef.current && !menuRootRef.current.contains(e.target as Node)) {
        setRoleMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [roleMenuOpen]);

  const glassChrome = activePortal !== 'client';
  const dark = glassChrome && theme === 'dark';

  return (
    <header
      data-testid="app-header"
      className={`relative z-40 flex h-[56px] shrink-0 items-center justify-between gap-2 border-b px-3 backdrop-blur-[8px] ${
        dark
          ? 'border-white/12 bg-[rgba(15,23,42,0.82)] text-white'
          : 'border-[#0B2545]/10 bg-white/90 text-[#0B2545]'
      }`}
    >
      {/* Brand mark */}
      <div className="flex shrink-0 items-center gap-1.5">
        <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#006CE4] text-white shadow-sm">
          <Globe2 size={18} strokeWidth={2.2} />
        </span>
        <span className={`hidden text-[13px] font-extrabold tracking-tight sm:block ${dark ? 'text-white' : 'text-[#0B2545]'}`}>
          BSS Global
        </span>
      </div>

      {/* Segmented portal switcher */}
      <nav
        aria-label="Portal switcher"
        className={`flex min-w-0 flex-1 items-center gap-1 rounded-full border p-1 shadow-inner ${
          dark ? 'border-white/15 bg-white/10' : 'border-white/80 bg-[#F4F7FB]'
        }`}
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
                  : dark
                    ? 'text-white/70 hover:bg-white/10'
                    : 'text-[#0B2545]/70 hover:bg-white'
              }`}
            >
              <Icon size={13} strokeWidth={2.4} />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Light / Dark glass toggle (Admin + Cockpit only) */}
      {glassChrome && (
        <button
          type="button"
          data-testid="theme-toggle"
          aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          onClick={onToggleTheme}
          className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border shadow-sm ${
            dark ? 'border-white/20 bg-white/10 text-[#FFD9A8]' : 'border-[#0B2545]/15 bg-white text-[#0B2545]'
          }`}
        >
          {dark ? <Sun size={16} strokeWidth={2.4} /> : <Moon size={16} strokeWidth={2.4} />}
        </button>
      )}

      {/* Role switcher (RBAC) */}
      <div className="relative shrink-0" ref={menuRootRef}>
        <button
          type="button"
          data-testid="role-switcher"
          aria-haspopup="menu"
          aria-expanded={roleMenuOpen}
          onClick={() => setRoleMenuOpen((open) => !open)}
          className={`flex h-9 items-center gap-1 rounded-full border px-2.5 text-[11px] font-bold shadow-sm ${
            dark ? 'border-white/20 bg-white/10 text-white' : 'border-[#0B2545]/15 bg-white text-[#0B2545]'
          }`}
        >
          <UserCog size={15} strokeWidth={2.2} className="text-[#006CE4]" />
          <span className="max-w-[64px] truncate">{ROLE_LABELS[activeRole]}</span>
          <ChevronDown size={13} strokeWidth={2.5} className={dark ? 'text-white/50' : 'text-[#0B2545]/50'} />
        </button>

        {roleMenuOpen && (
          <div
            role="menu"
            className={`absolute right-0 top-full z-50 mt-1.5 w-48 overflow-hidden rounded-2xl border py-1 shadow-[0_16px_40px_rgba(11,37,69,0.22)] ${
              dark ? 'border-white/15 bg-[#101828]' : 'border-[#0B2545]/10 bg-white'
            }`}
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
                className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[13px] font-semibold hover:bg-white/10 ${
                  dark ? 'text-white' : 'text-[#0B2545] hover:bg-[#F4F7FB]'
                }`}
              >
                {ROLE_LABELS[role]}
                {role === activeRole && <Check size={14} strokeWidth={3} className="text-[#059669]" />}
              </button>
            ))}
          </div>
        )}
      </div>
    </header>
  );
}
