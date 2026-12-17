/**
 * Calls — live AI customer care center (1,000+ concurrent SIP).
 * Tapping a call opens the live call sheet: streaming transcript,
 * "Listen Live", "Whisper to AI" (RBAC), "Warm Transfer to Me".
 */

import { useEffect, useState } from 'react';
import {
  Headphones,
  Lock,
  Mic,
  PhoneCall,
  PhoneOff,
  Radio,
  Timer,
  UserCheck,
} from 'lucide-react';
import type { ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { glassSkin } from '@/shell/glass';
import { Sheet } from '@/shell/ui';
import type { Theme, VoiceCallLog } from '@/types/ecosystem';

const DEPARTMENT_LABEL: Record<string, string> = {
  work_permit_b2b: 'Work & Employment',
  visa_ops: 'Visa & Travel',
};

function departmentFor(call: VoiceCallLog): { key: string; label: string } {
  const key = /work|permit|employer/i.test(call.topic) ? 'work_permit_b2b' : 'visa_ops';
  return { key, label: DEPARTMENT_LABEL[key]! };
}

const mmss = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

const callWhen = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const who = (call: VoiceCallLog) => call.callerName || call.callerPhone || 'Unknown caller';

export function CallsTab({ gateway, theme }: { gateway: ApiGateway; theme: Theme }) {
  const state = useEcosystem(gateway);
  const skin = glassSkin(theme);
  const telemetry = gateway.getCallTelemetry();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [whisper, setWhisper] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const selected = state.callLogs.find((c) => c.id === selectedId) ?? null;

  // Finished calls, newest first. Anything still ringing stays in Active.
  const history = state.callLogs
    .filter((c) => c.status === 'completed' || c.status === 'failed' || c.status === 'no-answer')
    .sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1));

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2400);
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    <>
      {/* Telemetry bar */}
      <section data-testid="portal-card" className={`p-4 ${skin.card}`}>
        <div className="flex items-center justify-between gap-2">
          <h2 className={`flex items-center gap-1.5 text-[14px] font-extrabold ${skin.heading}`}>
            <Radio size={16} className="text-[#059669]" /> Live AI Call Center
          </h2>
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] font-bold ${skin.chipGreen}`}>
            <span className="h-1.5 w-1.5 rounded-full bg-current" /> SIP swarm healthy
          </span>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {[
            { label: 'Concurrent Calls', value: `${telemetry.activeCalls} / ${telemetry.capacity}` },
            { label: 'Avg Latency', value: `${telemetry.avgLatencyMs}ms` },
            { label: 'Active Cards', value: String(state.callLogs.length) },
          ].map((tile) => (
            <div key={tile.label} className={`px-2.5 py-2 ${skin.panel}`}>
              <div className={`text-[8.5px] font-bold uppercase tracking-wide ${skin.muted}`}>{tile.label}</div>
              <div className={`mt-0.5 text-[13px] font-extrabold tabular-nums ${skin.heading}`}>{tile.value}</div>
            </div>
          ))}
        </div>
        {/* channel fill bar */}
        <div className={`mt-2 h-2 overflow-hidden rounded-full ${skin.isDark ? 'bg-white/10' : 'bg-white/70'}`}>
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#059669] to-[#006CE4]"
            style={{ width: `${(telemetry.activeCalls / telemetry.capacity) * 100}%` }}
          />
        </div>
      </section>

      {/* Active call cards */}
      <section data-testid="portal-card" className={`p-4 ${skin.card}`}>
        <h2 className={`text-[11px] font-bold uppercase tracking-wide ${skin.muted}`}>Active Conversations</h2>
        <div className="mt-2 space-y-2">
          {state.callLogs.map((call) => {
            const dept = departmentFor(call);
            return (
              <button
                key={call.id}
                type="button"
                data-testid="call-card"
                onClick={() => {
                  setSelectedId(call.id);
                  setListening(false);
                  setWhisper('');
                }}
                className={`flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left ${skin.panel} hover:border-[#006CE4]/50`}
              >
                <div className="min-w-0">
                  <div className={`truncate text-[12px] font-bold ${skin.heading}`}>{call.callerName}</div>
                  <div className={`truncate text-[10px] font-semibold ${skin.muted}`}>
                    {call.topic} · {call.callerPhone}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className={`rounded-full px-2 py-0.5 text-[8.5px] font-bold ${dept.key === 'work_permit_b2b' ? skin.chipCoral : skin.chipBlue}`}>
                    {dept.label}
                  </span>
                  <span className={`rounded-full px-2 py-0.5 text-[8.5px] font-bold ${skin.chipGreen}`}>
                    {call.status}
                  </span>
                  <span className={`text-[10px] font-bold tabular-nums ${skin.body}`}>{mmss(call.durationSeconds)}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Call history — every call, who dialled, why, how long, how it ended */}
      <section data-testid="call-history" className={`p-4 ${skin.card}`}>
        <div className="flex items-center justify-between gap-2">
          <h2 className={`text-[11px] font-bold uppercase tracking-wide ${skin.muted}`}>
            Call History
          </h2>
          <span className={`text-[9px] font-bold ${skin.muted}`}>{history.length} records</span>
        </div>
        {history.length === 0 && (
          <p className={`mt-2 text-[11px] ${skin.muted}`}>No finished calls yet.</p>
        )}
        <div className="mt-2 space-y-2">
          {history.map((call) => (
            <div key={call.id} data-testid="call-history-row" className={`px-3 py-2.5 ${skin.panel}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className={`flex items-center gap-1.5 text-[12px] font-bold ${skin.heading}`}>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[8px] font-bold uppercase ${
                        call.direction === 'inbound' ? skin.chipGreen : skin.chipBlue
                      }`}
                    >
                      {call.direction === 'inbound' ? 'Inbound' : 'Outbound'}
                    </span>
                    <span className="truncate">{who(call)}</span>
                  </div>
                  <div className={`mt-0.5 truncate text-[10px] font-semibold ${skin.muted}`}>
                    {call.purpose || call.topic} · agent {call.agentName || call.agentId}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className={`text-[10px] font-bold tabular-nums ${skin.body}`}>
                    {mmss(call.durationSeconds)}
                  </div>
                  <div className={`text-[9px] font-semibold ${skin.muted}`}>{callWhen(call.startedAt)}</div>
                </div>
              </div>

              {call.outcome && (
                <p className={`mt-1 line-clamp-2 text-[10px] leading-snug ${skin.body}`}>
                  Result: {call.outcome}
                </p>
              )}

              <div className="mt-1.5 flex items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-[8.5px] font-bold ${skin.chipGreen}`}>
                  {call.status}
                </span>
                {call.recordingUrl ? (
                  <audio
                    controls
                    preload="none"
                    src={call.recordingUrl}
                    data-testid="call-recording"
                    className="h-7 w-full max-w-[220px]"
                  />
                ) : (
                  <span className={`text-[9px] font-semibold ${skin.muted}`}>Recording pending</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Live call sheet */}
      {selected && (
        <Sheet
          title={`Live Call — ${selected.callerName}`}
          testId="call-sheet"
          onClose={() => setSelectedId(null)}
        >
          <div className="rounded-2xl bg-[#0B2545] p-3.5 text-center">
            <div className="flex items-center justify-center gap-2 text-white">
              <PhoneCall size={15} className="text-[#4ADE9E]" />
              <span className="text-[12px] font-bold">{selected.topic}</span>
              <span className="flex items-center gap-1 text-[10px] font-semibold text-white/70">
                <Timer size={10} /> {mmss(selected.durationSeconds)}
              </span>
            </div>
            <div className="mx-auto mt-2 flex h-8 items-end justify-center gap-1">
              {Array.from({ length: 20 }).map((_, i) => (
                <span
                  key={i}
                  className="bss-wave-bar w-1 rounded-full bg-[#7FB7FF]"
                  style={{ height: '100%', animationDelay: `${(i % 8) * 0.11}s` }}
                />
              ))}
            </div>
          </div>

          {/* Streaming transcript */}
          <div data-testid="call-transcript" className="mt-3 max-h-[26dvh] space-y-1.5 overflow-y-auto rounded-2xl border border-[#0B2545]/10 bg-[#F4F7FB] p-2.5">
            {selected.transcript.map((line, index) => (
              <div
                key={`${line.speaker}-${index}`}
                className={`max-w-[88%] rounded-2xl px-2.5 py-1.5 text-[10.5px] font-semibold leading-relaxed ${
                  line.speaker === 'ai'
                    ? 'rounded-bl-md bg-white text-[#0B2545]'
                    : line.speaker === 'staff'
                      ? 'mx-auto rounded-full bg-[#F97316] text-white'
                      : 'ml-auto rounded-br-md bg-[#006CE4] text-white'
                }`}
              >
                <span className="mr-1 text-[8px] font-bold uppercase opacity-70">{line.speaker}</span>
                {line.text}
              </div>
            ))}
            <div className="bss-shimmer px-2 text-[9px] font-bold text-[#0B2545]/45">● AI is speaking…</div>
          </div>

          {/* Actions (RBAC-gated) */}
          <div className="mt-3 space-y-2">
            <button
              type="button"
              data-testid="call-listen-live"
              onClick={() => setListening((prev) => !prev)}
              className={`flex w-full items-center justify-center gap-1.5 py-2.5 text-[12px] font-bold ${
                listening ? 'rounded-full bg-[#059669] text-white' : skin.btnGhost + ' border border-[#0B2545]/15'
              }`}
            >
              <Headphones size={14} /> {listening ? 'Listening Live…' : 'Listen Live'}
            </button>

            {gateway.can('whisper_to_ai') ? (
              <div className="flex items-center gap-1.5">
                <input
                  data-testid="call-whisper-input"
                  value={whisper}
                  onChange={(e) => setWhisper(e.target.value)}
                  placeholder="Whisper guidance to the AI…"
                  className="flex-1 rounded-full border border-[#0B2545]/15 bg-white px-3.5 py-2 text-[12px] font-semibold text-[#0B2545] outline-none placeholder:text-[#0B2545]/40"
                />
                <button
                  type="button"
                  data-testid="call-whisper"
                  onClick={() => {
                    const text = whisper.trim();
                    if (!text) return;
                    gateway.whisperToCall(selected.id, text);
                    setWhisper('');
                    setNotice('Whispered to AI — injected into the live call.');
                  }}
                  className="flex items-center gap-1 rounded-full bg-[#F97316] px-3.5 py-2 text-[11px] font-bold text-white"
                >
                  <Mic size={12} /> Whisper
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-1.5 rounded-full border border-[#0B2545]/12 bg-[#0B2545]/6 py-2 text-[10px] font-bold text-[#0B2545]/50">
                <Lock size={11} /> Whisper to AI requires manager permissions
              </div>
            )}

            {gateway.can('warm_transfer') ? (
              <button
                type="button"
                data-testid="call-warm-transfer"
                onClick={() => {
                  gateway.warmTransferCall(selected.id);
                  setNotice('Warm transfer started — the call is routing to you.');
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[#0B2545] py-2.5 text-[12px] font-bold text-white"
              >
                <UserCheck size={14} /> Warm Transfer to Me
              </button>
            ) : (
              <div className="flex items-center justify-center gap-1.5 rounded-full border border-[#0B2545]/12 bg-[#0B2545]/6 py-2 text-[10px] font-bold text-[#0B2545]/50">
                <Lock size={11} /> Warm transfer requires manager permissions
              </div>
            )}

            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="flex w-full items-center justify-center gap-1.5 rounded-full border border-[#0B2545]/15 py-2 text-[11px] font-bold text-[#0B2545]/60"
            >
              <PhoneOff size={12} /> Close Call Sheet
            </button>
          </div>

          {notice && (
            <div className="mt-2 rounded-xl bg-[#059669]/12 px-3 py-2 text-center text-[10px] font-bold text-[#059669]">
              {notice}
            </div>
          )}
        </Sheet>
      )}
    </>
  );
}
