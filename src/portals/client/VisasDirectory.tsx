/**
 * Visas — Atlys-style visual destination directory: portrait photo
 * cards (regional imagery + per-country tint), flag-code chips that
 * render on every platform, small-caps TYPE · VALID · FEES meta rows
 * and a "Visa by {date}" processing caption — plus the searchable
 * 55+ country selector, category filters, and the working Country
 * Visa Detail Drawer (fee breakdown via feeMath, required docs).
 */

import { useMemo, useState } from 'react';
import { BadgeCheck, FileText, Search, ShieldCheck, Sparkles, Timer } from 'lucide-react';
import type { ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { computeVisaQuote } from '@/services/feeMath';
import { Badge, Card, SectionTitle, Sheet } from '@/shell/ui';
import type { Country, VisaCategory, VisaRule } from '@/types/ecosystem';

const CATEGORY_FILTERS: ReadonlyArray<{ id: VisaCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'e_visa', label: 'e-Visa' },
  { id: 'eta', label: 'ETA' },
  { id: 'tourist', label: 'Tourist' },
  { id: 'business', label: 'Business' },
  { id: 'work_employment', label: 'Work & Employment' },
];

const CATEGORY_LABELS: Record<VisaCategory, string> = {
  e_visa: 'e-Visa',
  eta: 'ETA',
  tourist: 'Tourist',
  business: 'Business',
  work_employment: 'Work & Employment',
};

const usd = (n: number) => `$${n.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;

/** Common search aliases so "UAE", "UK", "USA"… find their countries. */
const SEARCH_ALIASES: Record<string, readonly string[]> = {
  AE: ['uae', 'dubai', 'emirates'],
  GB: ['uk', 'britain', 'england', 'london'],
  US: ['usa', 'america', 'new york'],
  TR: ['turkiye', 'turkey', 'istanbul'],
  KR: ['korea', 'south korea'],
  VN: ['vietnam'],
  CZ: ['czechia', 'czech republic'],
  NL: ['holland', 'netherlands'],
  NZ: ['new zealand'],
  SA: ['saudi', 'jeddah'],
  LK: ['sri lanka'],
  CN: ['china'],
};

export function formatProcessing(hours: number): string {
  if (hours <= 24) return `${hours} Hours`;
  const days = Math.round(hours / 24);
  return `${days} Day${days === 1 ? '' : 's'}`;
}

/** Regional imagery for the Atlys-style destination cards.
 *  europe.jpg (the Paris scene) is reserved for France ONLY — every other
 *  European card draws from the other European scenes so no two leading
 *  destinations recycle the same photo. */
const REGION_IMAGES: Record<string, string> = {
  // British Isles
  GB: 'destinations/uk.jpg',
  IE: 'destinations/uk.jpg',
  // France — the only holder of the Paris scene
  FR: 'destinations/europe.jpg',
  // Central Europe — Bavarian/alpine scene
  DE: 'destinations/germany.jpg',
  CH: 'destinations/germany.jpg',
  AT: 'destinations/germany.jpg',
  PL: 'destinations/germany.jpg',
  CZ: 'destinations/germany.jpg',
  SK: 'destinations/germany.jpg',
  BE: 'destinations/germany.jpg',
  LU: 'destinations/germany.jpg',
  HU: 'destinations/germany.jpg',
  // Mediterranean — Roman/coastal scene
  IT: 'destinations/italy.jpg',
  GR: 'destinations/italy.jpg',
  MT: 'destinations/italy.jpg',
  CY: 'destinations/italy.jpg',
  HR: 'destinations/italy.jpg',
  SI: 'destinations/italy.jpg',
  // Iberian/Balkan — Barcelona scene
  ES: 'destinations/spain.jpg',
  PT: 'destinations/spain.jpg',
  RO: 'destinations/spain.jpg',
  BG: 'destinations/spain.jpg',
  RS: 'destinations/spain.jpg',
  BA: 'destinations/spain.jpg',
  ME: 'destinations/spain.jpg',
  MK: 'destinations/spain.jpg',
  AL: 'destinations/spain.jpg',
  MD: 'destinations/spain.jpg',
  // Northern Europe — canal scene
  NL: 'destinations/netherlands.jpg',
  SE: 'destinations/netherlands.jpg',
  NO: 'destinations/netherlands.jpg',
  DK: 'destinations/netherlands.jpg',
  FI: 'destinations/netherlands.jpg',
  IS: 'destinations/netherlands.jpg',
  EE: 'destinations/netherlands.jpg',
  LV: 'destinations/netherlands.jpg',
  LT: 'destinations/netherlands.jpg',
  UA: 'destinations/netherlands.jpg',
  // Middle East / Caucasus
  TR: 'destinations/middle-east.jpg',
  GE: 'destinations/middle-east.jpg',
  AM: 'destinations/middle-east.jpg',
  AZ: 'destinations/middle-east.jpg',
  AE: 'destinations/middle-east.jpg',
  SA: 'destinations/middle-east.jpg',
  QA: 'destinations/middle-east.jpg',
  KW: 'destinations/middle-east.jpg',
  BH: 'destinations/middle-east.jpg',
  OM: 'destinations/middle-east.jpg',
  JO: 'destinations/middle-east.jpg',
  LB: 'destinations/middle-east.jpg',
  EG: 'destinations/middle-east.jpg',
  // South Asia
  BD: 'destinations/south-asia.jpg',
  IN: 'destinations/south-asia.jpg',
  PK: 'destinations/south-asia.jpg',
  LK: 'destinations/south-asia.jpg',
  NP: 'destinations/south-asia.jpg',
  // Southeast Asia
  MY: 'destinations/southeast-asia.jpg',
  TH: 'destinations/southeast-asia.jpg',
  SG: 'destinations/southeast-asia.jpg',
  ID: 'destinations/southeast-asia.jpg',
  VN: 'destinations/southeast-asia.jpg',
  PH: 'destinations/southeast-asia.jpg',
  KH: 'destinations/southeast-asia.jpg',
  // East Asia
  JP: 'destinations/east-asia.jpg',
  KR: 'destinations/east-asia.jpg',
  CN: 'destinations/east-asia.jpg',
  HK: 'destinations/east-asia.jpg',
  TW: 'destinations/east-asia.jpg',
  // Americas
  US: 'destinations/americas.jpg',
  CA: 'destinations/americas.jpg',
  MX: 'destinations/americas.jpg',
  BR: 'destinations/americas.jpg',
  AR: 'destinations/americas.jpg',
  CL: 'destinations/americas.jpg',
  CO: 'destinations/americas.jpg',
  PE: 'destinations/americas.jpg',
  // Africa
  ZA: 'destinations/africa.jpg',
  KE: 'destinations/africa.jpg',
  MA: 'destinations/africa.jpg',
  NG: 'destinations/africa.jpg',
  // Oceania
  AU: 'destinations/oceania.jpg',
  NZ: 'destinations/oceania.jpg',
};

const FALLBACK_IMAGES = [
  'destinations/germany.jpg',
  'destinations/italy.jpg',
  'destinations/spain.jpg',
  'destinations/netherlands.jpg',
];

/** Deterministic per-country tint so the grid never looks copy-pasted. */
function countryTint(iso2: string): string {
  const hue = (iso2.charCodeAt(0) * 7 + iso2.charCodeAt(1) * 13) % 360;
  return `linear-gradient(180deg, hsla(${hue}, 75%, 52%, 0.42) 0%, hsla(${hue}, 68%, 32%, 0.18) 38%, rgba(5, 10, 22, 0.18) 62%, rgba(5, 10, 22, 0.82) 100%)`;
}

/** Deterministic crop shift — the same source photo reads differently per country. */
function countryCrop(iso2: string): string {
  const positions = ['center 22%', 'center 50%', 'center 78%', 'left 40%', 'right 40%'];
  return positions[(iso2.charCodeAt(0) + iso2.charCodeAt(1)) % positions.length];
}

function validityLabel(days: number): string {
  if (days >= 365) {
    const years = Math.round(days / 365);
    return `${years} YEAR${years === 1 ? '' : 'S'}`;
  }
  return `${days} DAYS`;
}

function visaByDate(hours: number): string {
  const when = new Date(Date.now() + hours * 3600 * 1000);
  return when.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function VisasDirectory({
  gateway,
  onApply,
}: {
  gateway: ApiGateway;
  onApply: (iso2: string, category: VisaCategory) => void;
}) {
  const state = useEcosystem(gateway);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<VisaCategory | 'all'>('all');
  const [citizenOf, setCitizenOf] = useState('BD');
  const [destinationPick, setDestinationPick] = useState('');
  const [detail, setDetail] = useState<{ country: Country; rule: VisaRule } | null>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const byCategory = state.countries.filter(
      (country) => category === 'all' || country.visaRules.some((r) => r.category === category),
    );
    if (q === '') return byCategory;
    // Tier 1 — exact ISO code or exact alias ("uk" → United Kingdom, not Ukraine)
    const exact = byCategory.filter(
      (country) =>
        country.iso2.toLowerCase() === q || (SEARCH_ALIASES[country.iso2] ?? []).includes(q),
    );
    if (exact.length > 0) return exact;
    // Tier 2 — fuzzy name / alias matching
    return byCategory.filter(
      (country) =>
        country.name.toLowerCase().includes(q) ||
        (SEARCH_ALIASES[country.iso2] ?? []).some((alias) => alias.includes(q)),
    );
  }, [state.countries, query, category]);

  const ruleFor = (country: Country): VisaRule => {
    const preferred = category !== 'all' ? country.visaRules.find((r) => r.category === category) : undefined;
    return preferred ?? country.visaRules[0]!;
  };

  const openDetail = (country: Country | undefined) => {
    if (country) setDetail({ country, rule: ruleFor(country) });
  };

  const openFirstResult = () => openDetail(results[0]);

  return (
    <>
      <Card>
        <SectionTitle right={<Badge tone="blue">{state.countries.length} destinations</Badge>}>
          Where to next?
        </SectionTitle>
        <div className="grid grid-cols-2 gap-2">
          <label className="rounded-xl border border-[#0B2545]/10 bg-[#F4F7FB] px-3 py-2 text-[12px] font-semibold text-[#0B2545]/70">
            <span className="block text-[9px] font-bold uppercase tracking-wide text-[#0B2545]/45">Citizen of</span>
            <select
              data-testid="citizen-of"
              value={citizenOf}
              onChange={(e) => setCitizenOf(e.target.value)}
              className="w-full bg-transparent font-semibold text-[#0B2545] outline-none"
            >
              <option value="BD">BD — Bangladesh</option>
              <option value="IN">IN — India</option>
              <option value="PK">PK — Pakistan</option>
              <option value="NP">NP — Nepal</option>
            </select>
          </label>
          <div className="rounded-xl border border-[#0B2545]/10 bg-[#F4F7FB] px-3 py-2">
            <span className="block text-[9px] font-bold uppercase tracking-wide text-[#0B2545]/45">Search</span>
            <div className="flex items-center gap-1.5">
              <Search size={13} className="text-[#0B2545]/45" />
              <input
                data-testid="visas-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') openFirstResult();
                }}
                placeholder="Country name…"
                className="w-full bg-transparent text-[12px] font-semibold text-[#0B2545] outline-none placeholder:text-[#0B2545]/40"
              />
            </div>
          </div>
          <label className="rounded-xl border border-[#0B2545]/10 bg-[#F4F7FB] px-3 py-2 text-[12px] font-semibold text-[#0B2545]/70">
            <span className="block text-[9px] font-bold uppercase tracking-wide text-[#0B2545]/45">Destination</span>
            <select
              data-testid="destination-select"
              value={destinationPick}
              onChange={(e) => {
                setDestinationPick(e.target.value);
                const country = state.countries.find((c) => c.iso2 === e.target.value);
                openDetail(country);
              }}
              className="w-full bg-transparent font-semibold text-[#0B2545] outline-none"
            >
              <option value="">Select country…</option>
              {[...state.countries]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((c) => (
                  <option key={c.iso2} value={c.iso2}>
                    {c.name} ({c.iso2})
                  </option>
                ))}
            </select>
          </label>
          <button
            type="button"
            data-testid="check-visa-btn"
            onClick={openFirstResult}
            className="rounded-xl border border-[#006CE4]/25 bg-[#006CE4]/10 px-3 py-2 text-[12px] font-bold text-[#006CE4]"
          >
            Check Visa
          </button>
        </div>

        <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1">
          {CATEGORY_FILTERS.map((filter) => (
            <button
              key={filter.id}
              type="button"
              data-testid={`category-filter-${filter.id}`}
              onClick={() => setCategory(filter.id)}
              className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                category === filter.id
                  ? 'bg-[#0B2545] text-white'
                  : 'border border-[#0B2545]/12 bg-white text-[#0B2545]/70'
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          data-testid="client-open-wizard"
          onClick={() => onApply('AE', 'e_visa')}
          className="mt-2 w-full rounded-full bg-[#006CE4] py-2.5 text-[12px] font-bold text-white shadow-[0_8px_20px_rgba(0,108,228,0.35)]"
        >
          Start a Zero-Hassle Application
        </button>
      </Card>

      {/* Atlys-style destination cards */}
      <div data-testid="portal-card">
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-[15px] font-extrabold tracking-tight text-[#0B2545]">
            {query || category !== 'all' ? 'Matching Destinations' : 'Popular Destinations'}
          </h2>
          <Sparkles size={15} className="text-[#F97316]" />
        </div>
        <div className="grid grid-cols-2 gap-x-2.5 gap-y-3">
          {results.map((country) => {
            const rule = ruleFor(country);
            const img =
              REGION_IMAGES[country.iso2] ??
              FALLBACK_IMAGES[(country.iso2.charCodeAt(0) + country.iso2.charCodeAt(1)) % FALLBACK_IMAGES.length];
            return (
              <button
                key={country.id}
                type="button"
                data-testid="country-card"
                onClick={() => setDetail({ country, rule })}
                className="group text-left"
              >
                <div className="relative aspect-[3/4] overflow-hidden rounded-[18px] shadow-[0_10px_26px_rgba(11,37,69,0.16)] transition-transform duration-200 group-hover:-translate-y-0.5">
                  <img
                    src={img}
                    alt=""
                    loading="lazy"
                    className="absolute inset-0 h-full w-full object-cover"
                    style={{ objectPosition: countryCrop(country.iso2) }}
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                  {/* per-country tint + readable bottom gradient */}
                  <span className="absolute inset-0" style={{ background: countryTint(country.iso2) }} />

                  {/* flag-code chip (renders on every platform, unlike flag emoji) */}
                  <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-white/92 px-2 py-[3px] text-[10px] font-extrabold tracking-wide text-[#0B2545] shadow-sm">
                    {country.iso2}
                    <span className="text-[8px] font-bold text-[#0B2545]/45">|</span>
                    <span className="text-[8px] font-bold text-[#0B2545]/60">
                      {CATEGORY_LABELS[rule.category].toUpperCase()}
                    </span>
                  </span>

                  {/* country name + TYPE/VALID/FEES meta row */}
                  <div className="absolute inset-x-2 bottom-2">
                    <div className="truncate text-[13px] font-extrabold leading-tight text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.55)]">
                      {country.name}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1 text-[8px] font-bold uppercase tracking-[0.08em] text-white/85">
                      <span>{CATEGORY_LABELS[rule.category].toUpperCase()}</span>
                      <span className="text-white/50">·</span>
                      <span>{validityLabel(rule.validityDays)}</span>
                      <span className="text-white/50">·</span>
                      <span>from {usd(rule.feeUsd)}</span>
                    </div>
                  </div>
                </div>
                {/* processing caption */}
                <div className="mt-1 flex items-center gap-1 px-1 text-[10px] font-semibold text-[#0B2545]/65">
                  <Timer size={11} className="text-[#006CE4]" />
                  Visa by {visaByDate(rule.processingHours)}
                </div>
              </button>
            );
          })}
          {results.length === 0 && (
            <div className="col-span-2 rounded-xl border border-dashed border-[#0B2545]/15 px-3 py-6 text-center text-[11px] font-semibold text-[#0B2545]/50">
              No destinations match — try another search.
            </div>
          )}
        </div>
      </div>

      {/* Country Visa Detail Drawer */}
      {detail && (
        <Sheet
          title={`${detail.country.iso2} · ${detail.country.name}`}
          testId="visa-detail-drawer"
          onClose={() => setDetail(null)}
        >
          <div className="flex flex-wrap gap-1.5">
            {detail.rule.badges.map((badge) => (
              <Badge key={badge} tone="green">
                {badge}
              </Badge>
            ))}
            <Badge tone="blue">{CATEGORY_LABELS[detail.rule.category]}</Badge>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            {[
              { icon: Timer, label: 'Processing', value: formatProcessing(detail.rule.processingHours) },
              { icon: ShieldCheck, label: 'Validity', value: `${detail.rule.validityDays} Days` },
              { icon: BadgeCheck, label: 'Max Stay', value: `${detail.rule.maxStayDays} Days` },
            ].map(({ icon: Icon, label, value }) => (
              <div key={label} className="rounded-xl border border-[#0B2545]/10 bg-[#F4F7FB] px-2.5 py-2">
                <Icon size={13} className="text-[#006CE4]" />
                <div className="mt-1 text-[9px] font-bold uppercase tracking-wide text-[#0B2545]/45">{label}</div>
                <div className="text-[12px] font-extrabold text-[#0B2545]">{value}</div>
              </div>
            ))}
          </div>

          <div className="mt-3">
            <div className="mb-1 text-[11px] font-bold uppercase tracking-wide text-[#0B2545]/55">
              Transparent Fee Breakdown
            </div>
            <div className="rounded-xl border border-[#0B2545]/10 bg-white">
              {(() => {
                const quote = computeVisaQuote({
                  visaFeeUsd: detail.rule.feeUsd,
                  zeroHassle: true,
                  itineraryDays: 5,
                  translatedDocCount: 2,
                });
                return (
                  <>
                    {quote.lines.map((line) => (
                      <div key={line.label} className="flex items-center justify-between border-b border-[#0B2545]/6 px-3 py-1.5 text-[11px]">
                        <span className="font-semibold text-[#0B2545]/75">{line.label}</span>
                        <span className="font-bold tabular-nums text-[#0B2545]">{usd(line.amountUsd)}</span>
                      </div>
                    ))}
                    <div className="flex items-center justify-between px-3 py-2 text-[12px]">
                      <span className="font-extrabold text-[#0B2545]">Zero-Hassle All-Inclusive</span>
                      <span className="font-extrabold tabular-nums text-[#059669]">{usd(quote.totalUsd)}</span>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>

          <div className="mt-3">
            <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#0B2545]/55">
              <FileText size={12} /> Required Documents
            </div>
            <ul className="space-y-1">
              {detail.rule.requiredDocs.map((doc) => (
                <li key={doc} className="flex items-start gap-1.5 text-[11px] font-semibold text-[#0B2545]/75">
                  <BadgeCheck size={13} className="mt-0.5 shrink-0 text-[#059669]" />
                  {doc}
                </li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            data-testid="client-apply-zero-hassle"
            onClick={() => {
              const { country, rule } = detail;
              setDetail(null);
              onApply(country.iso2, rule.category);
            }}
            className="mt-4 w-full rounded-full bg-[#006CE4] py-3 text-[13px] font-bold text-white shadow-[0_8px_20px_rgba(0,108,228,0.35)]"
          >
            Apply Zero-Hassle Now
          </button>
        </Sheet>
      )}
    </>
  );
}
