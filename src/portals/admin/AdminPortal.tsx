/**
 * Portal 2 + 3 — one admin command center that also holds the cockpit.
 *
 * Layout: a sticky section rail (AdminNav) on desktop, chips on mobile, and one
 * section per page at /admin/<id>. /admin itself is a working dashboard: four
 * live KPIs, the actions an operator actually reaches for, then every section
 * grouped. /admin/cockpit is the cockpit door: call telemetry plus its sections.
 *
 * Adding a section is one line in src/config/adminSections.ts.
 */

import { useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight, Headphones } from 'lucide-react';
import type { ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { GlassBackdrop } from '@/shell/GlassBackdrop';
import { glassSkin } from '@/shell/glass';
import type { Theme } from '@/types/ecosystem';
import { ADMIN_GROUPS, ADMIN_SECTIONS, adminSection } from '@/config/adminSections';
import { activeDestinations, subscribeDestinations } from '@/services/destinationPolicy';
import { listRequests, subscribeQueue } from '@/services/visaCheckQueue';
import { AdminModules } from '@/portals/admin/AdminModules';
import { AdminNav } from '@/portals/admin/AdminNav';
import { AccountPanel } from '@/portals/admin/AccountPanel';
import { ClientsPanel } from '@/portals/admin/ClientsPanel';
import { getStaffAccount } from '@/services/staffAuth';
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

const COCKPIT_SECTIONS = ['calls', 'handoffs', 'evisa', 'desk', 'studio'];


/** What a section shows before the database has anything for it. */
function nothingYet(id: string, gateway: ApiGateway): { title: string; hint: string } | null {
  const st = gateway.getState();
  switch (id) {
    case 'files':
      return st.fileCases.length ? null : { title: 'No client files yet', hint: 'A file is created the moment a client order is paid, and every upload lands in the vault beside it.' };
    case 'installments':
      return st.installments.length ? null : { title: 'No installment plans yet', hint: 'Plans appear when a file is opened with the 30 / 40 / 30 schedule.' };
    case 'b2b':
      return st.employers.length ? null : { title: 'No employer accounts yet', hint: 'Add the first employer with its quota, then batches and commission follow.' };
    case 'radar':
      return st.renewals.length ? null : { title: 'Nothing expiring yet', hint: 'Visas and permits show up here once a file has a validity date.' };
    case 'staff':
      return st.staffAttendance.length || st.users.length ? null : { title: 'No staff records yet', hint: 'The directory fills from the backend as staff sign in; permissions stay with the role.' };
    case 'audit':
      return st.auditLog.length ? null : { title: 'No audit entries yet', hint: 'Every sensitive action writes a row here with who did it and when.' };
    case 'calls':
      return st.callLogs.length ? null : { title: 'No calls yet', hint: 'Inbound and outbound calls appear here with their transcript and recording.' };
    case 'handoffs':
      return st.handoffTickets.length ? null : { title: 'No handoffs waiting', hint: 'The AI agents escalate here the moment a client needs a human.' };
    case 'desk':
      return st.officeConsultations.length ? null : { title: 'No walk-ins or appointments yet', hint: 'QR check-ins and booked consultations land here for the day.' };
    case 'evisa':
      return st.evisaSessions.length ? null : { title: 'No bot sessions yet', hint: 'A session starts when a check is queued on an official portal.' };
    default:
      return null;
  }
}

function SectionBody({ id, gateway, theme }: { id: string; gateway: ApiGateway; theme: Theme }) {
  const nothing = nothingYet(id, gateway);
  const body = (() => {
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
    case 'clients':
      return <ClientsPanel gateway={gateway} theme={theme} />;
    case 'check-desk':
      return <CheckQueuePanel theme={theme} />;
    case 'account':
      return <AccountPanel theme={theme} />;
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
  })();

  return (
    <>
      {nothing && (
        <div data-testid="admin-nothing-yet" className={`${glassSkin(theme).panel} px-3.5 py-3`}>
          <p className="text-[12.5px] font-extrabold">{nothing.title}</p>
          <p className={`mt-0.5 text-[11px] font-semibold leading-relaxed ${glassSkin(theme).muted}`}>{nothing.hint}</p>
        </div>
      )}
      {body}
    </>
  );
}

function useDeskStats(gateway: ApiGateway) {
  const [checks, setChecks] = useState(() => listRequests());
  const [destinations, setDestinations] = useState(() => activeDestinations());
  useEffect(() => subscribeQueue(() => setChecks(listRequests())), []);
  useEffect(() => subscribeDestinations(() => setDestinations(activeDestinations())), []);
  // A role without a permission must see a quiet "restricted", never a crash.
  const safe = <T,>(fn: () => T, fallback: T): T => {
    try {
      return fn();
    } catch {
      return fallback;
    }
  };
  const revenue = safe(() => gateway.getRevenueSnapshot('today'), null);
  const handoffs = safe(() => gateway.getVisibleHandoffTickets().filter((t) => t.status !== 'resolved'), []);
  const telemetry = safe(() => gateway.getCallTelemetry(), { activeCalls: 0, capacity: 0, avgLatencyMs: 0 });
  const attendance = safe(() => gateway.getAttendanceSummary(), { present: 0, total: 0 });
  return {
    revenue,
    pendingChecks: checks.filter((c) => !c.outcome).length,
    openHandoffs: handoffs.length,
    destinations: destinations.length,
    telemetry,
    attendance,
  };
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
  const stats = useDeskStats(gateway);
  const current = adminSection(section);
  const inCockpit = section === 'cockpit';

  const kpis = [
    {
      label: 'Revenue today',
      value: stats.revenue ? `$${Math.round(stats.revenue.grossRevenueUsd).toLocaleString('en-US')}` : '—',
      sub: stats.revenue ? `${Math.round(stats.revenue.margin * 100)}% net margin` : 'restricted for your role',
      tone: stats.revenue ? 'text-[#059669]' : 'text-[#0B2545]/55',
    },
    { label: 'Visa checks waiting', value: String(stats.pendingChecks), sub: stats.pendingChecks ? 'agent action needed' : 'queue is clear', tone: stats.pendingChecks ? 'text-[#C2560B]' : 'text-[#059669]' },
    { label: 'Open handoffs', value: String(stats.openHandoffs), sub: `${stats.telemetry.activeCalls}/${stats.telemetry.capacity} calls live`, tone: stats.openHandoffs ? 'text-[#C2560B]' : 'text-[#059669]' },
    { label: 'Live destinations', value: String(stats.destinations), sub: `${stats.attendance.present}/${stats.attendance.total} staff present`, tone: 'text-[#006CE4]' },
  ];

  const staffAccount = getStaffAccount();
  const accountInitials = staffAccount
    ? staffAccount.fullName.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') ||
      staffAccount.email.slice(0, 2).toUpperCase()
    : 'A';

  const quickActions = [
    { id: 'check-desk', label: 'Verify a visa', icon: ADMIN_SECTIONS.find((s) => s.id === 'check-desk')!.icon },
    { id: 'files', label: 'Client files', icon: ADMIN_SECTIONS.find((s) => s.id === 'files')!.icon },
    { id: 'installments', label: 'Take payment', icon: ADMIN_SECTIONS.find((s) => s.id === 'installments')!.icon },
    { id: 'radar', label: 'Renewals due', icon: ADMIN_SECTIONS.find((s) => s.id === 'radar')!.icon },
    { id: 'calls', label: 'Live calls', icon: ADMIN_SECTIONS.find((s) => s.id === 'calls')!.icon },
    { id: 'dashboard', label: 'Destinations', icon: ADMIN_SECTIONS.find((s) => s.id === 'dashboard')!.icon },
  ];

  return (
    <div className={`${skin.page} lg:flex lg:items-start lg:gap-4`}>
      <GlassBackdrop theme={theme} />
      <AdminNav theme={theme} current={section} onOpen={onOpenSection} />

      <div className="min-w-0 flex-1 space-y-3.5" data-testid={current ? `admin-page-${current.id}` : inCockpit ? 'admin-page-cockpit' : 'admin-overview'}>
        {current || inCockpit ? (
          <>
            <button
              type="button"
              data-testid="admin-back"
              onClick={() => onOpenSection(null)}
              className={`flex items-center gap-1.5 text-[11.5px] font-bold ${skin.muted}`}
            >
              <ArrowLeft size={14} /> All sections
            </button>
            <header className={`rounded-[22px] p-4 ${skin.card}`}>
              <p className={`text-[10px] font-bold uppercase tracking-[0.16em] ${skin.muted}`}>Admin</p>
              <div className="mt-1 flex items-start gap-2.5">
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-[12px] ${inCockpit ? 'bg-[#7C5CFF]' : 'bg-[#0B2545]'} text-white`}>
                  {current ? <current.icon size={16} /> : <Headphones size={16} />}
                </span>
                <div className="min-w-0 flex-1">
                  <h1 className={`text-[17px] font-extrabold leading-tight ${skin.heading}`}>{current ? current.label : 'Cockpit'}</h1>
                  <p className={`mt-0.5 text-[11.5px] font-medium leading-snug ${skin.muted}`}>
                    {current ? current.blurb : 'Live calls, hand-offs, the e-Visa bot, the skill studio and the office desk.'}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5 self-start">
                  <button
                    type="button"
                    data-testid="admin-inbox-btn"
                    onClick={() => setInboxOpen(true)}
                    className={`rounded-full px-2.5 py-1.5 text-[11px] font-extrabold ${skin.btnGhost}`}
                  >
                    Inbox
                  </button>
                  <button
                    type="button"
                    data-testid="admin-account-btn"
                    onClick={() => onOpenSection('account')}
                    aria-label="My account"
                    className="grid h-11 w-11 place-items-center rounded-full bg-[#0B2545] text-[11.5px] font-black text-white"
                  >
                    {accountInitials}
                  </button>
                </div>
              </div>
            </header>

            {inCockpit ? (
              <>
                <section className={`grid grid-cols-3 gap-2 ${skin.card} p-3`}>
                  <div className="text-center">
                    <p className={`text-[17px] font-extrabold ${skin.heading}`}>{stats.telemetry.activeCalls}</p>
                    <p className={`text-[10px] font-bold uppercase tracking-wide ${skin.muted}`}>Live</p>
                  </div>
                  <div className="text-center">
                    <p className={`text-[17px] font-extrabold ${skin.heading}`}>{stats.telemetry.capacity}</p>
                    <p className={`text-[10px] font-bold uppercase tracking-wide ${skin.muted}`}>Capacity</p>
                  </div>
                  <div className="text-center">
                    <p className={`text-[17px] font-extrabold ${skin.heading}`}>{stats.telemetry.avgLatencyMs}ms</p>
                    <p className={`text-[10px] font-bold uppercase tracking-wide ${skin.muted}`}>Latency</p>
                  </div>
                </section>
                <div className="grid min-w-0 grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {COCKPIT_SECTIONS.map((id) => {
                    const s = adminSection(id);
                    if (!s) return null;
                    return (
                      <button
                        key={id}
                        type="button"
                        data-testid={`admin-cockpit-${id}`}
                        onClick={() => onOpenSection(id)}
                        className={`flex min-w-0 items-center gap-2.5 overflow-hidden rounded-[16px] px-3 py-2.5 text-left ${skin.card}`}
                      >
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[11px] bg-[#7C5CFF]/12 text-[#7C5CFF]">
                          <s.icon size={15} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={`block truncate text-[12.5px] font-extrabold ${skin.heading}`}>{s.label}</span>
                          <span className={`mt-0.5 block truncate text-[10.5px] font-medium ${skin.muted}`}>{s.blurb}</span>
                        </span>
                        <ChevronRight size={14} className="shrink-0 opacity-40" />
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <SectionBody id={current!.id} gateway={gateway} theme={theme} />
            )}
          </>
        ) : (
          <>
            <header className={`rounded-[22px] p-4 ${skin.card}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h1 className={`text-[18px] font-extrabold leading-tight ${skin.heading}`}>Today at the desk</h1>
                  <p className={`mt-0.5 text-[11.5px] font-medium leading-snug ${skin.muted}`}>
                    {ADMIN_SECTIONS.length} sections, each its own page. Pick a number to act on.
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="admin-inbox-btn"
                    onClick={() => setInboxOpen(true)}
                    className={`rounded-full px-2.5 py-1.5 text-[11px] font-extrabold ${skin.btnGhost}`}
                  >
                    Inbox
                  </button>
                  <button
                    type="button"
                    data-testid="admin-account-btn"
                    onClick={() => onOpenSection('account')}
                    aria-label="My account"
                    className="grid h-11 w-11 place-items-center rounded-full bg-[#0B2545] text-[11.5px] font-black text-white"
                  >
                    {accountInitials}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenSection('cockpit')}
                    className="flex items-center gap-1 rounded-full bg-[#7C5CFF] px-2.5 py-1.5 text-[11px] font-extrabold text-white"
                  >
                    <Headphones size={12} /> Cockpit
                  </button>
                </div>
              </div>
            </header>

            <section className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {kpis.map((k) => (
                <div key={k.label} className={`rounded-[18px] p-3 ${skin.card}`}>
                  <p className={`text-[9.5px] font-bold uppercase tracking-[0.12em] ${skin.muted}`}>{k.label}</p>
                  <p className={`mt-1 text-[19px] font-extrabold leading-none ${skin.heading}`}>{k.value}</p>
                  <p className={`mt-1 text-[10px] font-semibold ${k.tone}`}>{k.sub}</p>
                </div>
              ))}
            </section>

            <section>
              <h2 className={`px-1 pb-1.5 text-[10.5px] font-bold uppercase tracking-[0.16em] ${skin.muted}`}>Quick actions</h2>
              <div className="grid min-w-0 grid-cols-3 gap-1.5">
                {quickActions.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    data-testid={`admin-quick-${a.id}`}
                    onClick={() => onOpenSection(a.id)}
                    className={`flex min-w-0 flex-col items-start gap-1.5 overflow-hidden rounded-[16px] p-2.5 text-left ${skin.card}`}
                  >
                    <span className="grid h-7 w-7 place-items-center rounded-[9px] bg-[#006CE4]/12 text-[#006CE4]">
                      <a.icon size={14} />
                    </span>
                    <span className={`min-w-0 text-[11px] font-extrabold leading-tight ${skin.heading}`}>{a.label}</span>
                  </button>
                ))}
              </div>
            </section>

            {ADMIN_GROUPS.map((group) => {
              const items = ADMIN_SECTIONS.filter((s) => s.group === group);
              if (!items.length) return null;
              return (
                <section key={group} className="space-y-1.5">
                  <h2 className={`px-1 text-[10.5px] font-bold uppercase tracking-[0.16em] ${skin.muted}`}>{group}</h2>
                  <div className="grid min-w-0 grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {items.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        data-testid={`admin-card-${s.id}`}
                        onClick={() => onOpenSection(s.id)}
                        className={`flex min-w-0 items-center gap-2.5 overflow-hidden rounded-[16px] px-3 py-2.5 text-left ${skin.card}`}
                      >
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[11px] bg-[#006CE4]/10 text-[#006CE4]">
                          <s.icon size={15} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={`block truncate text-[12.5px] font-extrabold ${skin.heading}`}>{s.label}</span>
                          <span className={`mt-0.5 block truncate text-[10.5px] font-medium ${skin.muted}`}>{s.blurb}</span>
                        </span>
                        <ChevronRight size={14} className="shrink-0 opacity-35" />
                      </button>
                    ))}
                  </div>
                </section>
              );
            })}
          </>
        )}
      </div>

      <InboxDrawer gateway={gateway} open={inboxOpen} onClose={() => setInboxOpen(false)} />
    </div>
  );
}

