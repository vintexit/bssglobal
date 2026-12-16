/**
 * Portal 3 — AI Call & Staff RBAC Cockpit.
 * Six role-gated tabs on the high-contrast fixed capsule:
 * Calls · Skill Studio · Handoffs · eVisa Bot · Office Desk · API & SIP.
 */

import { useState } from 'react';
import type { ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { glassSkin } from '@/shell/glass';
import type { Theme } from '@/types/ecosystem';
import { CallsTab } from '@/portals/cockpit/CallsTab';
import EVisaBotTab from '@/portals/cockpit/EVisaBotTab';
import { GatewayTab } from '@/portals/cockpit/GatewayTab';
import { HandoffsTab } from '@/portals/cockpit/HandoffsTab';
import { OfficeDesk } from '@/portals/cockpit/OfficeDesk';
import { SkillStudio } from '@/portals/cockpit/SkillStudio';
import { AuditTrailPanel, B2BPanel, FilesBoard, InstallmentsPanel, RenewalRadarPanel, VaultDocsPanel } from '@/portals/shared/AgencyOpsPanels';
import InboxDrawer from '@/portals/shared/InboxDrawer';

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
  const [inboxOpen, setInboxOpen] = useState(false);

  return (
    <div className={`space-y-3.5 ${skin.page}`}>
      {activeTab === 'calls' && <CallsTab gateway={gateway} theme={theme} />}
      {activeTab === 'skills' && <SkillStudio gateway={gateway} theme={theme} />}
      {activeTab === 'handoffs' && <HandoffsTab gateway={gateway} theme={theme} />}
      {activeTab === 'evisa' && <EVisaBotTab gateway={gateway} />}
      {activeTab === 'desk' && (
        <>
          <OfficeDesk gateway={gateway} theme={theme} />
          {/* Module C operational board — file lifecycle, B2B ledger, accounting, radar */}
          <section data-testid="cockpit-ops-board">
            <h2 className="text-[15px] font-bold text-white">Agency Operations Board</h2>
            <p className="mt-0.5 text-[11px] text-white/55">
              File lifecycle with SLA alerts · B2B ledger · 30/40/30 installments · renewal radar · audit trail.
            </p>
            <div className="mt-3 space-y-4">
              <div>
                <h3 className="text-[12.5px] font-bold text-white">Office Files</h3>
                <div className="mt-1.5">
                  <FilesBoard gateway={gateway} />
                </div>
              </div>
              <div>
                <h3 className="text-[12.5px] font-bold text-white">Document Vault (live from client uploads)</h3>
                <div className="mt-1.5">
                  <VaultDocsPanel gateway={gateway} />
                </div>
              </div>
              <div>
                <h3 className="text-[12.5px] font-bold text-white">B2B Employers</h3>
                <div className="mt-1.5">
                  <B2BPanel gateway={gateway} />
                </div>
              </div>
              <div>
                <h3 className="text-[12.5px] font-bold text-white">Installments & TANIA Reminders</h3>
                <div className="mt-1.5">
                  <InstallmentsPanel gateway={gateway} />
                </div>
              </div>
              <div>
                <h3 className="text-[12.5px] font-bold text-white">Renewal Radar</h3>
                <div className="mt-1.5">
                  <RenewalRadarPanel gateway={gateway} />
                </div>
              </div>
              <div>
                <h3 className="text-[12.5px] font-bold text-white">Security Audit Log</h3>
                <div className="mt-1.5">
                  <AuditTrailPanel gateway={gateway} />
                </div>
              </div>
            </div>
          </section>
        </>
      )}
      {activeTab === 'gateway' && <GatewayTab gateway={gateway} theme={theme} />}

      {/* WhatsApp omnichannel inbox drawer */}
      <button
        type="button"
        data-testid="cockpit-inbox-btn"
        onClick={() => setInboxOpen(true)}
        className="fixed bottom-[92px] right-3 z-40 rounded-full bg-[#7C5CFF] px-4 py-2.5 text-[12px] font-bold text-white shadow-[0_12px_32px_rgba(124,92,255,0.4)]"
      >
        💬 Inbox
      </button>
      <InboxDrawer gateway={gateway} open={inboxOpen} onClose={() => setInboxOpen(false)} />
    </div>
  );
}
