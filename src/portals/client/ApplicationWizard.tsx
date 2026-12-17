/**
 * Zero-Hassle Application Wizard — the working checkout flow:
 *   Step 1: "Scan Passport (AI OCR)" simulator populates applicant
 *   Step 2: "Arrange All Travel Docs For Me" toggle with clickable
 *           document previews (flight, hotel, €30k insurance,
 *           itinerary & cover letter, certified translation)
 *   Step 3: transparent fee breakdown (feeMath) + secure checkout
 *           that syncs live to Admin & Cockpit via apiGateway.
 */

import { useState } from 'react';
import {
  BadgeCheck,
  CreditCard,
  FileText,
  Loader2,
  Plane,
  ScanLine,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { ApiGateway } from '@/services/apiGateway';
import { simulatedExtractedName } from '@/services/engines';
import { computeComboQuote, computeVisaQuote } from '@/services/feeMath';
import { getCitizenOf, insuranceLabelFor, rulesForPassport } from '@/services/visaPolicy';
import { demoModeEnabled } from '@/services/productionFlags';
import { Modal, Sheet, Switch } from '@/shell/ui';
import DocumentVaultPanel from '@/portals/client/DocumentVaultPanel';
import type {
  ApplicantProfile,
  Application,
  ComboDeal,
  FulfillmentAssetKind,
  VisaCategory,
} from '@/types/ecosystem';

export type WizardLaunch =
  | { mode: 'visa'; iso2: string; category: VisaCategory }
  | { mode: 'combo'; combo: ComboDeal };

const OCR_DEMO: ApplicantProfile = {
  fullName: 'Demo Traveler',
  passportNumber: 'BD1234567',
  nationalityIso2: 'BD',
  dateOfBirth: '1992-04-14',
  passportExpiry: '2030-01-01',
};

const DOC_CARDS: ReadonlyArray<{ kind: FulfillmentAssetKind; title: string; detail: string }> = [
  { kind: 'flight_reservation', title: 'Confirmed Flight Reservation', detail: 'PNR held in your file — embassy-verifiable.' },
  { kind: 'hotel_voucher', title: 'Hotel & Accommodation Plan', detail: 'Free-cancellation stay covering your full dates.' },
  { kind: 'medical_insurance', title: 'Travel Medical Insurance', detail: 'Embassy-approved policy with €30,000 cover.' },
  { kind: 'travel_itinerary', title: 'Day-by-Day Itinerary', detail: 'A full trip plan prepared for your application.' },
  { kind: 'cover_letter', title: 'Embassy Cover Letter', detail: 'Professionally drafted and personalized.' },
  { kind: 'certified_translation', title: 'Certified Translation', detail: 'Sworn translations of your supporting documents.' },
];

const usd = (n: number) =>
  n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });

export function ApplicationWizard({
  gateway,
  launch,
  onClose,
  onOrderPlaced,
  prefill,
}: {
  gateway: ApiGateway;
  launch: WizardLaunch;
  onClose: () => void;
  onOrderPlaced: (applicationId: string) => void;
  /** Saved client profile (authenticated account) — auto-fills the form. */
  prefill?: Partial<ApplicantProfile> | null;
}) {
  const iso2 = launch.mode === 'combo' ? launch.combo.iso2 : launch.iso2;
  const category = launch.mode === 'combo' ? launch.combo.category : launch.category;
  const country = gateway.getCountry(iso2);
  const policyRules = rulesForPassport(country, getCitizenOf());
  const rule = policyRules.find((r) => r.category === category) ?? policyRules[0]!;

  const [form, setForm] = useState<ApplicantProfile>({
    fullName: prefill?.fullName ?? '',
    passportNumber: '',
    nationalityIso2: prefill?.nationalityIso2 ?? 'BD',
    dateOfBirth: '',
    passportExpiry: '',
  });
  const [zeroHassle, setZeroHassle] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [scanned, setScanned] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<FulfillmentAssetKind | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [placed, setPlaced] = useState<Application | null>(null);

  const breakdown =
    launch.mode === 'combo'
      ? computeComboQuote({
          visaFeeUsd: rule.feeUsd,
          flightUsd: launch.combo.flightUsd,
          hotelNights: launch.combo.nights,
          itineraryDays: 5,
          translatedDocCount: 2,
          insuranceLabel: insuranceLabelFor(iso2),
        })
      : computeVisaQuote({
          visaFeeUsd: rule.feeUsd,
          zeroHassle,
          itineraryDays: 5,
          translatedDocCount: zeroHassle ? 2 : 0,
          insuranceLabel: insuranceLabelFor(iso2),
        });

  const runScan = () => {
    setScanning(true);
    setError(null);
    setTimeout(() => {
      // Real uploaded passport in the vault → derive the applicant name from
      // the file; otherwise fall back to the demo OCR fill.
      const passportDoc = gateway
        .getState()
        .vaultDocuments.filter((d) => d.kind === 'passport')
        .at(-1);
      const extracted = passportDoc
        ? simulatedExtractedName(
            { fileName: passportDoc.fileName, fileSize: passportDoc.fileSize, fileType: passportDoc.fileType },
            form.fullName || OCR_DEMO.fullName,
          )
        : null;
      setForm(extracted ? { ...OCR_DEMO, fullName: extracted } : OCR_DEMO);
      setScanning(false);
      setScanned(true);
    }, 700);
  };

  const checkout = () => {
    if (!form.fullName.trim() || !form.passportNumber.trim()) {
      setError('Please complete the applicant details — or tap "Scan Passport (AI OCR)".');
      return;
    }
    setError(null);
    const base = {
      clientName: form.fullName,
      applicant: form,
      targetIso2: iso2,
      category,
      zeroHassle: zeroHassle || launch.mode === 'combo',
      itineraryDays: 5,
      translatedDocCount: zeroHassle || launch.mode === 'combo' ? 2 : 0,
    };
    const application =
      launch.mode === 'combo'
        ? gateway.submitComboOrder({
            ...base,
            flightUsd: launch.combo.flightUsd,
            hotelNights: launch.combo.nights,
          })
        : gateway.submitVisaOrder(base);
    setPlaced(application);
    onOrderPlaced(application.id);
  };

  const fields: ReadonlyArray<{ key: keyof ApplicantProfile; label: string; placeholder: string; type?: string }> = [
    { key: 'fullName', label: 'Full name (as in passport)', placeholder: demoModeEnabled() ? 'e.g. Demo Traveler' : 'e.g. Full Name as on Passport' },
    { key: 'passportNumber', label: 'Passport number', placeholder: 'e.g. BD1234567' },
    { key: 'dateOfBirth', label: 'Date of birth', placeholder: 'YYYY-MM-DD', type: 'date' },
    { key: 'passportExpiry', label: 'Passport expiry', placeholder: 'YYYY-MM-DD', type: 'date' },
  ];

  return (
    <Modal
      title={placed ? 'Order Confirmed' : `Zero-Hassle Application — ${country.flagEmoji} ${country.name}`}
      testId="application-wizard"
      onClose={onClose}
    >
      {placed ? (
        <div data-testid="wizard-success" className="text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[#059669]/12 text-[#059669]">
            <BadgeCheck size={30} strokeWidth={2.4} />
          </div>
          <div className="mt-2 text-[17px] font-extrabold text-[#0B2545]">{placed.id}</div>
          <p className="mt-1 text-[12px] font-semibold text-[#0B2545]/65">
            Your file is live across all BSS Global portals. Track progress in{" "}
            <span className="font-bold text-[#006CE4]">My Trips</span>.
          </p>
          <div className="mt-3 rounded-2xl border border-[#0B2545]/10 bg-[#F4F7FB] px-4 py-3 text-left">
            {placed.breakdown.lines.map((line) => (
              <div key={line.label} className="flex justify-between text-[11px] font-semibold text-[#0B2545]/75">
                <span>{line.label}</span>
                <span className="tabular-nums">{usd(line.amountUsd)}</span>
              </div>
            ))}
            <div className="mt-1.5 flex justify-between border-t border-[#0B2545]/10 pt-1.5 text-[13px] font-extrabold text-[#0B2545]">
              <span>Total paid</span>
              <span className="tabular-nums text-[#059669]">{usd(placed.breakdown.totalUsd)}</span>
            </div>
          </div>
          <button
            type="button"
            data-testid="wizard-done"
            onClick={onClose}
            className="mt-3 w-full rounded-full bg-[#0B2545] py-2.5 text-[12px] font-bold text-white"
          >
            Done
          </button>
        </div>
      ) : (
        <>
          {/* ── Step 1: applicant + AI OCR ─────────────────────── */}
          <div className="rounded-2xl border border-[#0B2545]/10 bg-[#F4F7FB] p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-bold uppercase tracking-wide text-[#0B2545]/55">
                1 · Applicant Details
              </div>
              <button
                type="button"
                data-testid="wizard-ocr-scan"
                onClick={runScan}
                disabled={scanning}
                className="flex items-center gap-1.5 rounded-full bg-[#0B2545] px-3 py-1.5 text-[11px] font-bold text-white disabled:opacity-60"
              >
                {scanning ? <Loader2 size={12} className="animate-spin" /> : <ScanLine size={12} />}
                {scanning ? 'Scanning passport…' : 'Scan Passport (AI OCR)'}
              </button>
            </div>

            <div className="mt-2 space-y-2">
              {fields.map((field) => (
                <label key={field.key} className="block">
                  <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-[#0B2545]/50">
                    {field.label}
                    {scanned && field.key !== 'nationalityIso2' && (
                      <BadgeCheck size={11} className="text-[#059669]" />
                    )}
                  </span>
                  <input
                    data-testid={`applicant-${field.key}`}
                    type={field.type ?? 'text'}
                    value={form[field.key]}
                    placeholder={field.placeholder}
                    onChange={(e) => setForm((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    className="mt-0.5 w-full rounded-xl border border-[#0B2545]/12 bg-white px-3 py-2 text-[13px] font-semibold text-[#0B2545] outline-none focus:ring-2 focus:ring-[#006CE4]/35"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* ── Step 2: real document vault + AI fraud screening ─── */}
          <div className="rounded-2xl border border-[#0B2545]/10 bg-[#0B2545] p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="text-[11px] font-bold uppercase tracking-wide text-white/60">
                2 · Document Vault — AI Screening
              </div>
              <span className="rounded-full border border-white/15 px-2 py-0.5 text-[9.5px] font-bold text-white/70">
                PDF · JPG · PNG
              </span>
            </div>
            <DocumentVaultPanel
              gateway={gateway}
              compact
              applicantName={form.fullName || 'the applicant'}
              passportExpiry={form.passportExpiry}
              dateOfBirth={form.dateOfBirth}
            />
          </div>

          {/* ── Step 3: Zero-Hassle package ────────────────────── */}
          <div className="mt-3 rounded-2xl border border-[#0B2545]/10 bg-[#F4F7FB] p-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wide text-[#0B2545]/55">
                  3 · Arrange All Travel Docs For Me
                </div>
                <div className="text-[10px] font-semibold text-[#0B2545]/50">
                  Zero-Hassle All-Inclusive Package
                </div>
              </div>
              <Switch
                checked={zeroHassle || launch.mode === 'combo'}
                disabled={launch.mode === 'combo'}
                onChange={setZeroHassle}
                label="Arrange all travel docs for me"
                testId="wizard-zero-hassle"
              />
            </div>

            {(zeroHassle || launch.mode === 'combo') && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                {DOC_CARDS.map((doc) => (
                  <button
                    key={doc.kind}
                    type="button"
                    data-testid={`doc-preview-${doc.kind}`}
                    onClick={() => setPreviewDoc(doc.kind)}
                    className="flex flex-col gap-1 rounded-xl border border-[#0B2545]/10 bg-white px-2.5 py-2 text-left hover:border-[#006CE4]/40"
                  >
                    <span className="flex items-center gap-1.5 text-[10px] font-bold text-[#0B2545]">
                      {doc.kind === 'medical_insurance' ? (
                        <ShieldCheck size={12} className="text-[#059669]" />
                      ) : doc.kind === 'flight_reservation' ? (
                        <Plane size={12} className="text-[#006CE4]" />
                      ) : (
                        <FileText size={12} className="text-[#F97316]" />
                      )}
                      {doc.title}
                    </span>
                    <span className="text-[9px] font-semibold leading-snug text-[#0B2545]/55">{doc.detail}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* ── Step 3: breakdown + checkout ───────────────────── */}
          <div className="mt-3 rounded-2xl border border-[#0B2545]/10 bg-white p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#0B2545]/55">
              <Sparkles size={12} className="text-[#F97316]" /> 4 · Your All-Inclusive Price
            </div>
            {breakdown.lines.map((line) => (
              <div key={line.label} className="mt-1 flex justify-between text-[11px] font-semibold text-[#0B2545]/75">
                <span>{line.label}</span>
                <span className="tabular-nums">{usd(line.amountUsd)}</span>
              </div>
            ))}
            {breakdown.discountUsd > 0 && (
              <div className="mt-1 flex justify-between text-[11px] font-bold text-[#059669]">
                <span>Combo bundle discount (8%)</span>
                <span className="tabular-nums">−{usd(breakdown.discountUsd)}</span>
              </div>
            )}
            <div className="mt-1.5 flex justify-between border-t border-[#0B2545]/10 pt-1.5 text-[13px] font-extrabold text-[#0B2545]">
              <span>Total</span>
              <span className="tabular-nums">{usd(breakdown.totalUsd)}</span>
            </div>
          </div>

          {error && (
            <div data-testid="wizard-error" className="mt-2 rounded-xl border border-[#F97316]/30 bg-[#F97316]/10 px-3 py-2 text-[11px] font-bold text-[#C2560B]">
              {error}
            </div>
          )}

          <button
            type="button"
            data-testid="client-checkout"
            data-primary-cta="true"
            onClick={checkout}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-[#006CE4] py-3 text-[13px] font-bold text-white shadow-[0_8px_20px_rgba(0,108,228,0.35)]"
          >
            <CreditCard size={15} strokeWidth={2.5} />
            Confirm &amp; Pay Securely
          </button>
        </>
      )}

      {/* Document preview sheet */}
      {previewDoc && (
        <Sheet title={DOC_CARDS.find((d) => d.kind === previewDoc)?.title ?? 'Document'} onClose={() => setPreviewDoc(null)}>
          <div className="rounded-2xl border border-[#0B2545]/12 bg-[#F4F7FB] p-4">
            <div className="flex items-center justify-between">
              <div className="text-[11px] font-extrabold tracking-wide text-[#0B2545]">
                BSS GLOBAL · ZERO-HASSLE CONCIERGE
              </div>
              <span className="rounded-full bg-[#059669]/12 px-2 py-0.5 text-[9px] font-bold text-[#059669]">
                PREVIEW
              </span>
            </div>
            <div className="mt-2 text-[13px] font-extrabold text-[#0B2545]">
              {DOC_CARDS.find((d) => d.kind === previewDoc)?.title}
            </div>
            <div className="mt-1 space-y-0.5 text-[10px] font-semibold text-[#0B2545]/65">
              <div>Applicant: {form.fullName || OCR_DEMO.fullName}</div>
              <div>Passport: {form.passportNumber || OCR_DEMO.passportNumber}</div>
              <div>Destination: {country.name}</div>
              <div>Reference: BSS-{previewDoc.slice(0, 3).toUpperCase()}-{(form.passportNumber || 'X').slice(-4)}</div>
            </div>
            <div className="mt-3 rounded-xl border border-dashed border-[#0B2545]/20 bg-white px-3 py-2 text-[9px] font-semibold leading-relaxed text-[#0B2545]/55">
              {DOC_CARDS.find((d) => d.kind === previewDoc)?.detail} This preview shows the exact document that
              will be issued in your file after checkout. Your documents are arranged by BSS Global on your
              behalf — no embassy queues, no follow-ups.
            </div>
            <div className="mt-3 flex items-end justify-between">
              <div>
                <div className="h-6 w-24 rounded-full bg-[#0B2545]/12" />
                <div className="mt-1 text-[8px] font-bold uppercase tracking-wide text-[#0B2545]/45">
                  Authorized Signature
                </div>
              </div>
              <div className="text-right text-[8px] font-bold uppercase tracking-wide text-[#0B2545]/45">
                BSS Global HQ — Dhaka
              </div>
            </div>
          </div>
        </Sheet>
      )}
    </Modal>
  );
}
