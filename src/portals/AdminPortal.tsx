/**
 * Portal 2 — Super Admin Command Center (stub screen set).
 * Live revenue here updates the moment Portal 1 places an order.
 * (Liquid-glass visual system lands with the full screens.)
 */

import { useState } from 'react';
import { Bot, PhoneCall, TrendingUp, Users, Wallet } from 'lucide-react';
import type { ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { Badge, Card, SectionTitle, StatTile } from '@/shell/ui';
import type { RevenuePeriod } from '@/types/ecosystem';

const PERIODS: ReadonlyArray<{ id: RevenuePeriod; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This Week' },
  { id: 'month', label: 'This Month' },
];

const usd = (n: number) =>
  n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

export function AdminPortal({ gateway, activeTab }: { gateway: ApiGateway; activeTab: string }) {
  const state = useEcosystem(gateway);
  const [period, setPeriod] = useState<RevenuePeriod>('today');
  const canViewFinancials = gateway.can('view_financials');
  const attendance = gateway.getAttendanceSummary();

  return (
    <>
      <Card>
        <SectionTitle right={<Badge tone="navy">{activeTab}</Badge>}>
          <span className="flex items-center gap-1.5">
            <TrendingUp size={14} className="text-[#059669]" />
            Earnings Overview
          </span>
        </SectionTitle>

        {canViewFinancials ? (
          <>
            <div className="mb-2 flex gap-1.5">
              {PERIODS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  data-testid={`revenue-period-${p.id}`}
                  onClick={() => setPeriod(p.id)}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                    period === p.id
                      ? 'bg-[#0B2545] text-white'
                      : 'border border-[#0B2545]/12 bg-white text-[#0B2545]/70'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            {(() => {
              const snapshot = gateway.getRevenueSnapshot(period);
              return (
                <>
                  <div className="flex gap-2">
                    <StatTile label="Gross Revenue" value={usd(snapshot.grossRevenueUsd)} accent="#059669" />
                    <StatTile label="Costs" value={usd(snapshot.operatingCostsUsd)} accent="#F97316" />
                    <StatTile label="Net Profit" value={usd(snapshot.netProfitUsd)} accent="#0B2545" />
                  </div>
                  <div
                    data-testid="net-margin"
                    className="mt-2 text-[11px] font-semibold text-[#0B2545]/60"
                  >
                    Net margin {(snapshot.margin * 100).toFixed(1)}% · staff {usd(snapshot.staffSalaryUsd)} · AI/vendor{' '}
                    {usd(snapshot.aiVendorCostUsd)} · B2B fulfillment {usd(snapshot.b2bFulfillmentCostUsd)}
                  </div>
                </>
              );
            })()}
          </>
        ) : (
          <div className="rounded-xl border border-[#F97316]/25 bg-[#F97316]/8 px-3 py-3 text-[12px] font-semibold text-[#F97316]">
            Financial dashboard is restricted — requires <code>view_financials</code> (Super Admin / Senior Manager).
          </div>
        )}
      </Card>

      <Card>
        <SectionTitle right={<Users size={14} className="text-[#006CE4]" />}>Staff Attendance Radar</SectionTitle>
        <div className="flex items-center gap-3">
          <div className="text-[22px] font-extrabold tabular-nums text-[#0B2545]">
            {attendance.present}
            <span className="text-[13px] font-bold text-[#0B2545]/50"> / {attendance.total}</span>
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
                      : 'bg-[#0B2545]/20'
                }`}
              />
            ))}
          </div>
        </div>
        <div className="mt-2 text-[11px] font-semibold text-[#0B2545]/60">
          {state.staffAttendance.filter((r) => r.withClientNow).length} in client consultations right now ·{' '}
          {state.staffAttendance.reduce((sum, r) => sum + r.activeFileCount, 0)} active files
        </div>
      </Card>

      <Card>
        <SectionTitle right={<Bot size={14} className="text-[#F97316]" />}>Central AI Master Brain</SectionTitle>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled
            data-testid="admin-call-central-ai"
            className="flex items-center gap-1.5 rounded-full bg-[#0B2545] px-4 py-2 text-[12px] font-bold text-white opacity-80"
          >
            <PhoneCall size={14} strokeWidth={2.5} />
            Call Central AI Now
          </button>
          <Badge tone="coral">Voice sheet ships next</Badge>
        </div>
        <div className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-[#0B2545]/60">
          <Wallet size={12} className="text-[#059669]" />
          Orders placed this session: {state.applications.length} · follow-ups open:{' '}
          {state.handoffTickets.filter((t) => t.status !== 'handed_back' && t.status !== 'resolved').length}
        </div>
      </Card>
    </>
  );
}
