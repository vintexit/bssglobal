/**
 * My Trips — pizza-tracker milestone view for active applications.
 */

import { BadgeCheck, Circle, Luggage, MapPin } from 'lucide-react';
import type { ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { Badge, Card, SectionTitle } from '@/shell/ui';
import type { Application } from '@/types/ecosystem';

const usd = (n: number) => `$${n.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;

const STATUS_LABELS: Record<Application['status'], string> = {
  docs_pending: 'Docs Pending',
  docs_verified: 'Docs Verified',
  travel_docs_issued: 'Travel Docs Issued',
  embassy_scheduled: 'Embassy Scheduled',
  visa_approved: 'Visa Approved',
  delivered: 'Delivered',
  rejected: 'Needs Attention',
};

function MilestoneTracker({ application }: { application: Application }) {
  const completedCount = application.milestones.filter((m) => m.completedAt).length;
  return (
    <div className="mt-2">
      <div className="flex items-center gap-1">
        {application.milestones.map((milestone, index) => {
          const done = milestone.completedAt !== null;
          const current = index === completedCount;
          return (
            <div key={milestone.key} className="flex flex-1 flex-col items-center gap-1">
              <div className="flex w-full items-center">
                <div className={`h-1.5 flex-1 rounded-full ${index === 0 ? '' : done ? 'bg-[#059669]' : 'bg-[#0B2545]/12'}`} />
                <span
                  data-testid={done ? 'milestone-done' : current ? 'milestone-current' : 'milestone-upcoming'}
                  className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${
                    done
                      ? 'border-[#059669] bg-[#059669] text-white'
                      : current
                        ? 'bss-shimmer border-[#006CE4] bg-white text-[#006CE4]'
                        : 'border-[#0B2545]/15 bg-white text-[#0B2545]/25'
                  }`}
                >
                  {done ? <BadgeCheck size={11} strokeWidth={3} /> : <Circle size={7} className="fill-current" />}
                </span>
                <div className={`h-1.5 flex-1 rounded-full ${done && index < completedCount - 0 ? 'bg-[#059669]' : 'bg-[#0B2545]/12'}`} />
              </div>
              <span className="text-center text-[7.5px] font-bold leading-tight text-[#0B2545]/55">
                {milestone.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function MyTrips({ gateway }: { gateway: ApiGateway }) {
  const state = useEcosystem(gateway);
  const applications = [...state.applications].reverse();

  return (
    <>
      <Card>
        <SectionTitle right={<Badge tone="blue">{applications.length} files</Badge>}>
          <span className="flex items-center gap-1.5">
            <Luggage size={14} className="text-[#006CE4]" /> My Trips &amp; Visas
          </span>
        </SectionTitle>
        <p className="text-[11px] font-semibold text-[#0B2545]/60">
          Real-time progress on every application — updated live as your concierge works each step.
        </p>
      </Card>

      {applications.map((application) => (
        <Card key={application.id}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <div data-testid="trip-id" className="text-[15px] font-extrabold tracking-tight text-[#0B2545]">
                {application.id}
              </div>
              <div className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-[#0B2545]/60">
                <MapPin size={11} className="text-[#F97316]" />
                {application.targetCountryName} ·{' '}
                {application.category === 'work_employment' ? 'Work & Employment' : (application.category ?? 'combo')}
              </div>
            </div>
            <Badge tone={application.status === 'visa_approved' ? 'green' : application.status === 'rejected' ? 'coral' : 'blue'}>
              {STATUS_LABELS[application.status]}
            </Badge>
          </div>

          <MilestoneTracker application={application} />

          <div className="mt-2.5 flex items-center justify-between rounded-xl border border-[#0B2545]/10 bg-[#F4F7FB] px-3 py-2">
            <div className="text-[10px] font-semibold text-[#0B2545]/60">
              {application.kind === 'combo' ? 'All-inclusive combo' : 'Zero-Hassle visa file'} ·{' '}
              {application.breakdown.lines.length} line items
            </div>
            <div className="text-[13px] font-extrabold tabular-nums text-[#0B2545]">
              {usd(application.breakdown.totalUsd)}
            </div>
          </div>
        </Card>
      ))}
    </>
  );
}
