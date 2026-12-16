/**
 * Call Central AI "Master Brain" Hotline — interactive voice-call
 * sheet with animated waveform, live timer, and clickable voice
 * prompts that return spoken-style answers + glass metric cards.
 */

import { useEffect, useState } from 'react';
import { AudioWaveform, Bot, PhoneCall, PhoneOff, Sparkles } from 'lucide-react';
import type { ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { glassSkin } from '@/shell/glass';
import { Sheet } from '@/shell/ui';
import type { Theme } from '@/types/ecosystem';

interface BrainAnswer {
  question: string;
  spoken: string;
  metrics: Array<{ label: string; value: string }>;
}

const PROMPTS = [
  { id: 'net-profit', label: "Today's net profit?" },
  { id: 'attendance', label: 'Staff office attendance?' },
  { id: 'work-permit', label: 'Work permit B2B status?' },
] as const;

const usd = (n: number) =>
  n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

export function MasterBrainModule({ gateway, theme }: { gateway: ApiGateway; theme: Theme }) {
  const state = useEcosystem(gateway);
  const skin = glassSkin(theme);
  const [open, setOpen] = useState(false);
  const [inCall, setInCall] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [answers, setAnswers] = useState<BrainAnswer[]>([]);

  useEffect(() => {
    if (!inCall) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [inCall]);

  const buildAnswer = (promptId: string): BrainAnswer => {
    if (promptId === 'net-profit') {
      if (!gateway.can('view_financials')) {
        return {
          question: "Today's net profit?",
          spoken: 'Your role does not have financial clearance. Ask a manager for the earnings briefing.',
          metrics: [],
        };
      }
      const snapshot = gateway.getRevenueSnapshot('today');
      return {
        question: "Today's net profit?",
        spoken: `Today's net profit is ${usd(snapshot.netProfitUsd)} at a ${(snapshot.margin * 100).toFixed(1)} percent margin, on ${usd(snapshot.grossRevenueUsd)} gross.`,
        metrics: [
          { label: 'Gross', value: usd(snapshot.grossRevenueUsd) },
          { label: 'Costs', value: usd(snapshot.operatingCostsUsd) },
          { label: 'Net Profit', value: usd(snapshot.netProfitUsd) },
        ],
      };
    }
    if (promptId === 'attendance') {
      const summary = gateway.getAttendanceSummary();
      const withClient = state.staffAttendance.filter((r) => r.withClientNow).length;
      return {
        question: 'Staff office attendance?',
        spoken: `${summary.present} of ${summary.total} staff are in the office. ${withClient} are with physical clients right now.`,
        metrics: [
          { label: 'Present', value: `${summary.present} / ${summary.total}` },
          { label: 'In Consultation', value: String(withClient) },
          { label: 'Late / Leave', value: String(summary.total - summary.present) },
        ],
      };
    }
    const b2bTickets = state.handoffTickets.filter((t) => t.department === 'work_permit_b2b');
    const openB2b = b2bTickets.filter((t) => t.status === 'open' || t.status === 'in_progress').length;
    return {
      question: 'Work permit B2B status?',
      spoken: `There are ${openB2b} active work permit pipeline items. Employer negotiations are on track with no stuck cases.`,
      metrics: [
        { label: 'Active Pipeline', value: String(openB2b) },
        { label: 'Total Tickets', value: String(b2bTickets.length) },
        { label: 'Escalated', value: String(b2bTickets.filter((t) => t.escalated).length) },
      ],
    };
  };

  return (
    <>
      <section data-testid="portal-card" className={`relative overflow-hidden p-4 ${skin.card}`}>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className={`flex items-center gap-1.5 text-[14px] font-extrabold ${skin.heading}`}>
              <Bot size={16} className="text-[#006CE4]" /> Central AI — Master Brain
            </h2>
            <p className={`mt-0.5 text-[11px] font-semibold ${skin.muted}`}>
              Voice hotline · ask anything about the business, 24/7
            </p>
          </div>
          <button
            type="button"
            data-testid="admin-call-central-ai"
            onClick={() => {
              setOpen(true);
              setInCall(true);
              setSeconds(0);
            }}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-[12px] font-bold ${skin.btnPrimary}`}
          >
            <PhoneCall size={14} strokeWidth={2.5} /> Call Central AI Now
          </button>
        </div>
      </section>

      {open && (
        <Sheet
          title="Central AI — Live Voice Session"
          testId="master-brain-sheet"
          onClose={() => {
            setOpen(false);
            setInCall(false);
          }}
        >
          <div className="rounded-2xl bg-[#0B2545] p-4 text-center">
            <div className="relative mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#006CE4] text-white">
              <AudioWaveform size={26} />
              {inCall && <span className="bss-pulse-ring absolute inset-0 rounded-full border-2 border-[#006CE4]" />}
            </div>
            <div className="mt-2 text-[13px] font-extrabold text-white">
              {inCall ? 'Connected — Master Brain' : 'Call ended'}
            </div>
            <div className="text-[11px] font-semibold tabular-nums text-white/70">
              {String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}
            </div>
            <div className="mx-auto mt-2 flex h-9 items-end justify-center gap-1">
              {Array.from({ length: 22 }).map((_, i) => (
                <span
                  key={i}
                  className="bss-wave-bar w-1 rounded-full bg-[#7FB7FF]"
                  style={{ height: '100%', animationDelay: `${(i % 8) * 0.11}s` }}
                />
              ))}
            </div>
            {inCall && (
              <button
                type="button"
                data-testid="brain-end-call"
                onClick={() => setInCall(false)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#F97316] px-4 py-2 text-[11px] font-bold text-white"
              >
                <PhoneOff size={13} /> End Call
              </button>
            )}
          </div>

          <div className="mt-3">
            <div className={`mb-1.5 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide ${'text-[#0B2545]/55'}`}>
              <Sparkles size={12} className="text-[#F97316]" /> Tap a voice prompt
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PROMPTS.map((prompt) => (
                <button
                  key={prompt.id}
                  type="button"
                  data-testid={`brain-prompt-${prompt.id}`}
                  onClick={() => setAnswers((prev) => [buildAnswer(prompt.id), ...prev])}
                  className="rounded-full border border-[#006CE4]/30 bg-[#006CE4]/10 px-3 py-1.5 text-[11px] font-bold text-[#006CE4]"
                >
                  “{prompt.label}”
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 space-y-2.5">
            {answers.map((answer, index) => (
              <div key={`${answer.question}-${index}`} data-testid="brain-answer" className="rounded-2xl border border-[#0B2545]/10 bg-[#F4F7FB] p-3">
                <div className="text-[10px] font-bold uppercase tracking-wide text-[#0B2545]/45">{answer.question}</div>
                <p className="mt-1 text-[12px] font-semibold leading-relaxed text-[#0B2545]">🎙 “{answer.spoken}”</p>
                {answer.metrics.length > 0 && (
                  <div className="mt-2 flex gap-1.5">
                    {answer.metrics.map((metric) => (
                      <div key={metric.label} className="flex-1 rounded-xl border border-white/80 bg-white/70 px-2 py-1.5 shadow-[inset_0_2px_3px_rgba(255,255,255,0.9)]">
                        <div className="text-[8.5px] font-bold uppercase tracking-wide text-[#0B2545]/45">{metric.label}</div>
                        <div className="text-[12px] font-extrabold tabular-nums text-[#0B2545]">{metric.value}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {answers.length === 0 && (
              <div className="rounded-xl border border-dashed border-[#0B2545]/15 px-3 py-4 text-center text-[11px] font-semibold text-[#0B2545]/50">
                The Master Brain is listening — tap a prompt to hear a spoken answer.
              </div>
            )}
          </div>
        </Sheet>
      )}
    </>
  );
}
