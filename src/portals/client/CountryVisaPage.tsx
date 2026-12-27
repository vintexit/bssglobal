/**
 * Country visa page — /visa/:countrySlug
 *
 * Built from src/data/visaCategories.ts: the authority's own category names
 * and codes, the government fee with the page it was read on and the date, our
 * service fee as a separate line, then documents and steps for that exact
 * category. Where a fee has not been read on the authority's page it says so
 * and links out; nothing is invented.
 */

import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, BadgeCheck, CircleDollarSign, FileCheck2, Info, ListChecks, ShieldCheck, Stamp } from 'lucide-react';
import type { ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { getCitizenOf, rulesForPassport } from '@/services/visaPolicy';
import type { VisaCategory } from '@/types/ecosystem';
import { PENDING_CATALOGUES, VISA_CATEGORIES, FX, toUsd, type VisaCategoryEntry } from '@/data/visaCategories';
import { countryCrop, countryTint, destinationImage } from '@/data/destinationArt';

const PURPOSE_LABEL: Record<VisaCategoryEntry['purpose'], string> = {
  tourist: 'Tourist', business: 'Business', work: 'Work', study: 'Study', family: 'Family',
};

const PURPOSE_TO_RULE: Record<VisaCategoryEntry['purpose'], VisaCategory> = {
  tourist: 'tourist', business: 'business', work: 'work_employment', study: 'tourist', family: 'tourist',
};

const money = (amount: number, currency: string) =>
  `${currency} ${amount.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;

const usd = (value: number) =>
  `$${value.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;

export function CountryVisaPage({
  gateway,
  iso2,
  onApply,
  onBack,
}: {
  gateway: ApiGateway;
  iso2: string;
  onApply: (iso2: string, category: VisaCategory) => void;
  onBack: () => void;
}) {
  const state = useEcosystem(gateway);
  const country = state.countries.find((c) => c.iso2 === iso2);
  const citizenOf = getCitizenOf();
  const catalogue = VISA_CATEGORIES[iso2];
  const pending = PENDING_CATALOGUES[iso2];
  const [selected, setSelected] = useState(0);

  const serviceFeeFor = useMemo(() => {
    if (!country) return null;
    const rules = rulesForPassport(country, citizenOf);
    if (!rules.length) return null;
    return Math.min(...rules.map((r) => r.feeUsd));
  }, [country, citizenOf]);

  if (!country) {
    return (
      <div data-testid="country-visa-page" className="rounded-[18px] border border-[#0B2545]/10 bg-white p-6 text-center">
        <h2 className="text-[15px] font-extrabold text-[#0B2545]">Destination not found</h2>
        <button type="button" data-testid="visa-back" onClick={onBack} className="mt-3 rounded-full bg-[#006CE4] px-6 py-2.5 text-[12px] font-bold text-white">
          Browse all destinations
        </button>
      </div>
    );
  }

  const entry = catalogue?.categories[selected];
  const govUsd = entry?.govFee ? toUsd(entry.govFee.amount, entry.govFee.currency) : null;
  const totalUsd = govUsd !== null && serviceFeeFor !== null ? govUsd + serviceFeeFor : null;

  return (
    <div data-testid="country-visa-page" className="space-y-3">
      <button
        type="button"
        data-testid="visa-back"
        onClick={onBack}
        className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#0B2545]/70"
      >
        <ArrowLeft size={14} /> All destinations
      </button>

      {/* hero */}
      <section data-testid="visa-hero" className="relative overflow-hidden rounded-[24px] bg-[#0B2545] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_16px_38px_rgba(11,37,69,0.3)]">
        <img
          src={destinationImage(country.iso2)}
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-45"
          style={{ objectPosition: countryCrop(country.iso2) }}
          onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
        />
        <span className="absolute inset-0" style={{ background: countryTint(country.iso2) }} />
        <div className="relative px-4 pb-4 pt-4">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-white/65">{country.iso2} · {PURPOSE_LABEL[entry?.purpose ?? 'tourist']}</p>
          <h1 className="mt-1 text-[22px] font-extrabold leading-tight tracking-tight">{country.name}</h1>
          <p className="mt-1 max-w-[17rem] text-[12px] font-medium leading-relaxed text-white/75">
            {catalogue?.categories.length ?? pending?.categories.length ?? 0} visa categories, the government fee for each,
            and what the file needs.
          </p>
          {catalogue?.verifiedOn && (
            <span className="mt-2.5 inline-flex items-center gap-1 rounded-full bg-white/14 px-2.5 py-1 text-[10px] font-bold text-white ring-1 ring-white/25">
              <BadgeCheck size={11} /> Government fees read on {catalogue.verifiedOn}
            </span>
          )}
        </div>
      </section>

      {/* categories */}
      <div data-testid="visa-category-tabs" className="space-y-1.5">
        {(catalogue?.categories ?? []).map((c, index) => {
          const active = index === selected;
          return (
            <button
              key={c.code}
              type="button"
              data-testid={`visa-category-tab-${c.code}`}
              onClick={() => setSelected(index)}
              className={`flex w-full items-center justify-between gap-2 rounded-[16px] border px-3 py-2.5 text-left ${
                active
                  ? 'border-[#006CE4]/35 bg-[#006CE4]/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]'
                  : 'border-white/70 bg-white/70 backdrop-blur-[18px]'
              }`}
            >
              <span className="min-w-0">
                <span className="block truncate text-[12.5px] font-extrabold text-[#0B2545]">{c.name}</span>
                <span className="mt-0.5 block text-[10.5px] font-semibold text-[#0B2545]/60">
                  {PURPOSE_LABEL[c.purpose]} · {c.route === 'electronic' ? 'Electronic' : 'Sticker at the mission'}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-[12.5px] font-extrabold tabular-nums text-[#0B2545]">
                  {c.govFee ? money(c.govFee.amount, c.govFee.currency) : 'Verify'}
                </span>
                <span className="block text-[9.5px] font-bold uppercase tracking-wide text-[#0B2545]/45">govt fee</span>
              </span>
            </button>
          );
        })}
        {!catalogue && pending && (
          <div className="space-y-1.5">
            {pending.categories.map((c) => (
              <a
                key={c.code}
                data-testid={`visa-category-tab-${c.code}`}
                href={c.url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between gap-2 rounded-[16px] border border-white/70 bg-white/70 px-3 py-2.5 backdrop-blur-[18px]"
              >
                <span className="min-w-0">
                  <span className="block truncate text-[12.5px] font-extrabold text-[#0B2545]">{c.name}</span>
                  <span className="mt-0.5 block text-[10.5px] font-semibold text-[#0B2545]/60">
                    {PURPOSE_LABEL[c.purpose]} · fee not verified yet
                  </span>
                </span>
                <span className="shrink-0 text-[10.5px] font-bold text-[#006CE4]">Official page</span>
              </a>
            ))}
          </div>
        )}
      </div>

      {/* fee breakdown for the selected category */}
      {entry && (
        <section data-testid="visa-fee-breakdown" className="rounded-[20px] border border-white/70 bg-white/75 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_14px_34px_rgba(11,37,69,0.1)] backdrop-blur-[22px]">
          <h2 className="flex items-center gap-1.5 text-[13px] font-extrabold text-[#0B2545]">
            <CircleDollarSign size={15} className="text-[#059669]" /> What it costs
          </h2>

          <div className="mt-2.5 space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[11.5px] font-semibold text-[#0B2545]/75">Government fee</span>
              <span className="text-[12.5px] font-extrabold tabular-nums text-[#0B2545]">
                {entry.govFee ? money(entry.govFee.amount, entry.govFee.currency) : 'Verify on the official page'}
              </span>
            </div>
            {entry.govFee?.note && (
              <p className="text-[10px] font-medium leading-snug text-[#0B2545]/55">{entry.govFee.note}</p>
            )}
            {entry.govFeeNote && (
              <p className="text-[10px] font-medium leading-snug text-[#0B2545]/55">{entry.govFeeNote}</p>
            )}
            <div className="flex items-baseline justify-between gap-2 border-t border-[#0B2545]/8 pt-1.5">
              <span className="text-[11.5px] font-semibold text-[#0B2545]/75">BSS Global service fee</span>
              <span className="text-[12.5px] font-extrabold tabular-nums text-[#0B2545]">
                {serviceFeeFor !== null ? usd(serviceFeeFor) : 'Quoted per file'}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2 border-t border-[#0B2545]/8 pt-1.5">
              <span className="text-[11.5px] font-extrabold text-[#0B2545]">Indicative total</span>
              <span className="text-[13.5px] font-extrabold tabular-nums text-[#006CE4]">
                {totalUsd !== null ? usd(totalUsd) : 'Confirm with us'}
              </span>
            </div>
            <p className="flex items-start gap-1 text-[9.5px] font-medium leading-snug text-[#0B2545]/50">
              <Info size={10} className="mt-[1px] shrink-0" />
              Government fee converted at the {FX.asOf} rate; biometrics, courier and mission charges are billed at cost and are not included.
            </p>
            <a href={entry.source.url} target="_blank" rel="noreferrer" className="block text-[10px] font-bold text-[#006CE4] underline decoration-[#006CE4]/30">
              {entry.source.label} · read {entry.source.accessed}
            </a>
          </div>
        </section>
      )}

      {/* documents */}
      {entry && (
        <section data-testid="visa-docs-list" className="rounded-[20px] border border-white/70 bg-white/75 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_14px_34px_rgba(11,37,69,0.1)] backdrop-blur-[22px]">
          <h2 className="flex items-center gap-1.5 text-[13px] font-extrabold text-[#0B2545]">
            <ListChecks size={15} className="text-[#006CE4]" /> Documents for this category
          </h2>
          <ul className="mt-2 space-y-1.5">
            {entry.documents.map((doc) => (
              <li key={doc} className="flex items-start gap-1.5 text-[11.5px] font-medium leading-snug text-[#0B2545]/80">
                <FileCheck2 size={12} className="mt-[2px] shrink-0 text-[#059669]" /> {doc}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* steps */}
      {entry && (
        <section data-testid="visa-timeline" className="rounded-[20px] border border-white/70 bg-white/75 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_14px_34px_rgba(11,37,69,0.1)] backdrop-blur-[22px]">
          <h2 className="flex items-center gap-1.5 text-[13px] font-extrabold text-[#0B2545]">
            <Stamp size={15} className="text-[#7C5CFF]" /> How it runs
          </h2>
          <ol className="mt-2 space-y-2">
            {entry.steps.map((step, index) => (
              <li key={step} className="flex gap-2">
                <span className="mt-[1px] grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full bg-[#0B2545] text-[9.5px] font-extrabold text-white">
                  {index + 1}
                </span>
                <span className="text-[11.5px] font-medium leading-snug text-[#0B2545]/80">{step}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {entry ? (
        <button
          type="button"
          data-testid="visa-apply-cta"
          onClick={() => onApply(country.iso2, PURPOSE_TO_RULE[entry.purpose])}
          className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[#006CE4] py-3 text-[12.5px] font-bold text-white shadow-[0_10px_24px_rgba(0,108,228,0.32)]"
        >
          Apply for {entry.code} <ArrowRight size={14} />
        </button>
      ) : (
        <p className="flex items-start gap-1.5 rounded-[16px] border border-[#0B2545]/10 bg-white/70 p-3 text-[11px] font-semibold text-[#0B2545]/70">
          <ShieldCheck size={13} className="mt-[1px] shrink-0 text-[#059669]" />
          We have not read this country's fees on the authority's page yet, so we will not quote a number. Ask the concierge
          and we will confirm it from the official source before you pay anything.
        </p>
      )}
    </div>
  );
}
