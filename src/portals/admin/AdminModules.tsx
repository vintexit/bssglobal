/**
 * AdminModules — executive glass modules:
 *   FinancialModule   · interactive Today/Week/Month chart
 *   AttendanceRadar   · live office presence & activity
 *   FounderAutopilot  · voice-clone autopilot + compliance guardrails
 *   EscalationOverride· stuck-process executive override
 */

import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BadgeCheck,
  Lock,
  ShieldAlert,
  Timer,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import type { ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { FIXTURE_AUTOPILOT_TASKS } from '@/data/fixtures';
import { glassSkin } from '@/shell/glass';
import { Switch } from '@/shell/ui';
import type { RevenuePeriod, Theme } from '@/types/ecosystem';

const usd = (n: number) =>
  n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

const PERIODS: ReadonlyArray<{ id: RevenuePeriod; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This Week' },
  { id: 'month', label: 'This Month' },
];

// ── Financial Intelligence Chart ────────────────────────────

function FinancialModule({ gateway, theme }: { gateway: ApiGateway; theme: Theme }) {
  useEcosystem(gateway);
  const skin = glassSkin(theme);
  const [period, setPeriod] = useState<RevenuePeriod>('today');
  const canView = gateway.can('view_financials');

  return (
    <section data-testid="portal-card" className={`p-4 ${skin.card}`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className={`flex items-center gap-1.5 text-[14px] font-extrabold ${skin.heading}`}>
          <TrendingUp size={16} className="text-[#059669]" /> Financial Intelligence
        </h2>
        <div className={`flex gap-1 rounded-full p-0.5 ${skin.isDark ? 'bg-white/10' : 'bg-white/60'}`}>
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              data-testid={`revenue-period-${p.id}`}
              onClick={() => setPeriod(p.id)}
              className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                period === p.id
                  ? 'bg-[#0B2545] text-white'
                  : skin.isDark
                    ? 'text-white/70'
                    : 'text-[#0B2545]/65'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {canView ? (
        (() => {
          const snapshot = gateway.getRevenueSnapshot(period);
          const max = snapshot.grossRevenueUsd;
          const bars = [
            { label: 'Gross Revenue', value: snapshot.grossRevenueUsd, color: '#059669' },
            { label: 'Staff Salary', value: snapshot.staffSalaryUsd, color: '#F97316' },
            { label: 'AI Voice / API', value: snapshot.aiVendorCostUsd, color: '#006CE4' },
            { label: 'B2B Fulfillment', value: snapshot.b2bFulfillmentCostUsd, color: '#6D5DF2' },
            { label: 'Net Profit', value: snapshot.netProfitUsd, color: '#0B2545' },
          ];
          return (
            <>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {[
                  { label: 'Gross Revenue', value: usd(snapshot.grossRevenueUsd), accent: 'text-[#4ADE9E]' },
                  { label: 'Operational Costs', value: usd(snapshot.operatingCostsUsd), accent: 'text-[#FFB27A]' },
                  { label: 'Net Profit', value: usd(snapshot.netProfitUsd), accent: skin.heading },
                ].map((tile) => (
                  <div key={tile.label} className={`px-2.5 py-2 ${skin.panel}`}>
                    <div className={`text-[8.5px] font-bold uppercase tracking-wide ${skin.muted}`}>{tile.label}</div>
                    <div className={`mt-0.5 text-[13px] font-extrabold tabular-nums ${tile.accent}`}>{tile.value}</div>
                  </div>
                ))}
              </div>

              <div data-testid="net-margin" className={`mt-1.5 text-[10px] font-semibold ${skin.muted}`}>
                Net margin {(snapshot.margin * 100).toFixed(1)}% · itemized below
              </div>

              {/* Visual bar chart */}
              <div className="mt-2 space-y-1.5">
                {bars.map((bar) => (
                  <div key={bar.label} className="flex items-center gap-2">
                    <div className={`w-[92px] shrink-0 text-[9px] font-bold ${skin.muted}`}>{bar.label}</div>
                    <div className={`h-3.5 flex-1 overflow-hidden rounded-full ${skin.isDark ? 'bg-white/10' : 'bg-white/70'}`}>
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.max(4, (bar.value / max) * 100)}%`,
                          background: bar.color,
                          opacity: theme === 'dark' ? 0.95 : 0.85,
                        }}
                        data-testid="revenue-bar"
                      />
                    </div>
                    <div className={`w-[74px] shrink-0 text-right text-[9.5px] font-bold tabular-nums ${skin.body}`}>
                      {usd(bar.value)}
                    </div>
                  </div>
                ))}
              </div>
            </>
          );
        })()
      ) : (
        <div className={`mt-2 flex items-center gap-2 rounded-2xl px-3 py-3 text-[11px] font-semibold ${skin.isDark ? 'bg-[#F97316]/15 text-[#FFB27A]' : 'bg-[#F97316]/10 text-[#C2560B]'}`}>
          <Lock size={13} />
          Financial dashboard requires <code>view_financials</code> (Super Admin / Senior Manager).
        </div>
      )}
    </section>
  );
}

// ── Human Staff Attendance & Live Activity Radar ────────────

function AttendanceRadar({ gateway, theme }: { gateway: ApiGateway; theme: Theme }) {
  const state = useEcosystem(gateway);
  const skin = glassSkin(theme);
  const summary = gateway.getAttendanceSummary();

  return (
    <section data-testid="portal-card" className={`p-4 ${skin.card}`}>
      <h2 className={`flex items-center gap-1.5 text-[14px] font-extrabold ${skin.heading}`}>
        <Users size={16} className="text-[#006CE4]" /> Staff Attendance &amp; Live Activity
      </h2>

      <div className="mt-2 flex items-center gap-3">
        <div className={`text-[24px] font-extrabold tabular-nums ${skin.heading}`}>
          {summary.present}
          <span className={`text-[13px] font-bold ${skin.muted}`}> / {summary.total}</span>
        </div>
        <div className="flex flex-1 flex-wrap gap-1">
          {state.staffAttendance.map((record) => (
            <span
              key={record.id}
              title={`${record.fullName} · ${record.status}`}
              className={`h-2.5 w-2.5 rounded-full ${
                record.status === 'present'
                  ? record.withClientNow
                    ? 'bg-[#006CE4]'
                    : 'bg-[#059669]'
                  : record.status === 'late'
                    ? 'bg-[#F97316]'
                    : skin.isDark
                      ? 'bg-white/20'
                      : 'bg-[#0B2545]/20'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="mt-2.5 space-y-1.5">
        {state.staffAttendance.slice(0, 8).map((record) => (
          <div
            key={record.id}
            data-testid="attendance-row"
            className={`flex items-center justify-between gap-2 px-2.5 py-1.5 ${skin.panel}`}
          >
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-[9px] font-extrabold text-white"
                style={{ backgroundColor: record.status === 'absent' ? '#94A3B8' : '#006CE4' }}
              >
                {record.fullName.split(' ').map((part) => part[0]).join('').slice(0, 2)}
              </span>
              <div className="min-w-0">
                <div className={`truncate text-[11px] font-bold ${skin.heading}`}>{record.fullName}</div>
                <div className={`flex items-center gap-1 text-[8.5px] font-semibold ${skin.muted}`}>
                  <Timer size={8} />
                  {record.checkInAt ? `check-in ${record.checkInAt.slice(11, 16)}` : record.status.replace(/_/g, ' ')}
                  {record.withClientNow && (
                    <span className="ml-1 rounded-full bg-[#006CE4]/20 px-1.5 py-0.5 font-bold text-[#7FB7FF]">
                      in consultation
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2 text-right">
              <div>
                <div className={`text-[9px] font-bold tabular-nums ${skin.body}`}>{record.activeFileCount} files</div>
                <div className={`text-[8px] font-semibold tabular-nums ${skin.muted}`}>
                  {(record.conversionRate * 100).toFixed(0)}% conv.
                </div>
              </div>
              <UserCheck size={13} className="text-[#059669]" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

// ── 24/7 Founder Voice-Clone Autopilot ──────────────────────

function FounderAutopilot({ theme }: { theme: Theme }) {
  const skin = glassSkin(theme);
  const [enabled, setEnabled] = useState(false);
  const [killed, setKilled] = useState(false);

  return (
    <section data-testid="portal-card" className={`p-4 ${skin.card}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className={`flex items-center gap-1.5 text-[14px] font-extrabold ${skin.heading}`}>
            <Activity size={16} className="text-[#F97316]" /> 24/7 Founder Voice-Clone Autopilot
          </h2>
          <p className={`mt-0.5 text-[10px] font-semibold ${skin.muted}`}>
            Runs while you sleep — in your cloned voice, with mandatory call disclosure.
          </p>
        </div>
        <Switch
          checked={enabled && !killed}
          disabled={killed}
          onChange={setEnabled}
          label="Toggle founder autopilot"
          testId="autopilot-toggle"
        />
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] font-bold ${skin.chipGreen}`}>
          <BadgeCheck size={10} /> Call-disclosure ON · consent on file
        </span>
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] font-bold ${skin.chipBlue}`}>
          Voice states it is AI — never impersonates
        </span>
        <button
          type="button"
          data-testid="autopilot-kill-switch"
          onClick={() => {
            setKilled(true);
            setEnabled(false);
          }}
          disabled={killed}
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[9px] font-bold ${
            killed
              ? skin.isDark
                ? 'bg-red-500/25 text-red-300'
                : 'bg-red-500/12 text-red-600'
              : skin.chipCoral
          }`}
        >
          <ShieldAlert size={10} />
          {killed ? 'KILL-SWITCH ENGAGED' : 'Global Kill-Switch'}
        </button>
      </div>

      {enabled && !killed ? (
        <div className="mt-2.5 space-y-1.5">
          {FIXTURE_AUTOPILOT_TASKS.map((task) => (
            <div key={task.id} data-testid="autopilot-task" className={`px-2.5 py-2 ${skin.panel}`}>
              <div className="flex items-center justify-between gap-2">
                <div className={`text-[11px] font-bold ${skin.heading}`}>{task.title}</div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[8.5px] font-bold ${
                    task.status === 'done'
                      ? skin.chipGreen
                      : task.status === 'running'
                        ? skin.chipBlue
                        : skin.chipNavy
                  }`}
                >
                  {task.status} · {task.at}
                </span>
              </div>
              <div className={`mt-0.5 text-[9.5px] font-semibold leading-snug ${skin.body}`}>{task.detail}</div>
              <div className={`mt-1 flex items-start gap-1 text-[8px] font-semibold ${skin.muted}`}>
                <Lock size={8} className="mt-0.5 shrink-0" />
                {task.disclosure}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className={`mt-2.5 rounded-2xl px-3 py-4 text-center text-[10px] font-semibold ${skin.panel} ${skin.muted}`}>
          {killed
            ? 'Autopilot disarmed by the global kill-switch. All autonomous calling is blocked until re-enabled by the owner.'
            : 'Autopilot is idle. Toggle it on to let the founder voice-clone handle follow-ups autonomously (disclosure-first).'}
        </div>
      )}
    </section>
  );
}

// ── Executive Escalation Override ───────────────────────────

function EscalationOverride({ gateway, theme }: { gateway: ApiGateway; theme: Theme }) {
  const state = useEcosystem(gateway);
  const skin = glassSkin(theme);
  const stuck = state.handoffTickets.filter((t) => t.escalated && t.status !== 'handed_back' && t.status !== 'resolved');
  const canOverride = gateway.can('view_all_handoffs');

  return (
    <section data-testid="portal-card" className={`p-4 ${skin.card}`}>
      <h2 className={`flex items-center gap-1.5 text-[14px] font-extrabold ${skin.heading}`}>
        <ShieldAlert size={16} className="text-[#F97316]" /> Executive Escalation Override
      </h2>
      <p className={`mt-0.5 text-[10px] font-semibold ${skin.muted}`}>
        Stuck processes across all departments — one tap to resolve and hand back to AI.
      </p>

      <div className="mt-2 space-y-1.5">
        {stuck.map((ticket) => (
          <div key={ticket.id} data-testid="escalation-row" className={`flex items-center justify-between gap-2 px-2.5 py-2 ${skin.panel}`}>
            <div className="min-w-0">
              <div className={`flex items-center gap-1.5 text-[10.5px] font-bold ${skin.heading}`}>
                <AlertTriangle size={11} className="shrink-0 text-[#F97316]" />
                <span className="truncate">{ticket.summary}</span>
              </div>
              <div className={`mt-0.5 text-[8.5px] font-semibold ${skin.muted}`}>
                {ticket.department} · escalated since {ticket.createdAt.slice(11, 16)}
              </div>
            </div>
            <button
              type="button"
              data-testid="override-resolve"
              disabled={!canOverride}
              onClick={() => gateway.resolveHandoffTicket(ticket.id, 'Executive override — resolved by management, handed back to AI.')}
              className={`shrink-0 px-2.5 py-1.5 text-[9px] font-bold ${skin.btnPrimary} ${canOverride ? '' : 'cursor-not-allowed opacity-45'}`}
            >
              Override &amp; Resolve
            </button>
          </div>
        ))}
        {stuck.length === 0 && (
          <div className={`rounded-2xl px-3 py-4 text-center text-[10px] font-semibold ${skin.panel} ${skin.muted}`}>
            Nothing stuck — every department pipeline is moving.
          </div>
        )}
      </div>
    </section>
  );
}

export const AdminModules = {
  FinancialModule,
  AttendanceRadar,
  FounderAutopilot,
  EscalationOverride,
};
