/**
 * Zone 1 of the 3-zone app shell — 56px app bar.
 *
 * Client site (the public storefront) is intentionally CLEAN: brand only.
 * No portal switcher, no role switcher, no theme controls — those are
 * internal tooling and must never appear on the client-facing site.
 *
 * Staff portals (Admin / Cockpit) navigate via separate portal LINKS —
 * each portal also has its own URL (/admin, /cockpit) — plus the RBAC
 * role switcher and the light/dark glass toggle.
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
import { PORTAL_PATHS } from '@/shell/routing';

const ROLE_LABELS: Record<StaffRole, string> = {
  super_admin: 'Super Admin',
  senior_manager: 'Sr. Manager',
  work_permit_b2b: 'B2B Officer',
  visa_consultant: 'Visa Consultant',
};

const ROLE_ORDER: readonly StaffRole[] = ['super_admin', 'senior_manager', 'work_permit_b2b', 'visa_consultant'];

const STAFF_PORTAL_LINKS: ReadonlyArray<{ id: PortalId; label: string; icon: LucideIcon }> = [
  { id: 'client', label: 'Client', icon: Plane },
  { id: 'admin', label: 'Admin', icon: ShieldCheck },
  { id: 'cockpit', label: 'Cockpit', icon: Headphones },
];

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

      {glassChrome ? (
        <>
          {/* Staff portal links — separate URLs, shared central database */}
          <nav aria-label="Portal links" className="flex min-w-0 flex-1 items-center justify-center gap-1">
            {STAFF_PORTAL_LINKS.map(({ id, label, icon: Icon }) => {
              const active = id === activePortal;
              return (
                <a
                  key={id}
                  href={PORTAL_PATHS[id]}
                  data-testid={`portal-link-${id}`}
                  aria-current={active ? 'page' : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    onSwitchPortal(id);
                  }}
                  className={`flex h-8 min-w-0 items-center gap-0.5 rounded-full border px-2.5 text-[10px] font-bold transition-colors ${
                    active
                      ? 'border-transparent bg-[#0B2545] text-white shadow-[0_4px_12px_rgba(11,37,69,0.35)]'
                      : dark
                        ? 'border-white/15 text-white/70 hover:bg-white/10'
                        : 'border-[#0B2545]/12 text-[#0B2545]/70 hover:bg-[#F4F7FB]'
                  }`}
                >
                  <Icon size={13} strokeWidth={2.4} className="shrink-0 min-[380px]:hidden" />
                  <span className="truncate hidden min-[380px]:block">{label}</span>
                  <span className="sr-only">{label}</span>
                </a>
              );
            })}
          </nav>

          {/* Light / Dark glass toggle */}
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

          {/* Role switcher (RBAC) */}
          <div className="relative shrink-0" ref={menuRootRef}>
            <button
              type="button"
              data-testid="role-switcher"
              aria-haspopup="menu"
              aria-expanded={roleMenuOpen}
              onClick={() => setRoleMenuOpen((open) => !open)}
              className={`flex h-9 items-center gap-1 rounded-full border px-2 text-[10px] font-bold shadow-sm ${
                dark ? 'border-white/20 bg-white/10 text-white' : 'border-[#0B2545]/15 bg-white text-[#0B2545]'
              }`}
            >
              <UserCog size={15} strokeWidth={2.2} className="shrink-0 text-[#006CE4]" />
              <span className="hidden max-w-[84px] truncate min-[380px]:block">{ROLE_LABELS[activeRole]}</span>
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
        </>
      ) : (
        /* Client site: clean, public-facing header — brand only. */
        <div className="flex shrink-0 items-center gap-2">
          <span className="hidden text-[11px] font-semibold text-[#0B2545]/55 min-[380px]:block">
            Visas · Travel · Concierge
          </span>
          <span className="flex items-center gap-1 rounded-full border border-[#0B2545]/10 bg-white px-2.5 py-1 text-[10px] font-bold text-[#0B2545]/70">
            <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
            24/7 Support
          </span>
        </div>
      )}
    </header>
  );
}
