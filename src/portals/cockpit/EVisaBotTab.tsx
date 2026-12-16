/**
 * EVisaBotTab — Module B autonomous e-Visa browser agent console for
 * /cockpit (and embedded in /admin). Launches a scripted headless session
 * with live log + viewport preview, pauses at the payment/submission gate
 * for 1-click officer approval, then auto-polls status and delivers the
 * approved e-Visa PDF to the client account + WhatsApp.
 * Worker: FastAPI /evisa-bot (Playwright); frontend drives via apiGateway.
 */

import { useEffect, useRef, useState } from 'react';
import type { ApiGateway } from '@/services/apiGateway';
import type { EVisaBotSession } from '@/types/ecosystem';

const STEP_TICK_MS = 1100;

export default function EVisaBotTab({ gateway }: { gateway: ApiGateway }) {
  const [sessions, setSessions] = useState<readonly EVisaBotSession[]>(() => gateway.getState().evisaSessions);
  const [iso2, setIso2] = useState('AE');
  const [applicant, setApplicant] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);
  const timers = useRef<Record<string, number>>({});

  useEffect(() => {
    return () => {
      for (const t of Object.values(timers.current)) window.clearInterval(t);
    };
  }, []);

  const sync = () => setSessions(gateway.getState().evisaSessions);

  const runUntilGate = (id: string) => {
    window.clearInterval(timers.current[id]);
    timers.current[id] = window.setInterval(() => {
      const s = gateway.getState().evisaSessions.find((x) => x.id === id);
      if (!s || s.status !== 'running') {
        window.clearInterval(timers.current[id]);
        sync();
        return;
      }
      gateway.advanceEVisaSession(id);
      sync();
    }, STEP_TICK_MS);
  };

  const launch = () => {
    const s = gateway.launchEVisaSession(iso2, applicant.trim() || 'Demo Traveler');
    setActiveId(s.id);
    sync();
    runUntilGate(s.id);
  };

  const active = sessions.find((s) => s.id === activeId) ?? sessions[sessions.length - 1];

  return (
    <div className="space-y-4" data-testid="evisa-bot-tab">
      <section className="rounded-3xl border border-white/12 bg-white/[0.05] p-4">
        <h3 className="text-[15px] font-semibold text-white">Autonomous e-Visa Browser Agent</h3>
        <p className="mt-0.5 text-[11.5px] text-white/55">
          Headless browser worker auto-fills the government form + uploads assets. It pauses at payment for your 1-click approval — or run fully autonomous.
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="text-[10px] text-white/60">
            Destination
            <select value={iso2} onChange={(e) => setIso2(e.target.value)} data-testid="evisa-country" className="mt-1 h-11 rounded-xl border border-white/12 bg-white/8 px-2 text-[14px] text-white outline-none">
              <option value="AE">United Arab Emirates</option>
              <option value="TR">Türkiye</option>
              <option value="IN">India</option>
              <option value="MY">Malaysia</option>
              <option value="AU">Australia (ETA)</option>
              <option value="GB">United Kingdom (ETA)</option>
            </select>
          </label>
          <label className="flex-1 text-[10px] text-white/60">
            Applicant
            <input value={applicant} onChange={(e) => setApplicant(e.target.value)} placeholder="Applicant full name" data-testid="evisa-applicant" className="mt-1 h-11 w-full rounded-xl border border-white/12 bg-white/8 px-3 text-[15px] text-white placeholder:text-white/35 outline-none" />
          </label>
          <button type="button" data-testid="evisa-launch" onClick={launch} className="h-11 rounded-xl bg-[#7C5CFF] px-4 text-[13px] font-semibold text-white">
            Launch bot session
          </button>
        </div>
      </section>

      <div className="grid gap-3 lg:grid-cols-[1.15fr_1fr]">
        {/* Live log */}
        <section className="rounded-3xl border border-white/12 bg-white/[0.05] p-4">
          <h4 className="text-[13px] font-semibold text-white">Live session log</h4>
          <div className="mt-2 max-h-[340px] space-y-1.5 overflow-y-auto rounded-2xl border border-white/10 bg-black/25 p-3" data-testid="evisa-log">
            {(active?.steps ?? []).map((step, i) => (
              <p key={`${step.at}-${i}`} className="text-[11px] leading-relaxed text-white/75">
                <span className="text-white/40">[{new Date(step.at).toLocaleTimeString()}]</span>{' '}
                <span className="font-semibold text-white">{step.label}</span> — {step.detail}
              </p>
            ))}
            {(!active || active.steps.length === 0) && <p className="text-[11px] text-white/40">No sessions yet — launch the bot to watch it work.</p>}
          </div>
          {active && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className={`rounded-md border px-2 py-1 text-[11px] font-semibold ${active.status === 'delivered' ? 'border-emerald-400/30 bg-emerald-500/12 text-emerald-200' : active.status === 'awaiting_approval' ? 'border-amber-400/30 bg-amber-500/12 text-amber-200' : 'border-sky-400/30 bg-sky-500/12 text-sky-200'}`} data-testid="evisa-status">
                Status: {active.status.replace('_', ' ')}
              </span>
              {active.status === 'awaiting_approval' && (
                <button
                  type="button"
                  data-testid="evisa-approve"
                  onClick={() => {
                    gateway.approveEVisaSession(active.id);
                    sync();
                    window.setTimeout(() => {
                      gateway.pollEVisaStatus(active.id);
                      sync();
                    }, 1200);
                  }}
                  className="rounded-xl bg-emerald-500 px-3.5 py-2 text-[12px] font-semibold text-white"
                >
                  ✓ Officer approve & submit
                </button>
              )}
              {active.status === 'polling' && (
                <button
                  type="button"
                  data-testid="evisa-poll"
                  onClick={() => {
                    gateway.pollEVisaStatus(active.id);
                    sync();
                  }}
                  className="rounded-xl border border-white/15 bg-white/8 px-3.5 py-2 text-[12px] font-semibold text-white"
                >
                  Poll status now
                </button>
              )}
              {active.status === 'delivered' && (
                <span className="rounded-xl border border-emerald-400/30 bg-emerald-500/12 px-3 py-2 text-[11.5px] font-semibold text-emerald-200" data-testid="evisa-delivered">
                  Approved e-Visa PDF delivered to client account + WhatsApp
                </span>
              )}
            </div>
          )}
        </section>

        {/* Viewport preview */}
        <section className="rounded-3xl border border-white/12 bg-white/[0.05] p-4">
          <h4 className="text-[13px] font-semibold text-white">Browser viewport</h4>
          <div className="mt-2 overflow-hidden rounded-2xl border border-white/12 bg-[#F4F6FA]">
            <div className="flex items-center gap-1.5 border-b border-black/10 bg-[#E4E9F2] px-3 py-2">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              <span className="ml-2 truncate rounded-md bg-white/70 px-2 py-0.5 text-[9.5px] text-slate-600">visa.gov.example/application</span>
            </div>
            <div className="grid h-[300px] place-items-center p-4 text-center" data-testid="evisa-viewport">
              <div>
                <p className="text-[13px] font-semibold text-slate-700">{active?.viewportCaption ?? 'Idle — launch a session'}</p>
                <p className="mt-1 text-[10.5px] text-slate-500">
                  {active ? `${active.applicantName} · ${active.countryName}` : 'Secure headless browser · assets auto-uploaded'}
                </p>
              </div>
            </div>
          </div>
          <p className="mt-2 text-[10px] text-white/45">
            Demo preview simulates the worker viewport. Wire FastAPI <code>/evisa-bot/sessions</code> + Playwright screenshots for pixel-live frames.
          </p>
        </section>
      </div>
    </div>
  );
}
