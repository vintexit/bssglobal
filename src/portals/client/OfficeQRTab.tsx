/**
 * Office QR — physical office visit booking that mints an instant
 * scannable VIP QR Entry Pass (consultant, desk #, office location).
 */

import { useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Building2, CalendarClock, Check, QrCode } from 'lucide-react';
import { OFFICE_LOCATION } from '@/data/fixtures';
import type { ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { Badge, Card, SectionTitle } from '@/shell/ui';

const SLOTS = ['10:00', '11:00', '11:30', '14:30', '16:00', '17:00'];

function nextDays(count: number): Array<{ iso: string; label: string }> {
  const days: Array<{ iso: string; label: string }> = [];
  const base = new Date();
  for (let i = 0; i < count; i++) {
    const date = new Date(base);
    date.setDate(base.getDate() + i);
    days.push({
      iso: date.toISOString().slice(0, 10),
      label: date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
    });
  }
  return days;
}

export function OfficeQRTab({ gateway, showToast }: { gateway: ApiGateway; showToast: (message: string) => void }) {
  const state = useEcosystem(gateway);
  const days = useMemo(() => nextDays(5), []);
  const consultants = state.users;

  const [consultantId, setConsultantId] = useState('usr-004');
  const [day, setDay] = useState(days[0]!.iso);
  const [slot, setSlot] = useState(SLOTS[1]!);
  const [purpose, setPurpose] = useState('Zero-Hassle package consultation');

  const mintPass = () => {
    const consultation = gateway.bookOfficeConsultation({
      clientName: 'Demo Traveler',
      consultantUserId: consultantId,
      slotStart: `${day}T${slot}:00+06:00`,
      slotEnd: `${day}T${slot}:00+06:00`.replace(slot, addMinutes(slot, 30)),
      purpose: purpose.trim() || 'In-person consultation',
      brief: {
        budgetUsd: 2200,
        targetIso2: 'AE',
        verifiedDocs: ['Passport bio page'],
        phoneSummary: purpose.trim() || 'General consultation requested via app.',
      },
    });
    showToast(`VIP QR Entry Pass ${consultation.qrPass.passCode} issued.`);
    return consultation;
  };

  const myPasses = [...state.officeConsultations].reverse();

  return (
    <>
      <Card>
        <SectionTitle right={<Badge tone="green">Instant pass</Badge>}>
          <span className="flex items-center gap-1.5">
            <Building2 size={14} className="text-[#0B2545]" /> Book a Desk — VIP Office Visit
          </span>
        </SectionTitle>
        <p className="text-[11px] font-semibold text-[#0B2545]/60">
          Pick a slot and get a scannable QR Entry Pass with your consultant name, desk number and office
          location. Just show it at reception.
        </p>

        <label className="mt-2 block">
          <span className="text-[10px] font-bold uppercase tracking-wide text-[#0B2545]/50">Consultant</span>
          <select
            data-testid="office-consultant"
            value={consultantId}
            onChange={(e) => setConsultantId(e.target.value)}
            className="mt-0.5 w-full rounded-xl border border-[#0B2545]/12 bg-white px-3 py-2 text-[13px] font-semibold text-[#0B2545] outline-none"
          >
            {consultants.map((user) => (
              <option key={user.id} value={user.id}>
                {user.fullName} — {user.role.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        </label>

        <div className="mt-2">
          <span className="text-[10px] font-bold uppercase tracking-wide text-[#0B2545]/50">Date</span>
          <div className="mt-1 flex gap-1.5 overflow-x-auto pb-1">
            {days.map((d) => (
              <button
                key={d.iso}
                type="button"
                data-testid="office-day"
                onClick={() => setDay(d.iso)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[10px] font-bold ${
                  day === d.iso ? 'bg-[#0B2545] text-white' : 'border border-[#0B2545]/12 bg-white text-[#0B2545]/70'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-1">
          <span className="text-[10px] font-bold uppercase tracking-wide text-[#0B2545]/50">Time slot</span>
          <div className="mt-1 grid grid-cols-3 gap-1.5">
            {SLOTS.map((s) => (
              <button
                key={s}
                type="button"
                data-testid="office-slot"
                onClick={() => setSlot(s)}
                className={`rounded-xl border px-2 py-1.5 text-[11px] font-bold ${
                  slot === s
                    ? 'border-[#006CE4] bg-[#006CE4]/10 text-[#006CE4]'
                    : 'border-[#0B2545]/12 bg-white text-[#0B2545]/70'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <label className="mt-2 block">
          <span className="text-[10px] font-bold uppercase tracking-wide text-[#0B2545]/50">Purpose</span>
          <input
            data-testid="office-purpose"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            className="mt-0.5 w-full rounded-xl border border-[#0B2545]/12 bg-white px-3 py-2 text-[13px] font-semibold text-[#0B2545] outline-none"
          />
        </label>

        <button
          type="button"
          data-testid="office-book"
          onClick={mintPass}
          className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-full bg-[#0B2545] py-2.5 text-[12px] font-bold text-white shadow-[0_8px_20px_rgba(11,37,69,0.3)]"
        >
          <QrCode size={14} strokeWidth={2.5} /> Generate VIP QR Entry Pass
        </button>
      </Card>

      {myPasses.map((consultation) => (
        <Card key={consultation.id}>
          <SectionTitle
            right={
              <Badge tone={consultation.checkedInAt ? 'green' : 'blue'}>
                {consultation.checkedInAt ? 'Checked in' : 'Upcoming'}
              </Badge>
            }
          >
            Your QR Entry Pass
          </SectionTitle>
          <div className="flex items-center gap-3">
            <div className="rounded-2xl border-2 border-[#0B2545]/10 bg-white p-2">
              <QRCodeSVG
                value={`bss-global://office-pass/${consultation.qrPass.passCode}`}
                size={96}
                level="M"
                bgColor="#FFFFFF"
                fgColor="#0B2545"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div data-testid="qr-pass-code" className="text-[16px] font-extrabold tracking-wider text-[#0B2545]">
                {consultation.qrPass.passCode}
              </div>
              <div className="mt-1 space-y-0.5 text-[10px] font-semibold text-[#0B2545]/65">
                <div className="flex items-center gap-1">
                  <Check size={10} className="text-[#059669]" />
                  Consultant: {consultation.qrPass.consultantName}
                </div>
                <div className="flex items-center gap-1">
                  <Check size={10} className="text-[#059669]" />
                  Desk: {consultation.qrPass.deskNumber}
                </div>
                <div className="flex items-center gap-1">
                  <Check size={10} className="text-[#059669]" />
                  {consultation.qrPass.officeLocation}
                </div>
                <div className="flex items-center gap-1">
                  <CalendarClock size={10} className="text-[#006CE4]" />
                  {consultation.slotStart.slice(0, 10)} · {consultation.slotStart.slice(11, 16)}
                </div>
              </div>
            </div>
          </div>
          <div className="mt-2 rounded-xl border border-[#059669]/20 bg-[#059669]/8 px-3 py-2 text-[10px] font-semibold text-[#059669]">
            Show this pass at reception — your consultant has been notified and your file is ready at the desk.
          </div>
        </Card>
      ))}

      {myPasses.length === 0 && (
        <Card>
          <div className="rounded-xl border border-dashed border-[#0B2545]/15 px-3 py-6 text-center text-[11px] font-semibold text-[#0B2545]/50">
            No passes yet — book a slot above to mint your first VIP Entry Pass.
            <div className="mt-1 text-[10px] text-[#0B2545]/40">{OFFICE_LOCATION}</div>
          </div>
        </Card>
      )}
    </>
  );
}

function addMinutes(hhmm: string, minutes: number): string {
  const [h = 0, m = 0] = hhmm.split(':').map(Number);
  const total = h * 60 + m + minutes;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}
