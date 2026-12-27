/**
 * Visas — Atlys-style visual destination directory: portrait photo
 * cards (regional imagery + per-country tint), flag-code chips that
 * render on every platform, small-caps TYPE · VALID · FEES meta rows
 * and a "Visa by {date}" processing caption.
 *
 * Clicking a card — or selecting/entering a destination in the hero
 * search widget — navigates to the dedicated full Country Visa Page
 * at /visa/:countrySlug (URL-addressable, refresh-safe).
 */

import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { getCitizenOf, rulesForPassport, saveCitizenOf } from '@/services/visaPolicy';
import { Badge, Card, SectionTitle } from '@/shell/ui';
import type { Country, VisaCategory, VisaRule } from '@/types/ecosystem';
import {
  countryCrop,
  countryTint,
  countrySlug,
  destinationImage,
  validityLabel,
} from '@/data/destinationArt';
import { useMoney } from '@/services/currency';
import { FEATURED_COUNTRIES, featuredRank } from '@/data/featuredCountries';
import { CurrencyPicker } from '@/shell/CurrencyPicker';

/** Cards shown before "Load More" keeps the page scannable at any width. */
const PAGE_SIZE = 13;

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

export function VisasDirectory({
  gateway,
  onApply,
  onNavigateVisa,
}: {
  gateway: ApiGateway;
  onApply: (iso2: string, category: VisaCategory) => void;
  onNavigateVisa: (slug: string) => void;
}) {
  const usd = useMoney();
  const state = useEcosystem(gateway);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<VisaCategory | 'all'>('all');
  const [citizenOf, setCitizenOf] = useState(getCitizenOf());
  const [destinationPick, setDestinationPick] = useState('');
  const [checkVisaError, setCheckVisaError] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [showAll, setShowAll] = useState(false);

  // Keep the passport selector in one place — country pages + wizard reuse it.
  useEffect(() => {
    saveCitizenOf(citizenOf);
  }, [citizenOf]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const byCategory = state.countries.filter((country) => {
      const rules = rulesForPassport(country, citizenOf);
      return category === 'all' || rules.some((r) => r.category === category);
    });
    if (q === '') {
      // Browsing shows the featured list (src/data/featuredCountries.ts) in its
      // configured order; searching always covers every country, so any visa
      // can still be checked even when it is not featured.
      if (showAll) return byCategory;
      return byCategory
        .filter((country) => FEATURED_COUNTRIES.includes(country.iso2))
        .sort((a, b) => featuredRank(a.iso2) - featuredRank(b.iso2));
    }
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
  }, [state.countries, query, category, citizenOf, showAll]);

  // Filters only offer visa types actually obtainable for the selected passport.
  const availableCategories = useMemo(() => {
    const set = new Set<VisaCategory>();
    for (const country of state.countries) {
      for (const rule of rulesForPassport(country, citizenOf)) set.add(rule.category);
    }
    return set;
  }, [state.countries, citizenOf]);

  // Stable option list for the native Destination <select> (memoized so a
  // re-render never rebuilds the DOM the user is interacting with).
  const sortedCountries = useMemo(
    () => [...state.countries].sort((a, b) => a.name.localeCompare(b.name)),
    [state.countries],
  );

  // Active search/filter shows every match; browsing paginates for scanability.
  const filtering = query.trim() !== '' || category !== 'all';
  const visible = filtering ? results : results.slice(0, visibleCount);

  const ruleFor = (country: Country): VisaRule => {
    const rules = rulesForPassport(country, citizenOf);
    const preferred = category !== 'all' ? rules.find((r) => r.category === category) : undefined;
    return preferred ?? rules[0]!;
  };

  const go = (country: Country | undefined) => {
    if (country) {
      setCheckVisaError(null);
      onNavigateVisa(countrySlug(country.name));
    }
  };

  /** Check Visa — never navigate blind: require a real destination selection. */
  const runCheckVisa = () => {
    const picked = state.countries.find((c) => c.iso2 === destinationPick);
    if (picked) {
      go(picked);
      return;
    }
    if (query.trim() !== '' && results.length === 1) {
      go(results[0]);
      return;
    }
    setCheckVisaError('Please select a destination country first');
  };

  return (
    <>
      <Card>
        <SectionTitle
          right={
            <div className="flex items-center gap-1.5">
              <CurrencyPicker />
              <Badge tone="blue">{state.countries.length} destinations</Badge>
            </div>
          }
        >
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
                  if (e.key === 'Enter') go(results[0]);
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
                // Selection is a pure controlled-state change — navigation
                // happens on "Check Visa" (never mid-selection: auto-nav here
                // unmounts the <select> and freezes tools on value="").
                setDestinationPick(e.target.value);
                setCheckVisaError(null);
              }}
              className="w-full bg-transparent font-semibold text-[#0B2545] outline-none"
            >
              <option value="">Select country…</option>
              {sortedCountries.map((c) => (
                <option key={c.iso2} value={c.iso2}>
                  {c.name} ({c.iso2})
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            data-testid="check-visa-btn"
            onClick={runCheckVisa}
            className="rounded-xl border border-[#006CE4]/25 bg-[#006CE4]/10 px-3 py-2 text-[12px] font-bold text-[#006CE4]"
          >
            Check Visa
          </button>
        </div>
        {checkVisaError && (
          <p role="alert" data-testid="check-visa-error" className="mt-1.5 rounded-lg border border-rose-300/60 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-600">
            {checkVisaError}
          </p>
        )}

        <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1">
          {CATEGORY_FILTERS.filter((filter) => filter.id === 'all' || availableCategories.has(filter.id)).map((filter) => (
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
            data-primary-cta="true"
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
            {query || category !== 'all' ? 'Matching Destinations' : showAll ? 'All Destinations' : 'Popular Destinations'}
          </h2>
        </div>
        {/* Responsive destination grid — 2 cols mobile, 3 tablet, 4 on desktop */}
        <div className="grid grid-cols-2 gap-x-2.5 gap-y-3 md:grid-cols-3 xl:grid-cols-4">
          {visible.map((country) => {
            const rule = ruleFor(country);
            const img = destinationImage(country.iso2);
            return (
              <button
                key={country.id}
                type="button"
                data-testid="country-card"
                onClick={() => go(country)}
                className="group text-left"
              >
                <div className="relative aspect-[3/4] max-h-[340px] min-h-[220px] overflow-hidden rounded-[22px] ring-1 ring-white/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_1px_2px_rgba(11,37,69,0.08),0_12px_30px_rgba(11,37,69,0.18)] transition-transform duration-200 group-hover:-translate-y-0.5">
                  <img
                    src={img}
                    alt={`${country.name} — destination highlight`}
                    loading="lazy"
                    width={320}
                    height={420}
                    className="absolute inset-0 h-full w-full bg-[#E3EAF4] object-cover"
                    style={{ objectPosition: countryCrop(country.iso2) }}
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                  {/* per-country tint + readable bottom gradient */}
                  <span className="absolute inset-0" style={{ background: countryTint(country.iso2) }} />

                  {/* flag-code chip (renders on every platform, unlike flag emoji) */}
                  <span className="absolute left-2 top-2 rounded-full bg-white/92 px-2 py-[3px] text-[10px] font-extrabold tracking-wide text-[#0B2545] shadow-sm">
                    {country.iso2}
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
              </button>
            );
          })}
          {results.length === 0 && (
            <div className="col-span-2 rounded-xl border border-dashed border-[#0B2545]/15 px-3 py-6 text-center text-[11px] font-semibold text-[#0B2545]/50 md:col-span-3 xl:col-span-4">
              No destinations match — try another search.
            </div>
          )}
        </div>
        {!filtering && (
          <button
            type="button"
            data-testid="toggle-all-destinations"
            onClick={() => {
              setShowAll((value) => !value);
              setVisibleCount(PAGE_SIZE);
            }}
            className="mt-3 w-full rounded-full border border-white/70 bg-white/70 py-2.5 text-[12px] font-semibold text-[#0B2545] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_6px_18px_rgba(11,37,69,0.10)] backdrop-blur-[22px] backdrop-saturate-150"
          >
            {showAll ? 'Show featured destinations' : `All destinations (${state.countries.length})`}
          </button>
        )}
        {!filtering && showAll && visibleCount < results.length && (
          <button
            type="button"
            data-testid="load-more-destinations"
            onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
            className="mt-2 w-full rounded-full border border-[#0B2545]/12 bg-white/70 py-2.5 text-[12px] font-semibold text-[#0B2545] backdrop-blur-[22px]"
          >
            Load more destinations ({results.length - visibleCount} remaining)
          </button>
        )}
      </div>
    </>
  );
}
