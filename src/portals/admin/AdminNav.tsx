/**
 * Admin navigation — the door to every section.
 *
 * Desktop: a sticky glass rail with live search.
 * Phone: a thumb bar (menu + the page you are on), a short quick rail for the
 * four sections an operator opens all day, and one full-height drawer holding
 * the search, every group, the account and sign-out. The old 15-chip rail is
 * gone: it made a phone feel like a spreadsheet.
 */

import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Headphones, LogOut, Menu, Search, X } from 'lucide-react';
import { glassSkin } from '@/shell/glass';
import type { Theme } from '@/types/ecosystem';
import { ADMIN_GROUPS, ADMIN_NAV, ADMIN_SECTIONS, adminSection } from '@/config/adminSections';
import { getStaffAccount, signOutStaff } from '@/services/staffAuth';

const COCKPIT_IDS = new Set(['calls', 'handoffs', 'evisa', 'desk', 'studio']);

export function AdminNav({
  theme,
  current,
  onOpen,
}: {
  theme: Theme;
  current: string | null;
  onOpen: (id: string | null) => void;
}) {
  const skin = glassSkin(theme);
  const [query, setQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const q = query.trim().toLowerCase();
  const items = useMemo(
    () =>
      q
        ? ADMIN_SECTIONS.filter((s) => `${s.label} ${s.blurb} ${s.group}`.toLowerCase().includes(q))
        : ADMIN_SECTIONS,
    [q],
  );
  const active = adminSection(current);
  const staff = getStaffAccount();
  const quick = ADMIN_NAV.filter((row) => row.id !== 'overview');

  const pick = (id: string | null) => {
    onOpen(id);
    setDrawerOpen(false);
  };

  const searchBox = (
    <label className={`flex min-h-11 items-center gap-1.5 rounded-xl px-2.5 ${skin.input}`}>
      <Search size={14} className="shrink-0 opacity-60" />
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Find a section"
        aria-label="Find a section"
        className="w-full bg-transparent text-[13px] font-semibold outline-none placeholder:opacity-50"
      />
    </label>
  );

  const groupedList = (
    <nav className="mt-2 space-y-2.5">
      {ADMIN_GROUPS.map((group) => {
        const rows = items.filter((s) => s.group === group);
        if (!rows.length) return null;
        return (
          <div key={group}>
            <p className={`px-2 pb-1 text-[9.5px] font-bold uppercase tracking-[0.16em] ${skin.muted}`}>{group}</p>
            {rows.map((s) => {
              const isActive = current === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  data-testid={`admin-nav-${s.id}`}
                  onClick={() => pick(s.id)}
                  className={`flex min-h-11 w-full items-center gap-2 rounded-[11px] px-2.5 py-2 text-left transition ${
                    isActive ? 'bg-[#006CE4] text-white' : 'hover:bg-[#0B2545]/6'
                  }`}
                >
                  <s.icon size={14} className={isActive ? 'text-white' : 'text-[#006CE4]'} />
                  <span className={`truncate text-[12px] font-bold ${isActive ? 'text-white' : skin.heading}`}>{s.label}</span>
                  {COCKPIT_IDS.has(s.id) && !isActive && (
                    <span className="ml-auto text-[8.5px] font-black uppercase tracking-wide text-[#7C5CFF]">AI</span>
                  )}
                </button>
              );
            })}
          </div>
        );
      })}
      {q && !items.length && <p className={`px-2 py-3 text-[11.5px] font-semibold ${skin.muted}`}>No section matches “{query}”.</p>}
    </nav>
  );

  return (
    <>
      {/* Desktop rail */}
      <aside className={`hidden lg:block lg:w-[236px] shrink-0 self-start sticky top-3 ${skin.card} p-2.5`} data-testid="admin-sidebar">
        <button type="button" onClick={() => onOpen(null)} className="flex w-full items-center gap-2 rounded-[14px] px-2 py-2 text-left">
          <span className="grid h-8 w-8 place-items-center rounded-[11px] bg-[#0B2545] text-[11px] font-black text-white">BSS</span>
          <span className="min-w-0">
            <span className={`block text-[12.5px] font-extrabold leading-tight ${skin.heading}`}>Admin</span>
            <span className={`block text-[10px] font-semibold ${skin.muted}`}>Control center</span>
          </span>
        </button>
        <div className="mt-1">{searchBox}</div>
        <button
          type="button"
          onClick={() => onOpen('cockpit')}
          className={`mt-2 flex min-h-11 w-full items-center gap-2 rounded-[12px] px-2.5 py-2 text-left ${
            current === 'cockpit' ? 'bg-[#7C5CFF] text-white' : `${skin.chipNavy}`
          }`}
        >
          <Headphones size={14} />
          <span className="text-[12px] font-extrabold">Cockpit</span>
        </button>
        <div className="mt-2 max-h-[calc(100dvh-300px)] overflow-y-auto pr-0.5">{groupedList}</div>
        <button
          type="button"
          data-testid="admin-sidebar-account"
          onClick={() => onOpen('account')}
          className={`mt-2 flex min-h-11 w-full items-center gap-2 rounded-[12px] px-2 py-2 text-left ${skin.chipNavy}`}
        >
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#0B2545] text-[10px] font-black text-white">
            {(staff?.fullName ?? staff?.email ?? 'A').trim().slice(0, 2).toUpperCase()}
          </span>
          <span className="min-w-0">
            <span className={`block truncate text-[11.5px] font-extrabold ${skin.heading}`}>{staff?.fullName ?? 'My account'}</span>
            <span className={`block truncate text-[9.5px] font-semibold ${skin.muted}`}>{staff?.email ?? 'staff sign-in'}</span>
          </span>
        </button>
      </aside>

      {/* Phone: menu + where you are */}
      <div className="lg:hidden flex items-center gap-2" data-testid="admin-mobile-bar">
        <button
          type="button"
          data-testid="admin-menu-btn"
          aria-label="All sections"
          onClick={() => setDrawerOpen(true)}
          className={`grid h-12 w-12 shrink-0 place-items-center rounded-[16px] ${skin.card}`}
        >
          <Menu size={19} className={skin.heading} />
        </button>
        <div className={`flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-[16px] px-3 ${skin.card}`}>
          {active ? <active.icon size={15} className="shrink-0 text-[#006CE4]" /> : <Headphones size={15} className="shrink-0 text-[#7C5CFF]" />}
          <span className={`truncate text-[12.5px] font-extrabold ${skin.heading}`}>{active ? active.label : 'Cockpit'}</span>
        </div>
      </div>

      {/* Phone: the four doors an operator uses all day, plus everything */}
      <div className="lg:hidden -mx-0.5 flex gap-1.5 overflow-x-auto pb-0.5" data-testid="admin-chip-rail">
        <button
          type="button"
          onClick={() => onOpen('cockpit')}
          className={`min-h-11 shrink-0 rounded-full px-3.5 text-[11.5px] font-extrabold ${
            current === 'cockpit' ? 'bg-[#7C5CFF] text-white' : `${skin.chipNavy}`
          }`}
        >
          Cockpit
        </button>
        {quick.map((row) => {
          const isActive = current === row.id;
          return (
            <button
              key={row.id}
              type="button"
              data-testid={`admin-chip-${row.id}`}
              onClick={() => onOpen(row.id)}
              className={`min-h-11 shrink-0 rounded-full px-3.5 text-[11.5px] font-bold ${
                isActive ? 'bg-[#006CE4] text-white' : `${skin.chipNavy}`
              }`}
            >
              {row.label}
            </button>
          );
        })}
        <button
          type="button"
          data-testid="admin-chip-all"
          onClick={() => setDrawerOpen(true)}
          className={`min-h-11 shrink-0 rounded-full px-3.5 text-[11.5px] font-extrabold ${skin.chipNavy}`}
        >
          All
        </button>
      </div>

      {/* Phone drawer: search, every section, account, sign out */}
      {drawerOpen &&
        createPortal(
          <div className="fixed inset-0 z-[60] flex bg-[#0B2545]/50 backdrop-blur-[2px]" role="presentation" onClick={() => setDrawerOpen(false)}>
            <div
              data-testid="admin-drawer"
              role="dialog"
              aria-label="All admin sections"
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-[86%] max-w-[340px] flex-col bg-white p-3 pt-[max(12px,env(safe-area-inset-top))] shadow-[16px_0_48px_rgba(11,37,69,0.35)]"
            >
              <div className="flex items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-[12px] bg-[#0B2545] text-[11px] font-black text-white">BSS</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-extrabold leading-tight text-[#0B2545]">Admin</p>
                  <p className="text-[10px] font-semibold text-[#0B2545]/55">Control center</p>
                </div>
                <button
                  type="button"
                  data-testid="admin-drawer-close"
                  aria-label="Close"
                  onClick={() => setDrawerOpen(false)}
                  className="grid h-11 w-11 place-items-center rounded-full border border-[#0B2545]/12 bg-[#F4F7FB] text-[#0B2545]"
                >
                  <X size={17} strokeWidth={2.6} />
                </button>
              </div>
              <div className="mt-2">{searchBox}</div>
              <button
                type="button"
                onClick={() => pick('cockpit')}
                className={`mt-2 flex min-h-11 w-full items-center gap-2 rounded-[12px] px-2.5 text-left ${
                  current === 'cockpit' ? 'bg-[#7C5CFF] text-white' : 'bg-[#7C5CFF]/10 text-[#4B34B8]'
                }`}
              >
                <Headphones size={15} />
                <span className="text-[12.5px] font-extrabold">Cockpit</span>
              </button>
              <div className="mt-1 min-h-0 flex-1 overflow-y-auto">{groupedList}</div>
              <div className="mt-2 space-y-1.5 border-t border-[#0B2545]/8 pt-2 pb-[max(4px,env(safe-area-inset-bottom))]">
                <button
                  type="button"
                  onClick={() => pick('account')}
                  className="flex min-h-12 w-full items-center gap-2 rounded-[12px] bg-[#F4F7FB] px-2.5 text-left"
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#0B2545] text-[10px] font-black text-white">
                    {(staff?.fullName ?? staff?.email ?? 'A').trim().slice(0, 2).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[11.5px] font-extrabold text-[#0B2545]">{staff?.fullName ?? 'My account'}</span>
                    <span className="block truncate text-[9.5px] font-semibold text-[#0B2545]/55">{staff?.email ?? 'staff sign-in'}</span>
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="admin-drawer-signout"
                  onClick={() => {
                    signOutStaff();
                    setDrawerOpen(false);
                  }}
                  className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full border border-[#0B2545]/12 text-[11.5px] font-bold text-[#0B2545]/70"
                >
                  <LogOut size={14} /> Sign out
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
