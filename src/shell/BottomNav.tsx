/**
 * Zone 3 of the 3-zone app shell — a calm 62px bottom bar.
 *
 * Clean by design: no draggable lens, no magnification, no glints. Every
 * destination is still here and still one tap away; the decoration that used
 * to sit on top of them is gone, so the page above stays the loudest thing on
 * screen. Active tab = accent icon, accent label, one soft pill.
 */

import {
  ArrowRightLeft,
  Bot,
  Briefcase,
  Building2,
  FileCheck,
  FolderOpen,
  Globe,
  Headphones,
  LayoutDashboard,
  Luggage,
  PhoneCall,
  Plane,
  QrCode,
  Server,
  Sparkles,
  Users,
  Wand2,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { PortalId, Theme } from '@/types/ecosystem';
import { glassSkin } from '@/shell/glass';

export interface NavItem {
  id: string;
  label: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: Record<PortalId, NavItem[]> = {
  client: [
    { id: 'visas', label: 'Visas', icon: FileCheck },
    { id: 'travel', label: 'Travel', icon: Plane },
    { id: 'combos', label: 'Combos', icon: Sparkles },
    { id: 'trips', label: 'My Trips', icon: Luggage },
    { id: 'documents', label: 'Docs', icon: FolderOpen },
    { id: 'office', label: 'Office', icon: Building2 },
  ],
  admin: [
    { id: 'dashboard', label: 'Dash', icon: LayoutDashboard },
    { id: 'ai-brain', label: 'AI Brain', icon: Bot },
    { id: 'staff', label: 'Staff', icon: Users },
    { id: 'b2b', label: 'B2B', icon: Briefcase },
    { id: 'files', label: 'Files', icon: FolderOpen },
    { id: 'overrides', label: 'Overrides', icon: Headphones },
  ],
  cockpit: [
    { id: 'calls', label: 'Calls', icon: PhoneCall },
    { id: 'skills', label: 'Studio', icon: Wand2 },
    { id: 'handoffs', label: 'Handoffs', icon: ArrowRightLeft },
    { id: 'evisa', label: 'eVisa', icon: Globe },
    { id: 'desk', label: 'Desk', icon: QrCode },
    { id: 'gateway', label: 'Gateway', icon: Server },
  ],
};

export function BottomNav({
  portal,
  activeTab,
  theme,
  onSelect,
}: {
  portal: PortalId;
  activeTab: string;
  theme: Theme;
  onSelect: (tabId: string) => void;
}) {
  const items = NAV_ITEMS[portal];
  const skin = glassSkin(portal === 'client' ? 'light' : theme);

  return (
    <nav
      data-testid="bottom-nav"
      aria-label="Primary navigation"
      className="fixed bottom-3 left-1/2 z-40 h-[64px] w-[calc(100%-24px)] max-w-[430px] -translate-x-1/2"
    >
      <div className={`flex h-full items-center gap-0.5 rounded-[24px] border px-1.5 backdrop-blur-[8px] ${skin.navCapsule}`}>
        {items.map((item) => {
          const active = item.id === activeTab;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`nav-item-${item.id}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => onSelect(item.id)}
              className="relative flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[18px]"
            >
              {active && (
                <span
                  data-testid="nav-active-pill"
                  className={`absolute inset-x-0.5 inset-y-1 rounded-[16px] ${
                    skin.isDark ? 'bg-white/10' : 'bg-[#006CE4]/8'
                  }`}
                />
              )}
              <Icon
                size={19}
                strokeWidth={active ? 2.4 : 1.9}
                className={`relative shrink-0 ${active ? 'text-[#006CE4]' : skin.navItemIdle}`}
              />
              <span
                className={`relative max-w-full truncate text-[10px] leading-none ${
                  active ? 'font-bold text-[#006CE4]' : `font-medium ${skin.navItemIdle}`
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
