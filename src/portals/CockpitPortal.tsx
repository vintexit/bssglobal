/**
 * Portal 3 — AI Call & Staff RBAC Cockpit (stub screen set).
 * Proves role-gated actions (Skill Studio, API Gateway tab) and the
 * department-scoped handoff queue that mirrors the SQL RLS policies.
 */

import { ArrowRightLeft, Lock, PhoneCall, QrCode, Server, Wand2 } from 'lucide-react';
import type { ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { Badge, Card, SectionTitle, StatTile } from '@/shell/ui';

export function CockpitPortal({ gateway, activeTab }: { gateway: ApiGateway; activeTab: string }) {
  const state = useEcosystem(gateway);
  const telemetry = gateway.getCallTelemetry();
  const canEditSkills = gateway.can('edit_ai_skills');
  const canViewGateway = gateway.can('view_api_gateway');
  const tickets = gateway.getVisibleHandoffTickets();

  return (
    <>
      <Card>
        <SectionTitle right={<Badge tone="green">{activeTab}</Badge>}>
          <span className="flex items-center gap-1.5">
            <PhoneCall size={14} className="text-[#059669]" />
            Live AI Call Center
          </span>
        </SectionTitle>
        <div className="flex gap-2">
          <StatTile
            label="SIP Telemetry"
            value={`${telemetry.activeCalls} / ${telemetry.capacity}`}
            accent="#006CE4"
          />
          <StatTile label="Latency" value={`${telemetry.avgLatencyMs}ms`} accent="#F97316" />
          <StatTile label="Active Cards" value={String(state.callLogs.length)} accent="#0B2545" />
        </div>
        <div className="mt-3 space-y-2">
          {state.callLogs.map((call) => (
            <div
              key={call.id}
              data-testid="call-card"
              className="flex items-center justify-between gap-2 rounded-xl border border-[#0B2545]/10 bg-[#F4F7FB] px-3 py-2"
            >
              <div className="min-w-0">
                <div className="truncate text-[12px] font-bold text-[#0B2545]">{call.callerName}</div>
                <div className="truncate text-[10px] font-semibold text-[#0B2545]/55">{call.topic}</div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Badge tone="green">{call.status}</Badge>
                <span className="text-[10px] font-bold tabular-nums text-[#0B2545]/55">
                  {Math.floor(call.durationSeconds / 60)}:{String(call.durationSeconds % 60).padStart(2, '0')}
                </span>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <SectionTitle right={<Wand2 size={14} className="text-[#F97316]" />}>AI Skill &amp; Brain Studio</SectionTitle>
        <div className="space-y-1.5">
          {state.voiceAgents.map((agent) => (
            <div
              key={agent.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-[#0B2545]/10 bg-white px-3 py-2"
            >
              <div>
                <div className="text-[12px] font-bold text-[#0B2545]">{agent.codename}</div>
                <div className="text-[10px] font-semibold text-[#0B2545]/55">{agent.specialty}</div>
              </div>
              <Badge tone={agent.status === 'live' ? 'green' : 'coral'}>{agent.status}</Badge>
            </div>
          ))}
        </div>
        <button
          type="button"
          data-testid="edit-ai-skills"
          disabled={!canEditSkills}
          className={`mt-3 flex items-center gap-1.5 rounded-full px-4 py-2 text-[12px] font-bold ${
            canEditSkills
              ? 'bg-[#006CE4] text-white shadow-[0_8px_20px_rgba(0,108,228,0.35)]'
              : 'cursor-not-allowed border border-[#0B2545]/12 bg-[#0B2545]/6 text-[#0B2545]/40'
          }`}
        >
          {canEditSkills ? <Wand2 size={14} strokeWidth={2.5} /> : <Lock size={14} strokeWidth={2.5} />}
          {canEditSkills ? 'Add Skill / Configure Brain' : 'Skill editing locked for your role'}
        </button>
      </Card>

      <Card>
        <SectionTitle
          right={
            <Badge tone="navy">
              {gateway.can('view_all_handoffs') ? 'all departments' : 'your department only'}
            </Badge>
          }
        >
          <span className="flex items-center gap-1.5">
            <ArrowRightLeft size={14} className="text-[#006CE4]" />
            AI-to-Human Handoffs
          </span>
        </SectionTitle>
        <div className="space-y-2">
          {tickets.map((ticket) => (
            <div
              key={ticket.id}
              data-testid="handoff-ticket"
              className="rounded-xl border border-[#0B2545]/10 bg-[#F4F7FB] px-3 py-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 text-[11px] font-semibold leading-snug text-[#0B2545]">{ticket.summary}</div>
                {ticket.escalated && <Badge tone="coral">stuck</Badge>}
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <Badge tone="navy">{ticket.department}</Badge>
                <Badge tone="blue">{ticket.status}</Badge>
                <button
                  type="button"
                  data-testid="resolve-handoff"
                  onClick={() => gateway.resolveHandoffTicket(ticket.id, 'Resolved & logged by staff — handing back to AI.')}
                  className="ml-auto rounded-full border border-[#059669]/30 bg-[#059669]/10 px-2.5 py-1 text-[10px] font-bold text-[#059669]"
                >
                  Resolve, Log Notes &amp; Hand Back to AI
                </button>
              </div>
            </div>
          ))}
          {tickets.length === 0 && (
            <div className="rounded-xl border border-dashed border-[#0B2545]/15 px-3 py-4 text-center text-[11px] font-semibold text-[#0B2545]/50">
              No handoffs visible for your department.
            </div>
          )}
        </div>
      </Card>

      <Card>
        <SectionTitle right={<QrCode size={14} className="text-[#0B2545]" />}>Office Check-In Desk</SectionTitle>
        <div className="space-y-2">
          {state.officeConsultations.map((consultation) => (
            <div
              key={consultation.id}
              data-testid="desk-appointment"
              className="flex items-center justify-between gap-2 rounded-xl border border-[#0B2545]/10 bg-white px-3 py-2"
            >
              <div className="min-w-0">
                <div className="truncate text-[12px] font-bold text-[#0B2545]">{consultation.clientName}</div>
                <div className="truncate text-[10px] font-semibold text-[#0B2545]/55">
                  {consultation.consultantName} · {consultation.qrPass.deskNumber} ·{' '}
                  {consultation.slotStart.slice(11, 16)}
                </div>
              </div>
              <code className="shrink-0 rounded-md bg-[#0B2545] px-2 py-1 text-[10px] font-bold text-white">
                {consultation.qrPass.passCode}
              </code>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <SectionTitle right={<Server size={14} className="text-[#0B2545]" />}>Backend &amp; API Gateway</SectionTitle>
        {canViewGateway ? (
          <div className="space-y-1">
            {[
              'Supabase PostgreSQL + pgvector RAG',
              'Twilio / Telnyx SIP · LiveKit · ElevenLabs · Deepgram · LLM',
              'Amadeus / Duffel · Allianz · SSLCommerz / Stripe · WhatsApp',
            ].map((row) => (
              <div
                key={row}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#0B2545]/10 bg-[#F4F7FB] px-2.5 py-1.5 text-[10px] font-semibold text-[#0B2545]/75"
              >
                <span className="truncate">{row}</span>
                <Badge tone="coral">stubbed</Badge>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-xl border border-[#0B2545]/12 bg-[#0B2545]/6 px-3 py-3 text-[11px] font-semibold text-[#0B2545]/60">
            <Lock size={13} />
            API Gateway tab is Super Admin exclusive (<code>view_api_gateway</code>).
          </div>
        )}
      </Card>
    </>
  );
}
