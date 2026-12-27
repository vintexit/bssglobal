/**
 * Portal 2 — Super Admin Command Center.
 * True Reflective Water-Drop Liquid Glass in Light & Dark mode
 * (toggled from the top header) over flowing depth orbs + grid.
 *
 * Modules: Master Brain hotline · Founder voice-clone autopilot ·
 * Financial intelligence chart · Staff attendance radar ·
 * Executive escalation override & role access matrix.
 */

import { useEffect, useRef, useState } from 'react';
import type { ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { GlassBackdrop } from '@/shell/GlassBackdrop';
import { glassSkin } from '@/shell/glass';
import type { Theme } from '@/types/ecosystem';
import { AdminModules } from '@/portals/admin/AdminModules';
import { CheckQueuePanel } from '@/portals/admin/CheckQueuePanel';
import { MasterBrainModule } from '@/portals/admin/MasterBrainSheet';
import { RoleAccessMatrix } from '@/portals/admin/RoleAccessMatrix';
import { DestinationControl } from '@/portals/admin/DestinationControl';
import { AuditTrailPanel, B2BPanel, FilesBoard, InstallmentsPanel, RenewalRadarPanel, VaultDocsPanel } from '@/portals/shared/AgencyOpsPanels';
import InboxDrawer from '@/portals/shared/InboxDrawer';

export function AdminPortal({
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
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const [inboxOpen, setInboxOpen] = useState(false);

  useEffect(() => {
    const section = sectionRefs.current[activeTab];
    // jsdom (unit tests) does not implement scrollIntoView
    section?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }, [activeTab]);

  const bindSection = (id: string) => (el: HTMLElement | null) => {
    sectionRefs.current[id] = el;
  };

  return (
    <div className={`space-y-3.5 ${skin.page}`}>
      <GlassBackdrop theme={theme} />

      <section ref={bindSection('dashboard')} data-testid="admin-financials">
        <AdminModules.FinancialModule gateway={gateway} theme={theme} />
        <div className="mt-3.5">
          <DestinationControl gateway={gateway} theme={theme} />
        </div>
      </section>

      <div className="mt-3">
        <CheckQueuePanel theme={theme} />
      </div>
      <section ref={bindSection('ai-brain')} data-testid="admin-ai-brain">
        <MasterBrainModule gateway={gateway} theme={theme} />
        <div className="mt-3.5">
          <AdminModules.FounderAutopilot theme={theme} />
        </div>
      </section>

      <section ref={bindSection('staff')} data-testid="admin-staff">
        <AdminModules.AttendanceRadar gateway={gateway} theme={theme} />
      </section>

      <section ref={bindSection('overrides')} data-testid="admin-overrides">
        <AdminModules.EscalationOverride gateway={gateway} theme={theme} />
        <div className="mt-3.5">
          <RoleAccessMatrix gateway={gateway} theme={theme} />
        </div>
      </section>

      <section ref={bindSection('b2b')} data-testid="admin-b2b">
        <h2 className="text-[15px] font-bold text-white">B2B Employer Ledger</h2>
        <p className="mt-0.5 text-[12px] text-white/55">
          Quotas, demand letters, candidate batches and commission balances — fixture demo data.
        </p>
        <div className="mt-2.5">
          <B2BPanel gateway={gateway} />
        </div>
      </section>

      <section ref={bindSection('files')} data-testid="admin-files">
        <h2 className="text-[15px] font-bold text-white">Office File Lifecycle</h2>
        <p className="mt-0.5 text-[12px] text-white/55">
          Docs → AI screened → Form auto-filled → Filed → Delivered, with SLA alerts + assigned officer.
        </p>
        <div className="mt-2.5">
          <FilesBoard gateway={gateway} />
        </div>
        <h3 className="mt-4 text-[13px] font-bold text-white">Document Vault (live from client uploads)</h3>
        <div className="mt-2">
          <VaultDocsPanel gateway={gateway} />
        </div>
        <h3 className="mt-4 text-[13px] font-bold text-white">Milestone Installments (30 / 40 / 30)</h3>
        <div className="mt-2">
          <InstallmentsPanel gateway={gateway} />
        </div>
        <h3 className="mt-4 text-[13px] font-bold text-white">Expiry & Renewal Radar</h3>
        <div className="mt-2">
          <RenewalRadarPanel gateway={gateway} />
        </div>
        <h3 className="mt-4 text-[13px] font-bold text-white">Security Audit Log (Super Admin)</h3>
        <div className="mt-2">
          <AuditTrailPanel gateway={gateway} />
        </div>
      </section>

      {/* WhatsApp omnichannel inbox drawer */}
      <button
        type="button"
        data-testid="admin-inbox-btn"
        onClick={() => setInboxOpen(true)}
        className="fixed bottom-[92px] right-3 z-40 rounded-full bg-[#7C5CFF] px-4 py-2.5 text-[12px] font-bold text-white shadow-[0_12px_32px_rgba(124,92,255,0.4)]"
      >
        💬 Inbox
      </button>
      <InboxDrawer gateway={gateway} open={inboxOpen} onClose={() => setInboxOpen(false)} />
    </div>
  );
}
