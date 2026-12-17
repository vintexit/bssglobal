/**
 * Dedicated full Country Visa Page — /visa/:countrySlug (Atlys-style).
 *
 * Rendered inside the 3-zone client shell, URL-addressable and
 * refresh-safe. Dynamically built from the country dataset: hero with
 * photo + flag + guaranteed delivery date + approval rate, interactive
 * visa-category tabs, full fee breakdown with the optional All-Inclusive
 * Travel Bundle, step-by-step process timeline, itemized document
 * checklist, country-specific FAQs, and the Zero-Hassle Application CTA.
 */

import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  CalendarCheck,
  Check,
  CircleDollarSign,
  Clock3,
  FileCheck2,
  HelpCircle,
  LifeBuoy,
  ListChecks,
  PlaneTakeoff,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Stamp,
} from 'lucide-react';
import type { ApiGateway } from '@/services/apiGateway';
import { computeVisaQuote } from '@/services/feeMath';
import { getCitizenOf, insuranceLabelFor, isStickerVisa, rulesForPassport, visaTypeLabel } from '@/services/visaPolicy';
import type { Country, VisaCategory, VisaRule } from '@/types/ecosystem';
import {
  approvalLabel,
  countryCrop,
  countryTint,
  destinationImage,
  validityLabel,
  visaByDate,
} from '@/data/destinationArt';

const usd = (n: number) => `$${n.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;

export function formatProcessing(hours: number): string {
  if (hours <= 24) return `${hours} hours`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? '' : 's'}`;
}

interface TabDef {
  key: string;
  label: string;
  match: VisaCategory[];
}

const TAB_DEFS: readonly TabDef[] = [
  { key: 'e_visa', label: 'e-Visa / ETA', match: ['e_visa', 'eta'] },
  { key: 'tourist', label: 'Tourist Visa', match: ['tourist'] },
  { key: 'business', label: 'Business Visa', match: ['business'] },
  { key: 'work_employment', label: 'Work & Employment', match: ['work_employment'] },
];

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
  const country: Country = gateway.getCountry(iso2);
  // Passport-specific reality: BD/IN/PK/NP citizens get embassy/VFS sticker
  // rules for Schengen/UK/US-style destinations — never e-Visa/ETA.
  const citizenOf = getCitizenOf();
  const rules = rulesForPassport(country, citizenOf);
  const [activeTab, setActiveTab] = useState<string>(() => {
    const first = TAB_DEFS.find((t) => t.match.some((c) => rules.some((r) => r.category === c)));
    return first?.key ?? TAB_DEFS[0]!.key;
  });
  const [bundle, setBundle] = useState(true);

  const tabRule = (tab: TabDef): VisaRule | undefined =>
    tab.match.map((c) => rules.find((r) => r.category === c)).find(Boolean);

  const visibleTabs = TAB_DEFS.filter((t) => t.match.some((c) => rules.some((r) => r.category === c)));
  const tab = TAB_DEFS.find((t) => t.key === activeTab && visibleTabs.includes(t)) ?? visibleTabs[0] ?? TAB_DEFS[0]!;
  const rule = tabRule(tab);
  const fallbackRule = rules[0]!;

  const quote = useMemo(
    () =>
      computeVisaQuote({
        visaFeeUsd: (rule ?? fallbackRule).feeUsd,
        zeroHassle: bundle,
        itineraryDays: 5,
        translatedDocCount: 2,
        insuranceLabel: insuranceLabelFor(country.iso2),
      }),
    [rule, fallbackRule, bundle, country.iso2],
  );

  const img = destinationImage(country.iso2);
  const heroRule = rule ?? fallbackRule;

  const faqs = useMemo(() => {
    const r = heroRule;
    return [
      {
        q: `How long does a ${country.name} visa take?`,
        a: `Standard processing is ${formatProcessing(r.processingHours)} after your documents are ready. Apply today and we guarantee delivery by ${visaByDate(r.processingHours)}.`,
      },
      {
        q: `How much does a ${country.name} visa cost?`,
        a: `The government visa fee is ${usd(r.feeUsd)} and our concierge service fee is flat — the full transparent breakdown is above. No hidden fees, ever.`,
      },
      {
        q: `How long can I stay in ${country.name}?`,
        a: `This visa is valid for ${r.validityDays} days and permits a stay of up to ${r.maxStayDays} days per entry.`,
      },
      {
        q: 'Which documents do I need?',
        a: `${r.requiredDocs.length} documents — passport scan plus the items in the checklist above. With the All-Inclusive bundle we prepare, translate and arrange everything for you.`,
      },
      {
        q: 'Do I need to visit an embassy?',
        a: isStickerVisa(country.iso2, citizenOf)
          ? `Yes — ${country.name} requires an embassy/visa-centre appointment for your passport (biometrics). We prepare the complete file, book your slot and accompany the submission — you only attend the appointment.`
          : 'No. BSS Global handles the complete submission and collection on your behalf — that is the Zero-Hassle promise.',
      },
      {
        q: 'What is the approval rate?',
        a: `${approvalLabel(r.approvalRate)} on applications prepared by our visa team. We pre-verify every file before submission.`,
      },
    ];
  }, [country.name, heroRule, citizenOf]);

  return (
    <div data-testid="country-visa-page" className="space-y-3.5">
      {/* ── Hero banner ─────────────────────────────────────── */}
      <div
        data-testid="visa-hero"
        className="relative overflow-hidden rounded-[22px] shadow-[0_16px_40px_rgba(11,37,69,0.22)]"
      >
        <div className="relative h-[210px]">
          <img
            src={img}
            alt={`${country.name} — destination highlight`}
            className="absolute inset-0 h-full w-full object-cover"
            style={{ objectPosition: countryCrop(country.iso2) }}
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
          <span className="absolute inset-0" style={{ background: countryTint(country.iso2) }} />

          <button
            type="button"
            data-testid="visa-back"
            onClick={onBack}
            aria-label="Back to destinations"
            className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-white/92 px-2.5 py-1.5 text-[11px] font-bold text-[#0B2545] shadow-sm"
          >
            <ArrowLeft size={13} strokeWidth={2.6} /> Back
          </button>

          <div className="absolute inset-x-4 bottom-3">
            <div className="flex items-center gap-1.5">
              <span className="rounded-full bg-white/92 px-2 py-[3px] text-[10px] font-extrabold tracking-wide text-[#0B2545]">
                {country.iso2}
              </span>
              <span className="flex items-center gap-1 rounded-full bg-[#059669]/92 px-2 py-[3px] text-[9px] font-bold text-white">
                <ShieldCheck size={10} strokeWidth={2.6} /> {approvalLabel(heroRule.approvalRate)}
              </span>
            </div>
            <h1 className="mt-1.5 text-[24px] font-extrabold leading-tight text-white [text-shadow:0_2px_12px_rgba(0,0,0,0.5)]">
              {country.name} Visa
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <span className="flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-extrabold text-[#0B2545]">
                <CalendarCheck size={11} className="text-[#059669]" /> Get Visa by {visaByDate(heroRule.processingHours)}
              </span>
              <span className="flex items-center gap-1 rounded-full bg-[#0B2545]/75 px-2.5 py-1 text-[10px] font-bold text-white">
                <Clock3 size={11} /> {formatProcessing(heroRule.processingHours)} processing
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Interactive visa-category tabs (passport-filtered) ── */}
      <div data-testid="visa-category-tabs" className="flex gap-1.5 overflow-x-auto pb-0.5">
        {visibleTabs.map((t) => {
          const active = t.key === activeTab;
          return (
            <button
              key={t.key}
              type="button"
              data-testid={`visa-category-tab-${t.key}`}
              onClick={() => setActiveTab(t.key)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold ${
                active
                  ? 'bg-[#0B2545] text-white shadow-[0_6px_16px_rgba(11,37,69,0.28)]'
                  : 'border border-[#0B2545]/12 bg-white text-[#0B2545]/70'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* selected category summary */}
      {rule ? (
        <div className="flex flex-wrap gap-1.5 px-0.5">
          <span className="rounded-full bg-[#006CE4]/10 px-2.5 py-1 text-[10px] font-bold text-[#006CE4]">
            {visaTypeLabel(rule, citizenOf, country.iso2)}
          </span>
          <span className="rounded-full bg-[#F4F7FB] px-2.5 py-1 text-[10px] font-bold text-[#0B2545]/70">
            Valid {validityLabel(rule.validityDays)}
          </span>
          <span className="rounded-full bg-[#F4F7FB] px-2.5 py-1 text-[10px] font-bold text-[#0B2545]/70">
            Stay up to {rule.maxStayDays} days
          </span>
          {rule.badges.map((b) => (
            <span key={b} className="rounded-full bg-[#059669]/10 px-2.5 py-1 text-[10px] font-bold text-[#059669]">
              {b}
            </span>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-[#0B2545]/20 bg-white/70 px-4 py-3 text-[11px] font-semibold text-[#0B2545]/70">
          {tab.label} is not currently offered for {country.name} on this route. Our concierge can still arrange a
          tailored application — start below and we will advise the best category.
        </div>
      )}

      {/* ── Fee breakdown card ──────────────────────────────── */}
      <div data-testid="visa-fee-breakdown" className="rounded-[18px] border border-[#0B2545]/10 bg-white p-4 shadow-[0_8px_24px_rgba(11,37,69,0.08)]">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-[14px] font-extrabold text-[#0B2545]">
            <CircleDollarSign size={15} className="text-[#059669]" /> Fee Breakdown
          </h2>
          <label className="flex cursor-pointer items-center gap-1.5 text-[10px] font-bold text-[#0B2545]/70">
            All-Inclusive Travel Bundle
            <input
              type="checkbox"
              data-testid="visa-bundle-toggle"
              checked={bundle}
              onChange={(e) => setBundle(e.target.checked)}
              className="h-4 w-4 accent-[#006CE4]"
            />
          </label>
        </div>
        <div className="mt-2.5 space-y-1.5">
          {quote.lines.map((line) => (
            <div key={line.label} className="flex items-center justify-between text-[11.5px]">
              <span className="font-semibold text-[#0B2545]/75">
                {line.label.includes('Government') ? (
                  <Stamp size={11} className="mr-1 inline text-[#0B2545]/50" />
                ) : (
                  <Sparkles size={11} className="mr-1 inline text-[#F97316]" />
                )}
                {line.label}
              </span>
              <span className="font-bold tabular-nums text-[#0B2545]">{usd(line.amountUsd)}</span>
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-between border-t border-[#0B2545]/10 pt-2">
          <span className="text-[12px] font-extrabold text-[#0B2545]">
            {bundle ? 'Zero-Hassle All-Inclusive' : 'Visa + Concierge Service'}
          </span>
          <span className="text-[15px] font-extrabold tabular-nums text-[#059669]">{usd(quote.totalUsd)}</span>
        </div>
      </div>

      {/* ── Process timeline ────────────────────────────────── */}
      <div data-testid="visa-timeline" className="rounded-[18px] border border-[#0B2545]/10 bg-white p-4 shadow-[0_8px_24px_rgba(11,37,69,0.08)]">
        <h2 className="flex items-center gap-1.5 text-[14px] font-extrabold text-[#0B2545]">
          <ListChecks size={15} className="text-[#006CE4]" /> How It Works
        </h2>
        <ol className="mt-3 space-y-0">
          {[
            {
              icon: ScanLine,
              title: 'Apply in minutes',
              detail: 'Fill the Zero-Hassle application and upload your passport — or let our AI OCR fill it for you.',
            },
            {
              icon: FileCheck2,
              title: 'We prepare everything',
              detail: bundle
                ? 'Documents verified, translated, insurance, flight reservation, hotel plan and cover letter arranged.'
                : 'Documents verified and your application package prepared by our visa team.',
            },
            {
              icon: PlaneTakeoff,
              title: `Submission & processing (${formatProcessing((rule ?? fallbackRule).processingHours)})`,
              detail: 'We submit on your behalf — no embassy queues, no guesswork.',
            },
            {
              icon: BadgeCheck,
              title: `Visa delivered — get it by ${visaByDate((rule ?? fallbackRule).processingHours)}`,
              detail: 'Your visa lands in your inbox and your BSS Global trip file.',
            },
          ].map(({ icon: Icon, title, detail }, i) => (
            <li key={title} className="relative flex gap-3 pb-4 last:pb-0">
              <div className="flex flex-col items-center">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#006CE4]/12 text-[#006CE4]">
                  <Icon size={15} strokeWidth={2.3} />
                </span>
                {i < 3 && <span className="mt-1 w-0.5 flex-1 rounded bg-[#0B2545]/10" />}
              </div>
              <div className="pt-0.5">
                <div className="text-[12px] font-extrabold text-[#0B2545]">{title}</div>
                <div className="mt-0.5 text-[10.5px] font-semibold leading-relaxed text-[#0B2545]/60">{detail}</div>
              </div>
            </li>
          ))}
        </ol>
      </div>

      {/* ── Required documents checklist ────────────────────── */}
      <div data-testid="visa-docs-list" className="rounded-[18px] border border-[#0B2545]/10 bg-white p-4 shadow-[0_8px_24px_rgba(11,37,69,0.08)]">
        <h2 className="flex items-center gap-1.5 text-[14px] font-extrabold text-[#0B2545]">
          <ListChecks size={15} className="text-[#059669]" /> Required Documents
          <span className="ml-auto rounded-full bg-[#F4F7FB] px-2 py-0.5 text-[9px] font-bold text-[#0B2545]/55">
            {(rule ?? fallbackRule).requiredDocs.length} items
          </span>
        </h2>
        <ul className="mt-2.5 space-y-1.5">
          {(rule ?? fallbackRule).requiredDocs.map((doc) => (
            <li key={doc} className="flex items-start gap-2 rounded-xl bg-[#F8FAFD] px-2.5 py-2 text-[11px] font-semibold text-[#0B2545]/80">
              <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-[#059669]/15 text-[#059669]">
                <Check size={10} strokeWidth={3} />
              </span>
              {doc}
            </li>
          ))}
        </ul>
      </div>

      {/* ── Country FAQs ────────────────────────────────────── */}
      <div data-testid="visa-faq" className="rounded-[18px] border border-[#0B2545]/10 bg-white p-4 shadow-[0_8px_24px_rgba(11,37,69,0.08)]">
        <h2 className="flex items-center gap-1.5 text-[14px] font-extrabold text-[#0B2545]">
          <HelpCircle size={15} className="text-[#F97316]" /> {country.name} Visa FAQs
        </h2>
        <div className="mt-2 space-y-2.5">
          {faqs.map((f) => (
            <div key={f.q}>
              <div className="text-[11.5px] font-extrabold text-[#0B2545]">{f.q}</div>
              <div className="mt-0.5 text-[10.5px] font-semibold leading-relaxed text-[#0B2545]/65">{f.a}</div>
            </div>
          ))}
        </div>
      </div>

      {/* ── CTA + concierge reassurance ─────────────────────── */}
      <div className="rounded-[18px] border border-[#006CE4]/18 bg-gradient-to-br from-[#006CE4]/10 to-[#059669]/10 p-4">
        <button
          type="button"
          data-testid="visa-apply-cta"
          data-primary-cta="true"
          onClick={() => onApply(country.iso2, (rule ?? fallbackRule).category)}
          className="w-full rounded-full bg-[#006CE4] py-3 text-[13px] font-extrabold text-white shadow-[0_10px_26px_rgba(0,108,228,0.4)]"
        >
          Start Zero-Hassle Application
        </button>
        <div className="mt-2 flex items-center justify-center gap-1.5 text-[10px] font-semibold text-[#0B2545]/65">
          <LifeBuoy size={11} className="text-[#006CE4]" /> 24/7 concierge support · transparent fees · {approvalLabel(heroRule.approvalRate)}
        </div>
      </div>
    </div>
  );
}
