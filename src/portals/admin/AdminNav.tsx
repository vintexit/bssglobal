/**
 * Admin sidebar — the door to every section.
 *
 * Desktop: a sticky glass rail with a search box that filters sections live, so
 * the answer to "where is X" is two keystrokes. Mobile: a horizontal chip rail,
 * because a 15-item rail would eat the whole screen.
 */

import { useMemo, useState } from 'react';
import { Headphones, Search } from 'lucide-react';
import { glassSkin } from '@/shell/glass';
import type { Theme } from '@/types/ecosystem';
import { ADMIN_GROUPS, ADMIN_SECTIONS } from '@/config/adminSections';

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
  const q = query.trim().toLowerCase();
  const items = useMemo(
    () =>
      q
        ? ADMIN_SECTIONS.filter((s) => `${s.label} ${s.blurb} ${s.group}`.toLowerCase().includes(q))
        : ADMIN_SECTIONS,
    [q],
  );

  return (
    <>
      {/* Desktop rail */}
      <aside className={`hidden lg:block lg:w-[236px] shrink-0 self-start sticky top-3 ${skin.card} p-2.5`} data-testid="admin-sidebar">
        <button
          type="button"
          onClick={() => onOpen(null)}
          className="flex w-full items-center gap-2 rounded-[14px] px-2 py-2 text-left"
        >
          <span className="grid h-8 w-8 place-items-center rounded-[11px] bg-[#0B2545] text-[11px] font-black text-white">BSS</span>
          <span className="min-w-0">
            <span className={`block text-[12.5px] font-extrabold leading-tight ${skin.heading}`}>Admin</span>
            <span className={`block text-[10px] font-semibold ${skin.muted}`}>Control center</span>
          </span>
        </button>

        <label className={`mt-1 flex items-center gap-1.5 rounded-xl px-2 py-1.5 ${skin.input}`}>
          <Search size={13} className="shrink-0 opacity-60" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a section"
            aria-label="Find a section"
            className="w-full bg-transparent text-[11.5px] font-semibold outline-none placeholder:opacity-50"
          />
        </label>

        <button
          type="button"
          onClick={() => onOpen('cockpit')}
          className={`mt-2 flex w-full items-center gap-2 rounded-[12px] px-2 py-1.5 text-left ${
            current === 'cockpit' ? 'bg-[#7C5CFF] text-white' : `${skin.chipNavy}`
          }`}
        >
          <Headphones size={14} />
          <span className="text-[11.5px] font-extrabold">Cockpit</span>
        </button>

        <nav className="mt-2 max-h-[calc(100dvh-260px)] space-y-2 overflow-y-auto pr-0.5">
          {ADMIN_GROUPS.map((group) => {
            const rows = items.filter((s) => s.group === group);
            if (!rows.length) return null;
            return (
              <div key={group}>
                <p className={`px-2 pb-1 text-[9.5px] font-bold uppercase tracking-[0.16em] ${skin.muted}`}>{group}</p>
                {rows.map((s) => {
                  const active = current === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      data-testid={`admin-nav-${s.id}`}
                      onClick={() => onOpen(s.id)}
                      className={`flex w-full items-center gap-2 rounded-[10px] px-2 py-1.5 text-left transition ${
                        active ? 'bg-[#006CE4] text-white' : 'hover:bg-[#0B2545]/6'
                      }`}
                    >
                      <s.icon size={13} className={active ? 'text-white' : 'text-[#006CE4]'} />
                      <span className={`truncate text-[11.5px] font-bold ${active ? 'text-white' : skin.heading}`}>{s.label}</span>
                      {COCKPIT_IDS.has(s.id) && !active && <span className="ml-auto text-[8.5px] font-black uppercase tracking-wide text-[#7C5CFF]">AI</span>}
                    </button>
                  );
                })}
              </div>
            );
          })}
          {q && !items.length && <p className={`px-2 py-3 text-[11px] font-semibold ${skin.muted}`}>No section matches “{query}”.</p>}
        </nav>
      </aside>

      {/* Mobile chip rail */}
      <div className="lg:hidden -mx-0.5 flex gap-1.5 overflow-x-auto pb-0.5" data-testid="admin-chip-rail">
        <button
          type="button"
          onClick={() => onOpen('cockpit')}
          className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-extrabold ${
            current === 'cockpit' ? 'bg-[#7C5CFF] text-white' : `${skin.chipNavy}`
          }`}
        >
          Cockpit
        </button>
        {ADMIN_SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            data-testid={`admin-chip-${s.id}`}
            onClick={() => onOpen(s.id)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold ${
              current === s.id ? 'bg-[#006CE4] text-white' : `${skin.chipNavy}`
            }`}
          >
            {s.short}
          </button>
        ))}
      </div>
    </>
  );
}
