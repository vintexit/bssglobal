/**
 * AppShell — the strict 3-zone mobile-first layout:
 *   Zone 1: fixed 56px portal/role header        (shrink-0)
 *   Zone 2: scrollable viewport with 96px        (flex-1 min-h-0)
 *           bottom clearance (`pb-[96px]`)
 *   Zone 3: floating 64px bottom nav capsule     (fixed bottom-3)
 *
 * Header and floating nav can never overlap content by construction:
 * zone 2 is the only scrolling surface and it reserves full clearance.
 */

import { apiGateway, type ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { BottomNav } from '@/shell/BottomNav';
import { PortalHeader } from '@/shell/PortalHeader';
import { AdminPortal } from '@/portals/AdminPortal';
import { ClientPortal } from '@/portals/ClientPortal';
import { CockpitPortal } from '@/portals/CockpitPortal';
import type { PortalId } from '@/types/ecosystem';

export function AppShell({ gateway = apiGateway }: { gateway?: ApiGateway }) {
  const state = useEcosystem(gateway);
  const { activePortal, activeRole, activeTabByPortal } = state.session;

  const onSwitchPortal = (portal: PortalId) => gateway.switchPortal(portal);
  const onSwitchRole = (role: typeof activeRole) => gateway.switchRole(role);
  const onSelectTab = (tab: string) => gateway.setActiveTab(activePortal, tab);

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-[#F4F7FB]">
      {/* Zone 1 — top header (56px, never overlaps content) */}
      <PortalHeader
        activePortal={activePortal}
        activeRole={activeRole}
        onSwitchPortal={onSwitchPortal}
        onSwitchRole={onSwitchRole}
      />

      {/* Zone 2 — the single scrollable viewport */}
      <main
        data-testid="scroll-viewport"
        className="flex-1 min-h-0 space-y-3.5 overflow-y-auto overflow-x-hidden px-3 pt-2 pb-[96px]"
      >
        {activePortal === 'client' && (
          <ClientPortal gateway={gateway} activeTab={activeTabByPortal.client} />
        )}
        {activePortal === 'admin' && (
          <AdminPortal gateway={gateway} activeTab={activeTabByPortal.admin} />
        )}
        {activePortal === 'cockpit' && (
          <CockpitPortal gateway={gateway} activeTab={activeTabByPortal.cockpit} />
        )}
      </main>

      {/* Zone 3 — floating bottom capsule with water-drop lens */}
      <BottomNav portal={activePortal} activeTab={activeTabByPortal[activePortal]} onSelect={onSelectTab} />
    </div>
  );
}
