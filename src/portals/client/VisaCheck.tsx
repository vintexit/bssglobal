/**
 * Check — the visa check desk.
 *
 * Any destination, any route. The form changes with the route: an electronic
 * visa is checked on the record and the portal it came from, a sticker visa on
 * the mission that issued it. Results are a documentary review, never a claim
 * of authenticity, and the brief can be downloaded as a PDF.
 *
 * The check is an account service: it asks for a real email and the traveller's
 * details, because the brief is written for that person.
 */

import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, FileSearch, LockKeyhole, ShieldCheck, XCircle } from 'lucide-react';
import type { ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { openAuthModal, useClientAuth } from '@/services/clientAuth';
import { getCitizenOf, isStickerVisa, saveCitizenOf, visaTypeLabel } from '@/services/visaPolicy';
import type { VisaCategory } from '@/types/ecosystem';
import { rulesForPassport } from '@/services/visaPolicy';
import type { VisaCheckInput, VisaCheckResult } from '@/services/visaCheck';
import { HOW_WE_WORK, REFUSAL_GROUNDS, WHY_FAKE_VISAS, runVisaCheck } from '@/services/visaCheck';
import { downloadVisaBrief } from '@/services/briefPdf';
import { useMoney } from '@/services/currency';

const PORTALS: Record<string, string> = {
  LK: 'https://www.eta.gov.lk',
  IN: 'https://indianvisaonline.gov.in',
  TH: 'https://www.thaievisa.go.th',
  MY: 'https://malaysiavisa.imi.gov.my',
  SA: 'https://visa.mofa.gov.sa',
  AE: 'https://icp.gov.ae',
  GE: 'https://www.evisa.gov.ge',
  KE: 'https://www.etakenya.go.ke',
  TR: 'https://www.evisa.gov.tr',
  EG: 'https://visa2egypt.gov.eg',
};

const EMPTY = {
  visaNumber: '',
  reference: '',
  passportNumber: '',
  category: '',
  issuedOn: '',
  validUntil: '',
  placeOfIssue: '',
  entries: '',
};

export function VisaCheck({
  gateway,
  onApply,
}: {
  gateway: ApiGateway;
  onApply: (iso2: string, category: VisaCategory) => void;
}) {
  const usd = useMoney();
  const state = useEcosystem(gateway);
  const { user } = useClientAuth();
  const [citizenOf, setCitizenOf] = useState(getCitizenOf());
  const [countryIso2, setCountryIso2] = useState('AU');
  const [form, setForm] = useState({ ...EMPTY });
  const [result, setResult] = useState<VisaCheckResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const country = state.countries.find((c) => c.iso2 === countryIso2) ?? state.countries[0];
  const sticker = country ? isStickerVisa(country.iso2, citizenOf) : false;
  const route = sticker ? 'sticker' : 'electronic';
  const rules = country ? rulesForPassport(country, citizenOf) : [];
  const from = rules.length ? Math.min(...rules.map((r) => r.feeUsd)) : null;

  const set = (key: keyof typeof EMPTY) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm((current) => ({ ...current, [key]: event.target.value }));
    setResult(null);
  };

  const check = () => {
    if (!country) return;
    if (!user) {
      setError('Create your account first — the brief is written for you, so we need a real email.');
      return;
    }
    if (!form.visaNumber.trim() || !form.passportNumber.trim()) {
      setError('Enter the visa number and the passport number printed on the document.');
      return;
    }
    setError(null);
    const input: VisaCheckInput = {
      countryIso2: country.iso2,
      countryName: country.name,
      citizenIso2: citizenOf,
      route,
      visaNumber: form.visaNumber,
      reference: form.reference,
      passportNumber: form.passportNumber,
      category: form.category || (rules[0] ? visaTypeLabel(rules[0], citizenOf, country.iso2) : ''),
      issuedOn: form.issuedOn,
      validUntil: form.validUntil,
      placeOfIssue: form.placeOfIssue,
      entries: form.entries,
      officialPortal: PORTALS[country.iso2] ?? '',
    };
    setResult(runVisaCheck(input));
  };

  const tone = useMemo(() => {
    if (!result) return '';
    if (result.verdict === 'high-risk') return 'border-[#F97316]/40 bg-[#F97316]/10';
    if (result.verdict === 'review') return 'border-[#D97706]/40 bg-[#D97706]/10';
    return 'border-[#059669]/35 bg-[#059669]/10';
  }, [result]);

  return (
    <div className="space-y-3">
      <header className="px-1">
        <h1 className="text-[20px] font-extrabold tracking-tight text-[#0B2545]">Check a visa</h1>
        <p className="mt-0.5 text-[11.5px] font-semibold leading-relaxed text-[#0B2545]/60">
          Any destination, any route. We review the details on the document, tell you what does not add up, and send
          you a brief you can keep.
        </p>
      </header>

      {/* destination + passport */}
      <section className="rounded-[22px] border border-white/70 bg-white/70 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_14px_34px_rgba(11,37,69,0.12)] backdrop-blur-[22px]">
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#0B2545]/50">Destination</span>
            <select
              data-testid="check-country"
              value={countryIso2}
              onChange={(event) => {
                setCountryIso2(event.target.value);
                setResult(null);
              }}
              className="mt-1 w-full rounded-xl border border-[#0B2545]/12 bg-white px-2.5 py-2 text-[12px] font-semibold text-[#0B2545]"
            >
              {state.countries.map((c) => (
                <option key={c.id} value={c.iso2}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#0B2545]/50">Your passport</span>
            <select
              data-testid="check-citizen"
              value={citizenOf}
              onChange={(event) => {
                setCitizenOf(event.target.value);
                saveCitizenOf(event.target.value);
                setResult(null);
              }}
              className="mt-1 w-full rounded-xl border border-[#0B2545]/12 bg-white px-2.5 py-2 text-[12px] font-semibold text-[#0B2545]"
            >
              {state.countries.map((c) => (
                <option key={c.id} value={c.iso2}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-2.5 flex items-center gap-2 rounded-xl bg-[#0B2545]/[0.04] px-2.5 py-2">
          <ShieldCheck size={14} className="shrink-0 text-[#006CE4]" />
          <p className="text-[11px] font-semibold text-[#0B2545]/70">
            {sticker ? 'Sticker visa — issued at the mission' : 'Electronic visa — issued on the government portal'}
            {from !== null && <span className="text-[#0B2545]/45"> · from {usd(from)}</span>}
          </p>
        </div>
      </section>

      {/* account gate */}
      {!user && (
        <section className="rounded-[22px] border border-[#006CE4]/25 bg-[#006CE4]/[0.06] p-4">
          <div className="flex items-start gap-2">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#006CE4]/12 text-[#006CE4]">
              <LockKeyhole size={17} strokeWidth={2.2} />
            </span>
            <div>
              <h2 className="text-[13.5px] font-extrabold text-[#0B2545]">An account is needed for the check</h2>
              <p className="mt-1 text-[11.5px] font-semibold leading-relaxed text-[#0B2545]/65">
                The brief carries your traveller details, so it is written to a real account with a real email. Sign up
                with your own address, confirm it, and the check and the PDF are included.
              </p>
              <button
                type="button"
                data-testid="check-signup"
                onClick={openAuthModal}
                className="mt-2.5 rounded-full bg-[#006CE4] px-4 py-2 text-[12px] font-bold text-white shadow-[0_8px_20px_rgba(0,108,228,0.32)]"
              >
                Create account / Sign in
              </button>
            </div>
          </div>
        </section>
      )}

      {/* the document */}
      <section className="rounded-[22px] border border-white/70 bg-white/70 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_14px_34px_rgba(11,37,69,0.12)] backdrop-blur-[22px]">
        <h2 className="text-[12.5px] font-extrabold uppercase tracking-[0.1em] text-[#0B2545]/55">
          {sticker ? 'Details on the sticker' : 'Details on the e-visa record'}
        </h2>

        <div className="mt-2 grid grid-cols-2 gap-2">
          <Field label="Visa number" value={form.visaNumber} onChange={set('visaNumber')} testid="check-visa-number" />
          <Field label="Passport number" value={form.passportNumber} onChange={set('passportNumber')} testid="check-passport" />
          <Field label="Issued on" type="date" value={form.issuedOn} onChange={set('issuedOn')} testid="check-issued" />
          <Field label="Valid until" type="date" value={form.validUntil} onChange={set('validUntil')} testid="check-valid" />
          {sticker ? (
            <>
              <Field label="Place of issue" value={form.placeOfIssue} onChange={set('placeOfIssue')} testid="check-place" />
              <Field label="Entries" value={form.entries} onChange={set('entries')} testid="check-entries" />
            </>
          ) : (
            <>
              <Field label="Reference / application no" value={form.reference} onChange={set('reference')} testid="check-reference" />
              <Field label="Category" value={form.category} onChange={set('category')} testid="check-category" />
            </>
          )}
        </div>

        {error && (
          <p data-testid="check-error" className="mt-2 rounded-xl bg-[#F97316]/12 px-2.5 py-2 text-[11px] font-bold text-[#C2560B]">
            {error}
          </p>
        )}

        <button
          type="button"
          data-testid="check-run"
          onClick={check}
          className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-full bg-[#0B2545] py-2.5 text-[12.5px] font-extrabold text-white shadow-[0_10px_24px_rgba(11,37,69,0.28)]"
        >
          <FileSearch size={15} strokeWidth={2.4} />
          Check this visa
        </button>
        <p className="mt-1.5 text-center text-[10px] font-semibold text-[#0B2545]/45">
          Documentary review only. Only the issuing authority can confirm authenticity.
        </p>
      </section>

      {/* result */}
      {result && (
        <section data-testid="check-result" className={`rounded-[22px] border p-4 ${tone}`}>
          <div className="flex items-start gap-2">
            <span className="mt-0.5 shrink-0">
              {result.verdict === 'consistent' ? (
                <CheckCircle2 size={18} className="text-[#059669]" />
              ) : result.verdict === 'review' ? (
                <AlertTriangle size={18} className="text-[#D97706]" />
              ) : (
                <XCircle size={18} className="text-[#C2560B]" />
              )}
            </span>
            <div>
              <h2 className="text-[14px] font-extrabold leading-tight text-[#0B2545]">{result.headline}</h2>
              <p className="mt-1 text-[11.5px] font-semibold leading-relaxed text-[#0B2545]/70">{result.summary}</p>
            </div>
          </div>

          <ul className="mt-3 space-y-1.5">
            {result.lines.map((line) => (
              <li key={line.label} className="rounded-xl bg-white/70 px-2.5 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11.5px] font-bold text-[#0B2545]">{line.label}</span>
                  <span
                    className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wide ${
                      line.status === 'pass'
                        ? 'bg-[#059669]/12 text-[#059669]'
                        : line.status === 'flag'
                          ? 'bg-[#F97316]/15 text-[#C2560B]'
                          : 'bg-[#0B2545]/8 text-[#0B2545]/55'
                    }`}
                  >
                    {line.status === 'pass' ? 'ok' : line.status === 'flag' ? 'flag' : 'n/a'}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] font-medium leading-relaxed text-[#0B2545]/60">{line.detail}</p>
              </li>
            ))}
          </ul>

          <div className="mt-3 flex flex-col gap-2">
            <button
              type="button"
              data-testid="check-download-brief"
              onClick={() =>
                downloadVisaBrief(
                  {
                    countryIso2: country.iso2,
                    countryName: country.name,
                    citizenIso2: citizenOf,
                    route,
                    visaNumber: form.visaNumber,
                    reference: form.reference,
                    passportNumber: form.passportNumber,
                    category: form.category,
                    issuedOn: form.issuedOn,
                    validUntil: form.validUntil,
                    placeOfIssue: form.placeOfIssue,
                    entries: form.entries,
                    officialPortal: PORTALS[country.iso2] ?? '',
                  },
                  result,
                  user?.fullName ?? '',
                )
              }
              className="flex items-center justify-center gap-1.5 rounded-full bg-white px-4 py-2.5 text-[12px] font-extrabold text-[#0B2545] shadow-[0_8px_20px_rgba(11,37,69,0.14)]"
            >
              <Download size={14} strokeWidth={2.4} />
              Download the brief (PDF)
            </button>
            <button
              type="button"
              data-testid="client-open-wizard"
              data-primary-cta="true"
              onClick={() => onApply(country.iso2, rules[0]?.category ?? 'tourist')}
              className="rounded-full bg-[#006CE4] px-4 py-2.5 text-[12px] font-extrabold text-white shadow-[0_10px_24px_rgba(0,108,228,0.32)]"
            >
              Start a genuine application
            </button>
          </div>
        </section>
      )}

      {/* the brief, on screen */}
      <section className="space-y-2.5">
        <Brief title="Why forged or invalid visas exist" items={WHY_FAKE_VISAS.map((w) => ({ head: w.title, body: w.body }))} />
        <Brief title="Why visas are refused" items={REFUSAL_GROUNDS.map((w) => ({ head: w.title, body: w.body }))} />
        <Brief title="How we work" items={HOW_WE_WORK.map((w) => ({ head: w.step, body: w.body }))} />
      </section>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
  testid,
}: {
  label: string;
  value: string;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  type?: string;
  testid?: string;
}) {
  return (
    <label className="block">
      <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#0B2545]/45">{label}</span>
      <input
        data-testid={testid}
        type={type}
        value={value}
        onChange={onChange}
        className="mt-0.5 w-full rounded-xl border border-[#0B2545]/12 bg-white px-2.5 py-2 text-[12px] font-semibold text-[#0B2545]"
      />
    </label>
  );
}

function Brief({ title, items }: { title: string; items: readonly { head: string; body: string }[] }) {
  return (
    <details className="rounded-[20px] border border-white/70 bg-white/70 px-3.5 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-[22px]">
      <summary className="cursor-pointer text-[12.5px] font-extrabold text-[#0B2545]">{title}</summary>
      <ul className="mt-2 space-y-1.5">
        {items.map((entry) => (
          <li key={entry.head}>
            <p className="text-[11.5px] font-bold text-[#0B2545]">{entry.head}</p>
            <p className="text-[11px] font-medium leading-relaxed text-[#0B2545]/60">{entry.body}</p>
          </li>
        ))}
      </ul>
    </details>
  );
}
