/**
 * Portal 1 — BSS Global Client (stub screen set).
 * Full screens (search hero, wizard, tracker, concierge) come next;
 * this stub proves the shell, the shared-state sync and the privacy
 * rule (no internal "GDS / B2B API / vendor" language on client UI).
 */

import { useState } from 'react';
import { BadgeCheck, CalendarClock, Luggage, MapPin, Plane, Sparkles } from 'lucide-react';
import type { ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { Badge, Card, SectionTitle, StatTile } from '@/shell/ui';

const DESTINATIONS = [
  { iso2: 'AE', flag: '🇦🇪', name: 'UAE', badge: 'Get Visa in 24 Hours' },
  { iso2: 'GB', flag: '🇬🇧', name: 'United Kingdom', badge: '99%+ Approval' },
  { iso2: 'SA', flag: '🇸🇦', name: 'Saudi Arabia', badge: 'Instant e-Visa' },
  { iso2: 'TH', flag: '🇹🇭', name: 'Thailand', badge: 'Get Visa in 24 Hours' },
  { iso2: 'MY', flag: '🇲🇾', name: 'Malaysia', badge: 'Instant ETA' },
  { iso2: 'TR', flag: '🇹🇷', name: 'Türkiye', badge: 'Work Permit Available' },
];

export function ClientPortal({ gateway, activeTab }: { gateway: ApiGateway; activeTab: string }) {
  const state = useEcosystem(gateway);
  const [lastOrder, setLastOrder] = useState<string | null>(null);
  const [lastPass, setLastPass] = useState<string | null>(null);

  const myApplications = state.applications;
  const latest = myApplications[myApplications.length - 1];
  const completedMilestones = latest ? latest.milestones.filter((m) => m.completedAt).length : 0;

  return (
    <>
      <Card>
        <SectionTitle right={<Badge tone="blue">{activeTab}</Badge>}>Unified Search</SectionTitle>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-[#0B2545]/10 bg-[#F4F7FB] px-3 py-2 text-[12px] font-semibold text-[#0B2545]/70">
            <span className="block text-[9px] font-bold uppercase tracking-wide text-[#0B2545]/45">Citizen of</span>
            🇧🇩 Bangladesh
          </div>
          <div className="rounded-xl border border-[#0B2545]/10 bg-[#F4F7FB] px-3 py-2 text-[12px] font-semibold text-[#0B2545]/70">
            <span className="block text-[9px] font-bold uppercase tracking-wide text-[#0B2545]/45">Traveling to</span>
            🇦🇪 United Arab Emirates
          </div>
        </div>
        <div className="mt-2 flex gap-2">
          {['Visas', 'Flights', 'Hotels', 'Visa + Travel Combo'].map((chip) => (
            <span
              key={chip}
              className="rounded-full border border-[#006CE4]/20 bg-[#006CE4]/8 px-2.5 py-1 text-[10px] font-bold text-[#006CE4]"
            >
              {chip}
            </span>
          ))}
        </div>
      </Card>

      <Card>
        <SectionTitle right={<Sparkles size={14} className="text-[#F97316]" />}>Featured Destinations</SectionTitle>
        <div className="grid grid-cols-3 gap-2">
          {DESTINATIONS.map((d) => (
            <div
              key={d.iso2}
              className="flex flex-col items-center gap-1 rounded-xl border border-[#0B2545]/10 bg-white px-2 py-2.5 text-center"
            >
              <span className="text-2xl leading-none">{d.flag}</span>
              <span className="text-[10px] font-bold leading-tight text-[#0B2545]">{d.name}</span>
              <span className="rounded-full bg-[#059669]/10 px-1.5 py-0.5 text-[8px] font-bold leading-tight text-[#059669]">
                {d.badge}
              </span>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <SectionTitle>Zero-Hassle Concierge</SectionTitle>
        <p className="text-[12px] leading-relaxed text-[#0B2545]/70">
          Apply once — we handle flights, accommodation, insurance, itinerary and translations.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            data-testid="client-apply-zero-hassle"
            onClick={() => {
              const app = gateway.submitVisaOrder({
                clientName: 'Demo Traveler',
                applicant: {
                  fullName: 'Demo Traveler',
                  passportNumber: 'BD0000000',
                  nationalityIso2: 'BD',
                  dateOfBirth: '1992-04-14',
                  passportExpiry: '2030-01-01',
                },
                targetIso2: 'AE',
                category: 'e_visa',
                zeroHassle: true,
                itineraryDays: 5,
                translatedDocCount: 2,
              });
              setLastOrder(app.id);
            }}
            className="flex items-center gap-1.5 rounded-full bg-[#006CE4] px-4 py-2 text-[12px] font-bold text-white shadow-[0_8px_20px_rgba(0,108,228,0.35)]"
          >
            <Plane size={14} strokeWidth={2.5} />
            Apply Zero-Hassle Now
          </button>
          <button
            type="button"
            data-testid="client-book-office-pass"
            onClick={() => {
              const consultation = gateway.bookOfficeConsultation({
                clientName: 'Demo Traveler',
                consultantUserId: 'usr-004',
                slotStart: '2026-12-17T11:00:00+06:00',
                slotEnd: '2026-12-17T11:30:00+06:00',
                purpose: 'Zero-Hassle package consultation',
                brief: {
                  budgetUsd: 2200,
                  targetIso2: 'AE',
                  verifiedDocs: ['Passport bio page'],
                  phoneSummary: 'Wants a 6-day Dubai trip in February.',
                },
              });
              setLastPass(consultation.qrPass.passCode);
            }}
            className="flex items-center gap-1.5 rounded-full border border-[#0B2545]/15 bg-white px-4 py-2 text-[12px] font-bold text-[#0B2545]"
          >
            <CalendarClock size={14} strokeWidth={2.5} />
            Book Office QR Pass
          </button>
        </div>
        {(lastOrder || lastPass) && (
          <div className="mt-3 rounded-xl border border-[#059669]/25 bg-[#059669]/8 px-3 py-2 text-[11px] font-semibold text-[#059669]">
            {lastOrder && <div data-testid="client-last-order">Order {lastOrder} confirmed — live across all portals.</div>}
            {lastPass && <div data-testid="client-last-pass">VIP QR Entry Pass {lastPass} issued.</div>}
          </div>
        )}
      </Card>

      <Card>
        <SectionTitle right={<Luggage size={14} className="text-[#006CE4]" />}>My Trips &amp; Visas</SectionTitle>
        <div className="flex gap-2">
          <StatTile label="Applications" value={String(myApplications.length)} />
          <StatTile
            label="Milestones Done"
            value={latest ? `${completedMilestones} / ${latest.milestones.length}` : '0 / 4'}
            accent="#059669"
          />
          <StatTile label="Office Passes" value={String(state.officeConsultations.length)} accent="#F97316" />
        </div>
        {latest && (
          <div className="mt-3">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#0B2545]">
              <MapPin size={12} className="text-[#006CE4]" />
              {latest.id} · {latest.targetCountryName}
              <BadgeCheck size={12} className="text-[#059669]" />
            </div>
            {/* pizza-tracker style progress */}
            <div className="mt-2 flex items-center gap-1">
              {latest.milestones.map((m, i) => (
                <div key={m.key} className="flex flex-1 flex-col items-center gap-1">
                  <div
                    className={`h-2 w-full rounded-full ${i <= completedMilestones ? 'bg-[#059669]' : 'bg-[#0B2545]/12'}`}
                  />
                  <span className="text-[8px] font-semibold leading-tight text-[#0B2545]/60">{m.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>
    </>
  );
}
