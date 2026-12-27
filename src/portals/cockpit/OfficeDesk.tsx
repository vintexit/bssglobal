/**
 * Office Desk — today's physical consultations, "Scan Client QR
 * Pass" check-in simulator, and the 30-Second Pre-Meeting AI Brief.
 */

import { useEffect, useState } from 'react';
import { BadgeCheck, CalendarClock, ClipboardCheck, QrCode, ScanLine, UserCheck } from 'lucide-react';
import type { ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { glassSkin } from '@/shell/glass';
import type { Theme } from '@/types/ecosystem';

export function OfficeDesk({ gateway, theme }: { gateway: ApiGateway; theme: Theme }) {
  const state = useEcosystem(gateway);
  const skin = glassSkin(theme);
  const [passCode, setPassCode] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(state.officeConsultations[0]?.id ?? null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2600);
    return () => clearTimeout(timer);
  }, [notice]);

  const selected = state.officeConsultations.find((c) => c.id === selectedId) ?? null;
  const nextPending = state.officeConsultations.find((c) => !c.checkedInAt);

  const simulateScan = () => {
    if (!nextPending) return;
    setPassCode(nextPending.qrPass.passCode);
    setSelectedId(nextPending.id);
    setError(null);
    setNotice(`Camera scanned pass ${nextPending.qrPass.passCode}.`);
  };

  const checkIn = () => {
    const targetId = selectedId ?? nextPending?.id;
    if (!targetId) return;
    try {
      const updated = gateway.checkInConsultation(targetId, passCode);
      setError(null);
      setNotice(`${updated.clientName} checked in — brief is ready.`);
      setPassCode('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check-in failed');
    }
  };

  return (
    <>
      <section data-testid="portal-card" className={`p-4 ${skin.card}`}>
        <h2 className={`flex items-center gap-1.5 text-[15px] font-extrabold ${skin.heading}`}>
          <QrCode size={16} className="text-[#006CE4]" /> In-Person Consultation Desk
        </h2>
        <p className={`mt-0.5 text-[11px] font-semibold ${skin.muted}`}>
          Today&apos;s physical office appointments · scan a client QR Entry Pass to check them in.
        </p>

        {/* QR check-in simulator */}
        <div className={`mt-2.5 rounded-2xl p-3 ${skin.panel}`}>
          <div className={`flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide ${skin.muted}`}>
            <ScanLine size={12} className="text-[#F97316]" /> Scan Client QR Pass
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <input
              data-testid="desk-pass-input"
              value={passCode}
              onChange={(e) => setPassCode(e.target.value)}
              placeholder="BSS-QR…"
              className={`flex-1 px-3 py-2 text-[12px] font-semibold ${skin.input}`}
            />
            <button
              type="button"
              data-testid="desk-simulate-scan"
              onClick={simulateScan}
              className={`min-h-11 px-3 text-[11px] font-bold ${skin.btnGhost}`}
            >
              Simulate Scan
            </button>
            <button
              type="button"
              data-testid="desk-check-in"
              onClick={checkIn}
              className={`min-h-11 px-3.5 text-[10.5px] font-bold ${skin.btnPrimary}`}
            >
              Check In
            </button>
          </div>
          {error && (
            <div data-testid="desk-checkin-error" className={`mt-1.5 rounded-xl px-3 py-1.5 text-[11px] font-bold ${skin.chipCoral}`}>
              {error}
            </div>
          )}
        </div>
      </section>

      {/* Appointments */}
      <section data-testid="portal-card" className={`p-4 ${skin.card}`}>
        <h2 className={`text-[12px] font-bold uppercase tracking-wide ${skin.muted}`}>Today&apos;s Appointments</h2>
        <div className="mt-2 space-y-2">
          {state.officeConsultations.map((consultation) => (
            <button
              key={consultation.id}
              type="button"
              data-testid="desk-appointment"
              onClick={() => setSelectedId(consultation.id)}
              className={`flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left ${
                consultation.id === selectedId ? `${skin.panel} border border-[#006CE4]/50` : skin.panel
              }`}
            >
              <div className="min-w-0">
                <div className={`truncate text-[11.5px] font-bold ${skin.heading}`}>{consultation.clientName}</div>
                <div className={`truncate text-[9px] font-semibold ${skin.muted}`}>
                  {consultation.consultantName} · {consultation.qrPass.deskNumber} ·{' '}
                  {consultation.slotStart.slice(11, 16)}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <code className={`rounded-md px-2 py-1 text-[9px] font-bold ${skin.chipNavy}`}>
                  {consultation.qrPass.passCode}
                </code>
                {consultation.checkedInAt ? (
                  <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[8px] font-bold ${skin.chipGreen}`}>
                    <UserCheck size={9} /> checked in
                  </span>
                ) : (
                  <CalendarClock size={12} className={skin.muted} />
                )}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 30-Second Pre-Meeting AI Briefing */}
      {selected && (
        <section data-testid="pre-meeting-brief" className={`p-4 ${skin.card}`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className={`flex items-center gap-1.5 text-[13px] font-extrabold ${skin.heading}`}>
              <ClipboardCheck size={15} className="text-[#059669]" /> 30-Second Pre-Meeting AI Brief
            </h2>
            <span className={`rounded-full px-2 py-0.5 text-[8.5px] font-bold ${skin.chipGreen}`}>
              {selected.clientName}
            </span>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <div className={`px-2.5 py-2 ${skin.panel}`}>
              <div className={`text-[8.5px] font-bold uppercase tracking-wide ${skin.muted}`}>Client Budget</div>
              <div className={`text-[13px] font-extrabold tabular-nums ${skin.heading}`}>
                ${selected.preMeetingBrief.budgetUsd.toLocaleString()}
              </div>
            </div>
            <div className={`px-2.5 py-2 ${skin.panel}`}>
              <div className={`text-[8.5px] font-bold uppercase tracking-wide ${skin.muted}`}>Target Country</div>
              <div className={`text-[13px] font-extrabold ${skin.heading}`}>{selected.preMeetingBrief.targetIso2}</div>
            </div>
          </div>
          <div className={`mt-2 rounded-2xl px-3 py-2 ${skin.panel}`}>
            <div className={`text-[8.5px] font-bold uppercase tracking-wide ${skin.muted}`}>
              <BadgeCheck size={9} className="mr-1 inline text-[#059669]" />
              Auto-Verified Docs
            </div>
            <div className={`mt-1 flex flex-wrap gap-1 ${skin.body}`}>
              {selected.preMeetingBrief.verifiedDocs.map((doc) => (
                <span key={doc} className={`rounded-full px-2 py-0.5 text-[8.5px] font-bold ${skin.chipGreen}`}>
                  {doc}
                </span>
              ))}
            </div>
          </div>
          <div className={`mt-2 rounded-2xl px-3 py-2 ${skin.panel}`}>
            <div className={`text-[8.5px] font-bold uppercase tracking-wide ${skin.muted}`}>Phone Summary</div>
            <p className={`mt-0.5 text-[11px] font-semibold leading-relaxed ${skin.body}`}>
              🎙 “{selected.preMeetingBrief.phoneSummary}”
            </p>
          </div>
          <div className={`mt-2 text-[9px] font-semibold ${skin.muted}`}>
            Purpose: {selected.purpose} · Pass issued {selected.qrPass.issuedAt.slice(0, 10)}
          </div>
        </section>
      )}

      {notice && (
        <div data-testid="desk-notice" className="rounded-xl bg-[#059669]/12 px-3 py-2 text-center text-[11px] font-bold text-[#059669]">
          {notice}
        </div>
      )}
    </>
  );
}
