/**
 * AppShell — the strict 3-zone mobile-first layout:
 *   Zone 1: fixed 56px portal/role header        (shrink-0)
 *   Zone 2: scrollable viewport with 96px        (flex-1 min-h-0)
 *           bottom clearance (`pb-[96px]`)
 *   Zone 3: floating 64px bottom nav capsule     (fixed bottom-3)
 *
 * Header and floating nav can never overlap content by construction:
 * zone 2 is the only scrolling surface and it reserves full clearance.
 *
 * Theming: the Client portal stays in the clean daylight brand theme;
 * Admin + Cockpit render the reflective liquid-glass canvas in the
 * session Light/Dark mode (toggled from the header).
 */

import { useEffect } from 'react';
import { apiGateway, type ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { BottomNav } from '@/shell/BottomNav';
import { GlassBackdrop } from '@/shell/GlassBackdrop';
import { PortalHeader } from '@/shell/PortalHeader';
import { onPortalPopState, portalFromPath, pushPortalPath } from '@/shell/routing';
import { AdminPortal } from '@/portals/admin/AdminPortal';
import { ClientPortal } from '@/portals/client/ClientPortal';
import { CockpitPortal } from '@/portals/cockpit/CockpitPortal';
import type { PortalId, StaffRole, Theme } from '@/types/ecosystem';

export function AppShell({ gateway = apiGateway }: { gateway?: ApiGateway }) {
  const state = useEcosystem(gateway);
  const { activePortal, activeRole, activeTabByPortal, theme } = state.session;

  // URL-driven portals: / = Client, /admin = Admin, /cockpit = Cockpit.
  // Every portal has its own address, but navigation is client-side
  // (pushState / popstate) so the app never reloads — the apiGateway
  // singleton stays mounted and the central database + live cross-portal
  // sync keep working across portal moves.
  useEffect(() => {
    const fromUrl = portalFromPath();
    if (fromUrl !== state.session.activePortal) gateway.switchPortal(fromUrl);
    return onPortalPopState((portal) => gateway.switchPortal(portal));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSwitchPortal = (portal: PortalId) => {
    pushPortalPath(portal);
    gateway.switchPortal(portal);
  };
  const onSwitchRole = (role: StaffRole) => gateway.switchRole(role);
  const onSelectTab = (tab: string) => gateway.setActiveTab(activePortal, tab);
  const onToggleTheme = () => gateway.setTheme(theme === 'dark' ? 'light' : 'dark');

  // Client = daylight always; Admin/Cockpit follow the session theme.
  const shellTheme: Theme = activePortal === 'client' ? 'light' : theme;
  const shellBg =
    activePortal === 'client' ? 'bg-[#F4F7FB]' : shellTheme === 'dark' ? 'bg-[#05070C]' : 'bg-[#EEF3FA]';

  return (
    <div data-theme={shellTheme} className={`relative flex h-dvh w-full flex-col overflow-hidden ${shellBg}`}>
      {activePortal !== 'client' && <GlassBackdrop theme={shellTheme} />}

      {/* Zone 1 — top header (56px, never overlaps content) */}
      <PortalHeader
        activePortal={activePortal}
        activeRole={activeRole}
        theme={shellTheme}
        onSwitchPortal={onSwitchPortal}
        onSwitchRole={onSwitchRole}
        onToggleTheme={onToggleTheme}
      />

      {/* Zone 2 — the single scrollable viewport */}
      <main
        data-testid="scroll-viewport"
        className="relative z-10 flex-1 min-h-0 space-y-3.5 overflow-y-auto overflow-x-hidden px-3 pt-2 pb-[96px]"
      >
        {activePortal === 'client' && (
          <ClientPortal gateway={gateway} activeTab={activeTabByPortal.client} />
        )}
        {activePortal === 'admin' && (
          <AdminPortal gateway={gateway} activeTab={activeTabByPortal.admin} theme={theme} />
        )}
        {activePortal === 'cockpit' && (
          <CockpitPortal gateway={gateway} activeTab={activeTabByPortal.cockpit} theme={theme} />
        )}
      </main>

      {/* Zone 3 — floating bottom capsule with water-drop lens */}
      <BottomNav
        portal={activePortal}
        activeTab={activeTabByPortal[activePortal]}
        theme={shellTheme}
        onSelect={onSelectTab}
      />
    </div>
  );
}
