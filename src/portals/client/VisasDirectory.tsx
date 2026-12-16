/**
 * Visas — Atlys-style visual destination directory with searchable
 * 55+ country selector, live badges, and a working Country Visa
 * Detail Drawer (processing time, validity, max stay, fee breakdown
 * via feeMath, required docs).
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

export function formatProcessing(hours: number): string {
  if (hours <= 24) return `${hours} Hours`;
  const days = Math.round(hours / 24);
  return `${days} Day${days === 1 ? '' : 's'}`;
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
  const [detail, setDetail] = useState<{ country: Country; rule: VisaRule } | null>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.countries.filter((country) => {
      const matchesQuery = q === '' || country.name.toLowerCase().includes(q) || country.iso2.toLowerCase() === q;
      const matchesCategory = category === 'all' || country.visaRules.some((r) => r.category === category);
      return matchesQuery && matchesCategory;
    });
  }, [state.countries, query, category]);

  const ruleFor = (country: Country): VisaRule => {
    const preferred = category !== 'all' ? country.visaRules.find((r) => r.category === category) : undefined;
    return preferred ?? country.visaRules[0]!;
  };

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
              <option value="BD">🇧🇩 Bangladesh</option>
              <option value="IN">🇮🇳 India</option>
              <option value="PK">🇵🇰 Pakistan</option>
              <option value="NP">🇳🇵 Nepal</option>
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
                placeholder="Country name…"
                className="w-full bg-transparent text-[12px] font-semibold text-[#0B2545] outline-none placeholder:text-[#0B2545]/40"
              />
            </div>
          </div>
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

      <Card>
        <SectionTitle right={<Sparkles size={14} className="text-[#F97316]" />}>Popular Destinations</SectionTitle>
        <div className="grid grid-cols-3 gap-2">
          {results.map((country) => {
            const rule = ruleFor(country);
            return (
              <button
                key={country.id}
                type="button"
                data-testid="country-card"
                onClick={() => setDetail({ country, rule })}
                className="flex flex-col items-center gap-1 rounded-xl border border-[#0B2545]/10 bg-white px-2 py-2.5 text-center transition-transform hover:-translate-y-0.5"
              >
                <span className="text-2xl leading-none">{country.flagEmoji}</span>
                <span className="text-[10px] font-bold leading-tight text-[#0B2545]">{country.name}</span>
                {rule.badges[0] && (
                  <span className="rounded-full bg-[#059669]/10 px-1.5 py-0.5 text-[8px] font-bold leading-tight text-[#059669]">
                    {rule.badges[0]}
                  </span>
                )}
                <span className="text-[9px] font-semibold text-[#0B2545]/55">from {usd(rule.feeUsd)}</span>
              </button>
            );
          })}
          {results.length === 0 && (
            <div className="col-span-3 rounded-xl border border-dashed border-[#0B2545]/15 px-3 py-6 text-center text-[11px] font-semibold text-[#0B2545]/50">
              No destinations match — try another search.
            </div>
          )}
        </div>
      </Card>

      {/* Country Visa Detail Drawer */}
      {detail && (
        <Sheet
          title={`${detail.country.flagEmoji} ${detail.country.name}`}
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
