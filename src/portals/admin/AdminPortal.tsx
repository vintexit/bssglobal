/**
 * Portal 2 + 3 merged — one admin command center that also holds the cockpit.
 *
 * Every section is its own page at /admin/<id> (config: src/config/adminSections).
 * /admin is the overview: one card per section, grouped. Nothing is stacked on a
 * single landing page any more, and there is no client-portal button in here.
 */

import { useState } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import type { ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { GlassBackdrop } from '@/shell/GlassBackdrop';
import { glassSkin } from '@/shell/glass';
import type { Theme } from '@/types/ecosystem';
import { ADMIN_GROUPS, ADMIN_SECTIONS, adminSection } from '@/config/adminSections';
import { AdminModules } from '@/portals/admin/AdminModules';
import { CheckQueuePanel } from '@/portals/admin/CheckQueuePanel';
import { MasterBrainModule } from '@/portals/admin/MasterBrainSheet';
import { RoleAccessMatrix } from '@/portals/admin/RoleAccessMatrix';
import { DestinationControl } from '@/portals/admin/DestinationControl';
import { AuditTrailPanel, B2BPanel, FilesBoard, InstallmentsPanel, RenewalRadarPanel, VaultDocsPanel } from '@/portals/shared/AgencyOpsPanels';
import { CallsTab } from '@/portals/cockpit/CallsTab';
import EVisaBotTab from '@/portals/cockpit/EVisaBotTab';
import { GatewayTab } from '@/portals/cockpit/GatewayTab';
import { HandoffsTab } from '@/portals/cockpit/HandoffsTab';
import { OfficeDesk } from '@/portals/cockpit/OfficeDesk';
import { SkillStudio } from '@/portals/cockpit/SkillStudio';
import InboxDrawer from '@/portals/shared/InboxDrawer';

function SectionBody({ id, gateway, theme }: { id: string; gateway: ApiGateway; theme: Theme }) {
  switch (id) {
    case 'dashboard':
      return (
        <>
          <AdminModules.FinancialModule gateway={gateway} theme={theme} />
          <div className="mt-3.5">
            <DestinationControl gateway={gateway} theme={theme} />
          </div>
        </>
      );
    case 'check-desk':
      return <CheckQueuePanel theme={theme} />;
    case 'files':
      return (
        <div className="space-y-4">
          <FilesBoard gateway={gateway} />
          <VaultDocsPanel gateway={gateway} />
        </div>
      );
    case 'desk':
      return <OfficeDesk gateway={gateway} theme={theme} />;
    case 'calls':
      return <CallsTab gateway={gateway} theme={theme} />;
    case 'handoffs':
      return <HandoffsTab gateway={gateway} theme={theme} />;
    case 'evisa':
      return <EVisaBotTab gateway={gateway} />;
    case 'installments':
      return <InstallmentsPanel gateway={gateway} />;
    case 'b2b':
      return <B2BPanel gateway={gateway} />;
    case 'radar':
      return <RenewalRadarPanel gateway={gateway} />;
    case 'staff':
      return (
        <div className="space-y-4">
          <AdminModules.AttendanceRadar gateway={gateway} theme={theme} />
          <RoleAccessMatrix gateway={gateway} theme={theme} />
        </div>
      );
    case 'audit':
      return <AuditTrailPanel gateway={gateway} />;
    case 'ai-brain':
      return (
        <div className="space-y-4">
          <MasterBrainModule gateway={gateway} theme={theme} />
          <AdminModules.FounderAutopilot theme={theme} />
        </div>
      );
    case 'studio':
      return <SkillStudio gateway={gateway} theme={theme} />;
    case 'gateway':
      return <GatewayTab gateway={gateway} theme={theme} />;
    default:
      return null;
  }
}

export function AdminPortal({
  gateway,
  section,
  theme,
  onOpenSection,
}: {
  gateway: ApiGateway;
  section: string | null;
  theme: Theme;
  onOpenSection: (id: string | null) => void;
}) {
  useEcosystem(gateway);
  const skin = glassSkin(theme);
  const [inboxOpen, setInboxOpen] = useState(false);
  const current = adminSection(section);

  return (
    <div className={`space-y-3.5 ${skin.page}`} data-testid={current ? `admin-page-${current.id}` : 'admin-overview'}>
      <GlassBackdrop theme={theme} />

      {current ? (
        <>
          <button
            type="button"
            data-testid="admin-back"
            onClick={() => onOpenSection(null)}
            className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#0B2545]/70"
          >
            <ArrowLeft size={14} /> All sections
          </button>
          <header className={`rounded-[20px] p-4 ${skin.card}`}>
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-[11px] bg-[#0B2545] text-white">
                <current.icon size={15} />
              </span>
              <div className="min-w-0">
                <h1 className={`text-[16px] font-extrabold leading-tight ${skin.heading}`}>{current.label}</h1>
                <p className={`mt-0.5 text-[11.5px] font-medium leading-snug ${skin.muted}`}>{current.blurb}</p>
              </div>
            </div>
          </header>
          <SectionBody id={current.id} gateway={gateway} theme={theme} />
        </>
      ) : (
        <>
          <header className={`rounded-[20px] p-4 ${skin.card}`}>
            <h1 className={`text-[17px] font-extrabold leading-tight ${skin.heading}`}>Admin</h1>
            <p className={`mt-0.5 text-[11.5px] font-medium leading-snug ${skin.muted}`}>
              {ADMIN_SECTIONS.length} sections, each on its own page. Pick one to work in.
            </p>
          </header>

          {ADMIN_GROUPS.map((group) => {
            const items = ADMIN_SECTIONS.filter((s) => s.group === group);
            if (!items.length) return null;
            return (
              <section key={group} className="space-y-1.5">
                <h2 className={`px-1 text-[10.5px] font-bold uppercase tracking-[0.16em] ${skin.muted}`}>{group}</h2>
                {items.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    data-testid={`admin-card-${s.id}`}
                    onClick={() => onOpenSection(s.id)}
                    className={`flex w-full items-center gap-2.5 rounded-[16px] px-3 py-2.5 text-left ${skin.card}`}
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[11px] bg-[#006CE4]/10 text-[#006CE4]">
                      <s.icon size={15} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-[12.5px] font-extrabold ${skin.heading}`}>{s.label}</span>
                      <span className={`mt-0.5 block truncate text-[10.5px] font-medium ${skin.muted}`}>{s.blurb}</span>
                    </span>
                    <ChevronRight size={14} className="shrink-0 text-[#0B2545]/35" />
                  </button>
                ))}
              </section>
            );
          })}
        </>
      )}

      <button
        type="button"
        data-testid="admin-inbox-btn"
        onClick={() => setInboxOpen(true)}
        className="fixed bottom-[92px] right-3 z-40 rounded-full bg-[#7C5CFF] px-4 py-2.5 text-[12px] font-bold text-white shadow-[0_12px_32px_rgba(124,92,255,0.4)]"
      >
        Inbox
      </button>
      <InboxDrawer gateway={gateway} open={inboxOpen} onClose={() => setInboxOpen(false)} />
    </div>
  );
}
