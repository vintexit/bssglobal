/**
 * DocumentVaultPanel — Module A operational engine UI.
 * Real multi-document vault (drag-drop + picker, PDF/JPG/PNG), live AI fraud
 * & error screening flags, Refusal Rescue Analyzer, pre-submission approval
 * probability, and auto-generated embassy pack (form / itinerary / cover
 * letter). Used in the Application Wizard + the client "My Documents" tab;
 * every upload syncs to /cockpit + /backend via the shared apiGateway.
 */

import { useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import type { ApiGateway } from '@/services/apiGateway';
import type { ScreeningResult, VaultDocKind, VaultDocument } from '@/types/ecosystem';
import { analyzeRefusal, buildEmbassyPack, computeApprovalScore, VAULT_DOC_KINDS, VAULT_DOC_LABELS } from '@/services/engines';
import type { RefusalAnalysis } from '@/types/ecosystem';

const REQUIRED_KINDS: readonly VaultDocKind[] = ['passport', 'photo', 'bank_statement', 'nid'];
const COUNTRY_NAMES: Record<string, string> = {
  FR: 'France',
  DE: 'Germany',
  US: 'United States',
  GB: 'United Kingdom',
  AE: 'United Arab Emirates',
  BD: 'Bangladesh',
};

interface Props {
  gateway: ApiGateway;
  applicantName: string;
  passportExpiry?: string;
  dateOfBirth?: string;
  compact?: boolean;
}

const ACCEPT = '.pdf,.jpg,.jpeg,.png';

function fileToDataUrl(file: File): Promise<string | null> {
  if (!file.type.startsWith('image/')) return Promise.resolve(null);
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

const FLAG_TONE: Record<'blocker' | 'warning' | 'info', string> = {
  blocker: 'bg-rose-500/12 text-rose-200 border-rose-400/30',
  warning: 'bg-amber-500/12 text-amber-200 border-amber-400/30',
  info: 'bg-sky-500/12 text-sky-200 border-sky-400/30',
};

export default function DocumentVaultPanel({ gateway, applicantName, passportExpiry = '', dateOfBirth = '', compact = false }: Props) {
  const [docs, setDocs] = useState<readonly VaultDocument[]>(() => gateway.getState().vaultDocuments);
  const [dragKind, setDragKind] = useState<VaultDocKind | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const inputRefs = useRef<Partial<Record<VaultDocKind, HTMLInputElement | null>>>({});

  // Refusal Rescue + approval score + embassy pack inputs
  const name = applicantName;
  const [refusalIso2, setRefusalIso2] = useState('FR');
  const [analysis, setAnalysis] = useState<RefusalAnalysis | null>(null);
  const [scoreInputs, setScoreInputs] = useState({ passportValidityMonths: 48, travelHistoryCount: 3, bankBalanceUsd: 9500, employmentYears: 4, priorRefusals: 0 });
  const [packOpen, setPackOpen] = useState(false);

  const openFlags = useMemo(
    () => docs.reduce((n, d) => n + d.screening.flags.filter((f) => f.severity !== 'info').length, 0),
    [docs],
  );
  const score = useMemo(
    () => computeApprovalScore({ ...scoreInputs, openFlags }),
    [scoreInputs, openFlags],
  );
  const pack = useMemo(
    () =>
      buildEmbassyPack({
        applicantName: name || 'the applicant',
        passportNumber: 'Provided at filing',
        nationalityIso2: 'BD',
        dateOfBirth,
        passportExpiry,
        countryName: COUNTRY_NAMES[refusalIso2] ?? refusalIso2,
        iso2: refusalIso2,
        categoryLabel: 'Tourist / Short Stay',
        processingHours: 120,
        maxStayDays: 5,
      }),
    [name, refusalIso2, dateOfBirth, passportExpiry],
  );

  const ingest = async (kind: VaultDocKind, file: File | undefined | null) => {
    if (!file) return;
    const allowed = ['application/pdf', 'image/jpeg', 'image/png'].includes(file.type) || /\.(pdf|jpe?g|png)$/i.test(file.name);
    const previewDataUrl = allowed ? await fileToDataUrl(file) : null;
    const doc = gateway.uploadVaultDocument(
      kind,
      { fileName: file.name, fileSize: file.size, fileType: file.type || 'application/octet-stream' },
      { applicantName: name || applicantName, passportExpiry, dateOfBirth },
      previewDataUrl,
    );
    setDocs(gateway.getState().vaultDocuments);
    if (!allowed) setNotice(`Re-upload Required: "${file.name}" — only PDF, JPG or PNG are accepted.`);
    else if (doc.screening.flags.some((f) => f.severity === 'blocker')) setNotice(`Screening flagged "${file.name}" — see flags below.`);
    else setNotice(null);
  };

  const onDrop = (e: DragEvent, kind: VaultDocKind) => {
    e.preventDefault();
    setDragKind(null);
    void ingest(kind, e.dataTransfer.files?.[0]);
  };

  const download = (filename: string, text: string) => {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    setNotice(`Downloaded ${filename}`);
  };

  const docOf = (kind: VaultDocKind) => docs.find((d) => d.kind === kind);

  return (
    <div className="space-y-5" data-testid="document-vault-panel">
      {/* Upload slots */}
      <div className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h3 className="text-[16px] font-semibold text-white">Document Vault</h3>
          <span className="text-[12px] text-white/55">PDF · JPG · PNG — drag & drop</span>
        </div>
        {notice && (
          <p className="rounded-xl border border-amber-400/30 bg-amber-500/12 px-3 py-2 text-[12px] text-amber-100" data-testid="vault-notice" role="status">
            {notice}
          </p>
        )}
        <div className="grid grid-cols-2 gap-2.5">
          {VAULT_DOC_KINDS.map((kind) => {
            const doc = docOf(kind);
            const screening: ScreeningResult | undefined = doc?.screening;
            const required = REQUIRED_KINDS.includes(kind);
            return (
              <div
                key={kind}
                data-testid={`vault-slot-${kind}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragKind(kind);
                }}
                onDragLeave={() => setDragKind(null)}
                onDrop={(e) => void onDrop(e, kind)}
                className={`rounded-2xl border p-3 transition-colors ${dragKind === kind ? 'border-[#7C5CFF] bg-[#7C5CFF]/12' : 'border-white/12 bg-white/[0.06]'}`}
              >
                <div className="flex items-start gap-2">
                  <div className="grid h-12 w-10 shrink-0 place-items-center overflow-hidden rounded-lg border border-white/12 bg-white/8 text-[9px] text-white/60">
                    {doc?.previewDataUrl ? (
                      <img src={doc.previewDataUrl} alt={`Preview of ${VAULT_DOC_LABELS[kind]}`} className="h-full w-full object-cover" />
                    ) : doc ? (
                      <span data-testid={`vault-preview-${kind}`}>PDF</span>
                    ) : (
                      <span>+</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11.5px] font-semibold leading-snug text-white [overflow-wrap:anywhere]">{VAULT_DOC_LABELS[kind]}</p>
                    <p className="mt-0.5 text-[10px] leading-snug text-white/55 [overflow-wrap:anywhere]">
                      {doc ? doc.fileName : required ? 'Required' : 'Optional (for refusals)'}
                    </p>
                    {screening && (
                      <span
                        data-testid={`vault-status-${kind}`}
                        className={`mt-1 inline-block rounded-md border px-1.5 py-0.5 text-[9.5px] ${screening.passed ? 'border-emerald-400/30 bg-emerald-500/12 text-emerald-200' : 'border-rose-400/30 bg-rose-500/12 text-rose-200'}`}
                      >
                        {screening.passed
                          ? screening.flags.length > 0
                            ? `Passed · ${screening.flags.length} flag(s)`
                            : 'Passed · clean'
                          : `Re-upload required · ${screening.flags.length} issue(s)`}
                      </span>
                    )}
                  </div>
                </div>
                <input
                  ref={(el) => {
                    inputRefs.current[kind] = el;
                  }}
                  type="file"
                  accept={ACCEPT}
                  className="hidden"
                  data-testid={`vault-input-${kind}`}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => void ingest(kind, e.target.files?.[0])}
                />
                <button
                  type="button"
                  data-testid={`vault-upload-${kind}`}
                  onClick={() => inputRefs.current[kind]?.click()}
                  className="mt-2 w-full rounded-lg border border-white/12 bg-white/8 px-2 py-1.5 text-[11px] font-semibold text-white hover:bg-white/14"
                >
                  {doc ? 'Replace file' : 'Upload / drop file'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Screening flag stream — synced real-time to cockpit/backend */}
      {docs.some((d) => d.screening.flags.length > 0) && (
        <div className="rounded-2xl border border-white/12 bg-white/[0.05] p-3.5" data-testid="vault-flags">
          <h4 className="text-[13px] font-semibold text-white">AI Fraud & Error Screening</h4>
          <div className="mt-2 space-y-1.5">
            {docs.flatMap((d) =>
              d.screening.flags.map((f) => (
                <p key={`${d.id}-${f.code}`} data-testid={`vault-flag-${f.code}`} className={`rounded-lg border px-2.5 py-1.5 text-[11.5px] ${FLAG_TONE[f.severity]}`}>
                  {f.message}
                </p>
              )),
            )}
          </div>
        </div>
      )}

      {/* Approval probability */}
      <div className="rounded-2xl border border-white/12 bg-white/[0.05] p-3.5" data-testid="approval-score-card">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h4 className="text-[13px] font-semibold text-white">Pre-Submission Approval Probability</h4>
            <p className="text-[11px] text-white/55">AI model over your profile + screened documents</p>
          </div>
          <div className="text-right">
            <p className={`text-[26px] font-bold leading-none ${score.band === 'High Approval Chance' ? 'text-emerald-300' : score.band === 'Moderate' ? 'text-amber-300' : 'text-rose-300'}`} data-testid="approval-score-value">
              {score.score}%
            </p>
            <p className="text-[11px] text-white/70" data-testid="approval-score-band">{score.score}% {score.band}</p>
          </div>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
          <div
            className={`h-full rounded-full transition-all ${score.band === 'High Approval Chance' ? 'bg-emerald-400' : score.band === 'Moderate' ? 'bg-amber-400' : 'bg-rose-400'}`}
            style={{ width: `${score.score}%` }}
          />
        </div>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {([
            ['Trips', 'travelHistoryCount', 0, 20],
            ['Balance $', 'bankBalanceUsd', 0, 60000],
            ['Job years', 'employmentYears', 0, 30],
          ] as const).map(([label, key, min, max]) => (
            <label key={key} className="text-[10px] text-white/60">
              {label}
              <input
                type="range"
                min={min}
                max={max}
                value={scoreInputs[key]}
                onChange={(e) => setScoreInputs((s) => ({ ...s, [key]: Number(e.target.value) }))}
                className="mt-1 w-full accent-[#7C5CFF]"
              />
            </label>
          ))}
        </div>
        {score.recommendations.length > 0 && (
          <ul className="mt-2 space-y-1" data-testid="approval-recommendations">
            {score.recommendations.map((r) => (
              <li key={r} className="rounded-lg bg-white/[0.06] px-2.5 py-1.5 text-[11px] text-white/75">→ {r}</li>
            ))}
          </ul>
        )}
      </div>

      {!compact && (
        <>
          {/* Refusal Rescue Analyzer */}
          <div className="rounded-2xl border border-white/12 bg-white/[0.05] p-3.5" data-testid="refusal-rescue">
            <h4 className="text-[13px] font-semibold text-white">Visa Refusal Rescue Analyzer</h4>
            <p className="text-[11px] text-white/55">Diagnoses the exact refusal clause + generates a rebuttal letter.</p>
            <div className="mt-2.5 flex items-end gap-2">
              <label className="flex-1 text-[10px] text-white/60">
                Refused by
                <select
                  value={refusalIso2}
                  onChange={(e) => setRefusalIso2(e.target.value)}
                  data-testid="refusal-country"
                  className="mt-1 h-11 w-full rounded-xl border border-white/12 bg-white/8 px-2 text-[14px] text-white outline-none"
                >
                  <option value="FR">France (Schengen)</option>
                  <option value="DE">Germany (Schengen)</option>
                  <option value="US">United States</option>
                  <option value="GB">United Kingdom</option>
                  <option value="AE">United Arab Emirates (e-Visa)</option>
                  <option value="BD">Bangladesh</option>
                </select>
              </label>
              <button
                type="button"
                data-testid="refusal-analyze"
                onClick={() => setAnalysis(analyzeRefusal(refusalIso2, '', name || applicantName))}
                className="h-11 rounded-xl bg-[#7C5CFF] px-4 text-[13px] font-semibold text-white"
              >
                Analyze refusal
              </button>
            </div>
            {analysis && (
              <div className="mt-3 space-y-2">
                <p className="rounded-lg border border-white/12 bg-white/[0.06] px-2.5 py-2 text-[12px] text-white/85" data-testid="refusal-clause">
                  <span className="font-semibold text-white">Diagnosed clause:</span> {analysis.clause}
                </p>
                <div>
                  <p className="text-[11px] font-semibold text-white/80">Rebuttal letter (editable)</p>
                  <textarea
                    defaultValue={analysis.rebuttalLetter}
                    data-testid="refusal-rebuttal"
                    rows={5}
                    className="mt-1 w-full rounded-xl border border-white/12 bg-white/[0.06] px-2.5 py-2 text-[12px] leading-relaxed text-white/85 outline-none"
                  />
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-white/80">Re-application evidence checklist</p>
                  <ul className="mt-1 space-y-1">
                    {analysis.evidenceChecklist.map((item) => (
                      <li key={item} data-testid="refusal-check-item" className="rounded-lg bg-white/[0.06] px-2.5 py-1.5 text-[11px] text-white/75">☐ {item}</li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  data-testid="refusal-download"
                  onClick={() => download('refusal-rebuttal-letter.txt', analysis.rebuttalLetter)}
                  className="rounded-lg border border-white/15 bg-white/8 px-3 py-2 text-[12px] font-semibold text-white"
                >
                  Download rebuttal letter
                </button>
              </div>
            )}
          </div>

          {/* Auto-generated embassy pack */}
          <div className="rounded-2xl border border-white/12 bg-white/[0.05] p-3.5" data-testid="embassy-pack">
            <div className="flex items-center justify-between">
              <h4 className="text-[13px] font-semibold text-white">Auto-Generated Embassy Pack</h4>
              <button type="button" data-testid="embassy-pack-toggle" onClick={() => setPackOpen((v) => !v)} className="rounded-lg border border-white/15 px-2.5 py-1.5 text-[11px] font-semibold text-white">
                {packOpen ? 'Hide previews' : 'Show previews'}
              </button>
            </div>
            <p className="mt-1 text-[11px] text-white/55">Form auto-fill sheet, 5-day itinerary and cover letter — downloadable.</p>
            {packOpen && (
              <div className="mt-3 space-y-3">
                <div>
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-semibold text-white/80">Form Auto-Filled (embassy sheet)</p>
                    <button type="button" data-testid="pack-download-form" onClick={() => download('embassy-form-autofill.txt', pack.formPreview.map((row) => `${row.label}: ${row.value}`).join('\n'))} className="text-[11px] font-semibold text-[#B9AEFF] underline underline-offset-2">
                      Download
                    </button>
                  </div>
                  <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap rounded-xl border border-white/12 bg-white/[0.05] p-2.5 text-[11px] leading-relaxed text-white/75">
                    {pack.formPreview.map((row) => `${row.label}: ${row.value}`).join('\n')}
                  </pre>
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-semibold text-white/80">Itinerary (5-day)</p>
                    <button type="button" data-testid="pack-download-itinerary" onClick={() => download('travel-itinerary.txt', pack.itinerary.join('\n'))} className="text-[11px] font-semibold text-[#B9AEFF] underline underline-offset-2">
                      Download
                    </button>
                  </div>
                  <pre className="mt-1 max-h-32 overflow-auto whitespace-pre-wrap rounded-xl border border-white/12 bg-white/[0.05] p-2.5 text-[11px] leading-relaxed text-white/75">{pack.itinerary.join('\n')}</pre>
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-semibold text-white/80">Cover letter</p>
                    <button type="button" data-testid="pack-download-cover" onClick={() => download('cover-letter.txt', pack.coverLetter)} className="text-[11px] font-semibold text-[#B9AEFF] underline underline-offset-2">
                      Download
                    </button>
                  </div>
                  <pre className="mt-1 max-h-32 overflow-auto whitespace-pre-wrap rounded-xl border border-white/12 bg-white/[0.05] p-2.5 text-[11px] leading-relaxed text-white/75">{pack.coverLetter}</pre>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
