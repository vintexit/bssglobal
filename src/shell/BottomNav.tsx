/**
 * Zone 3 of the 3-zone app shell — floating 64px bottom capsule
 * with the pointer/touch-draggable magnifying water-drop lens.
 *
 * High-contrast glass capsule in both modes per spec:
 *   Light: rgba(255,255,255,0.90) · Dark: rgba(15,23,42,0.85), blur(8px).
 *
 * Lens interaction model:
 *  - the drop rests over the ACTIVE tab and magnifies nearby tabs
 *    under it (live "water-drop" refraction);
 *  - drag the drop anywhere on the capsule → tabs magnify and lift;
 *  - a tap on the drop activates the tab underneath it;
 *  - tabs remain directly clickable/keyboard-focusable and always
 *    render ABOVE the drop, so labels are never obscured.
 */

import { useLayoutEffect, useRef, useState } from 'react';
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

const LENS_INFLUENCE_RADIUS = 80;
const LENS_SIZE = 62;

interface LensPos {
  x: number;
  y: number;
}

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
  const barRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef(new Map<string, HTMLElement>());
  const dragRef = useRef<{ startX: number; startY: number; originX: number; originY: number; moved: boolean } | null>(null);
  const [lens, setLens] = useState<LensPos | null>(null);
  const [dragging, setDragging] = useState(false);

  const itemCenter = (itemId: string): LensPos | null => {
    const bar = barRef.current;
    const el = itemRefs.current.get(itemId);
    if (!bar || !el) return null;
    const itemRect = el.getBoundingClientRect();
    const barRect = bar.getBoundingClientRect();
    return {
      x: itemRect.left - barRect.left + itemRect.width / 2,
      y: barRect.height / 2,
    };
  };

  // Rest the lens over the ACTIVE tab whenever the portal/tab changes.
  // Double-rAF re-measure after layout settles + resize listener keep the
  // pill perfectly centered — it can never drift or stick to the old tab.
  useLayoutEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const centerOnActive = () => {
      const target = itemCenter(activeTab);
      if (target) setLens(clampToBar(target.x, target.y));
      else {
        const rect = bar.getBoundingClientRect();
        setLens({ x: rect.width / 2, y: rect.height / 2 });
      }
    };
    centerOnActive();
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(centerOnActive);
    });
    window.addEventListener('resize', centerOnActive);
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      window.removeEventListener('resize', centerOnActive);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portal, activeTab, items.length]);

  const magnify = (itemId: string): { scale: number; lift: number } => {
    const bar = barRef.current;
    const el = itemRefs.current.get(itemId);
    if (!lens || !bar || !el) return { scale: 1, lift: 0 };
    const itemRect = el.getBoundingClientRect();
    const barRect = bar.getBoundingClientRect();
    const cx = itemRect.left - barRect.left + itemRect.width / 2;
    const cy = itemRect.top - barRect.top + itemRect.height / 2;
    const dist = Math.hypot(cx - lens.x, cy - lens.y);
    const k = Math.max(0, 1 - dist / LENS_INFLUENCE_RADIUS);
    return { scale: 1 + 0.3 * k, lift: -4 * k };
  };

  const nearestItemToLens = (): NavItem | null => {
    const bar = barRef.current;
    if (!lens || !bar) return null;
    let best: NavItem | null = null;
    let bestDist = Infinity;
    for (const item of items) {
      const el = itemRefs.current.get(item.id);
      if (!el) continue;
      const itemRect = el.getBoundingClientRect();
      const barRect = bar.getBoundingClientRect();
      const cx = itemRect.left - barRect.left + itemRect.width / 2;
      const cy = itemRect.top - barRect.top + itemRect.height / 2;
      const dist = Math.hypot(cx - lens.x, cy - lens.y);
      if (dist < bestDist) {
        bestDist = dist;
        best = item;
      }
    }
    return best;
  };

  const clampToBar = (x: number, y: number): LensPos => {
    const bar = barRef.current;
    if (!bar) return { x, y };
    const rect = bar.getBoundingClientRect();
    return {
      x: Math.min(Math.max(x, LENS_SIZE / 2), rect.width - LENS_SIZE / 2),
      y: Math.min(Math.max(y, LENS_SIZE / 2), rect.height - LENS_SIZE / 2),
    };
  };

  return (
    <nav
      data-testid="bottom-nav"
      aria-label="Primary navigation"
      className="fixed bottom-3 left-1/2 z-40 h-[64px] w-[calc(100%-24px)] max-w-[430px] -translate-x-1/2"
    >
      <div
        ref={barRef}
        className={`relative flex h-full items-center rounded-[32px] border px-2 backdrop-blur-[8px] ${skin.navCapsule}`}
      >
        {/* ── Water-drop lens — crisp glass bead BEHIND the tabs ── */}
        {lens && (
          <div
            data-testid="water-drop-lens"
            role="presentation"
            className={`pointer-events-auto absolute z-0 rounded-full border-2 ${
              skin.isDark
                ? 'border-white/35 bg-[radial-gradient(circle_at_32%_26%,rgba(255,255,255,0.32),rgba(255,255,255,0.08)_58%,rgba(255,255,255,0.14))] shadow-[inset_0_2px_6px_rgba(255,255,255,0.35),inset_0_-5px_10px_rgba(255,255,255,0.10),0_10px_22px_rgba(0,0,0,0.45)]'
                : 'border-white bg-[radial-gradient(circle_at_32%_26%,rgba(255,255,255,0.95),rgba(219,234,254,0.45)_58%,rgba(191,219,254,0.55))] shadow-[inset_0_2px_6px_rgba(255,255,255,0.95),inset_0_-5px_10px_rgba(148,197,253,0.35),0_10px_22px_rgba(11,37,69,0.22)]'
            } ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
            style={{
              width: LENS_SIZE,
              height: LENS_SIZE,
              left: lens.x - LENS_SIZE / 2,
              top: lens.y - LENS_SIZE / 2,
              transition: dragging ? 'none' : 'left 160ms ease-out, top 160ms ease-out',
              touchAction: 'none',
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              dragRef.current = {
                startX: e.clientX,
                startY: e.clientY,
                originX: lens.x,
                originY: lens.y,
                moved: false,
              };
              setDragging(true);
            }}
            onPointerMove={(e) => {
              const drag = dragRef.current;
              if (!drag) return;
              const dx = e.clientX - drag.startX;
              const dy = e.clientY - drag.startY;
              if (Math.hypot(dx, dy) > 6) drag.moved = true;
              setLens(clampToBar(drag.originX + dx, drag.originY + dy));
            }}
            onPointerUp={() => {
              const drag = dragRef.current;
              dragRef.current = null;
              setDragging(false);
              if (drag && !drag.moved) {
                const nearest = nearestItemToLens();
                if (nearest) onSelect(nearest.id);
              }
            }}
          >
            {/* crisp specular glints */}
            <span className="pointer-events-none absolute left-1/2 top-[18%] h-[26%] w-[38%] -translate-x-1/2 rounded-full bg-white/80 blur-[1.5px]" />
            <span className="pointer-events-none absolute bottom-[16%] right-[22%] h-[14%] w-[18%] rounded-full bg-white/50 blur-[1px]" />
          </div>
        )}

        {items.map((item) => {
          const active = item.id === activeTab;
          const { scale, lift } = magnify(item.id);
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              ref={(el) => {
                if (el) itemRefs.current.set(item.id, el);
                else itemRefs.current.delete(item.id);
              }}
              data-testid={`nav-item-${item.id}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => onSelect(item.id)}
              className="relative z-10 flex h-full min-w-0 flex-1 cursor-pointer flex-col items-center justify-center rounded-2xl"
            >
              {active && (
                <span
                  key={`pill-${activeTab}`}
                  data-testid="nav-active-pill"
                  className={`absolute inset-y-1.5 left-1/2 w-[86%] -translate-x-1/2 rounded-2xl ${
                    skin.isDark ? 'bg-white/10' : 'bg-white/70'
                  }`}
                />
              )}
              <span
                className="relative flex flex-col items-center gap-0.5"
                style={{
                  transform: `translateY(${lift.toFixed(2)}px) scale(${scale.toFixed(3)})`,
                  transition: dragging ? 'none' : 'transform 120ms ease-out',
                }}
              >
                <Icon
                  size={20}
                  strokeWidth={active ? 2.5 : 2}
                  className={active ? skin.navItemActive : skin.navItemIdle}
                />
                <span
                  className={`max-w-full truncate text-[10px] font-semibold leading-none ${
                    active ? skin.navItemActive : skin.navItemIdle
                  }`}
                >
                  {item.label}
                </span>
              </span>
              {active && <span className="absolute bottom-0.5 h-1 w-1 rounded-full bg-current opacity-80" />}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
