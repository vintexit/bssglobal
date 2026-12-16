/**
 * Portal 3 — AI Call & Staff RBAC Cockpit.
 * Five role-gated tabs on the high-contrast fixed capsule:
 * Calls · Skill Studio · Handoffs · Office Desk · API & SIP.
 */

import type { ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { glassSkin } from '@/shell/glass';
import type { Theme } from '@/types/ecosystem';
import { CallsTab } from '@/portals/cockpit/CallsTab';
import { GatewayTab } from '@/portals/cockpit/GatewayTab';
import { HandoffsTab } from '@/portals/cockpit/HandoffsTab';
import { OfficeDesk } from '@/portals/cockpit/OfficeDesk';
import { SkillStudio } from '@/portals/cockpit/SkillStudio';

export function CockpitPortal({
  gateway,
  activeTab,
  theme,
}: {
  gateway: ApiGateway;
  activeTab: string;
  theme: Theme;
}) {
  useEcosystem(gateway);
  const skin = glassSkin(theme);

  return (
    <div className={`space-y-3.5 ${skin.page}`}>
      {activeTab === 'calls' && <CallsTab gateway={gateway} theme={theme} />}
      {activeTab === 'skills' && <SkillStudio gateway={gateway} theme={theme} />}
      {activeTab === 'handoffs' && <HandoffsTab gateway={gateway} theme={theme} />}
      {activeTab === 'desk' && <OfficeDesk gateway={gateway} theme={theme} />}
      {activeTab === 'gateway' && <GatewayTab gateway={gateway} theme={theme} />}
    </div>
  );
}
