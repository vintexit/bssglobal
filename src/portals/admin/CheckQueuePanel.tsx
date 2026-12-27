/**
 * The visa check desk, admin side.
 *
 * Clients upload an e-visa from the Check tab; the request appears here. The
 * agent opens the issuing authority's own site, checks the record, and records
 * what it showed. That record is what the client then sees as their brief, so
 * the verdict here must be what the official page actually said.
 */

import { useEffect, useState } from 'react';
import { ExternalLink, FileText } from 'lucide-react';
import { glassSkin } from '@/shell/glass';
import type { Theme } from '@/types/ecosystem';
import {
  STATUS_LABELS,
  VERDICT_LABELS,
  listRequests,
  subscribeQueue,
  updateRequest,
  type CheckRequest,
  type CheckVerdict,
} from '@/services/visaCheckQueue';

interface Draft {
  verdict: CheckVerdict;
  note: string;
  officialUrl: string;
}

export function CheckQueuePanel({ theme }: { theme: Theme }) {
  const skin = glassSkin(theme);
  const [items, setItems] = useState<CheckRequest[]>(() => listRequests());
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});

  useEffect(() => subscribeQueue(() => setItems(listRequests())), []);

  const draftFor = (item: CheckRequest): Draft =>
    drafts[item.id] ?? {
      verdict: item.outcome?.verdict ?? 'verified',
      note: item.outcome?.note ?? '',
      officialUrl: item.outcome?.officialUrl ?? '',
    };

  const setDraft = (id: string, patch: Partial<Draft>) =>
    setDrafts((current) => ({ ...current, [id]: { ...(current[id] ?? { verdict: 'verified', note: '', officialUrl: '' }), ...patch } }));

  const record = (item: CheckRequest) => {
    const draft = draftFor(item);
    updateRequest(item.id, {
      status: 'done',
      outcome: {
        verdict: draft.verdict,
        note: draft.note.trim(),
        officialUrl: draft.officialUrl.trim(),
        checkedAt: new Date().toISOString(),
        checkedBy: 'BSS Global verification desk',
      },
    });
  };

  return (
    <div className={`${skin.card} p-4`} data-testid="check-queue">
      <div className="flex items-center justify-between gap-2">
        <h2 className={`text-[15px] font-extrabold ${skin.heading}`}>Visa check queue</h2>
        <span className={`text-[11px] font-bold ${skin.muted}`}>{items.length} request{items.length === 1 ? '' : 's'}</span>
      </div>
      <p className={`mt-1 text-[11.5px] font-medium leading-relaxed ${skin.muted}`}>
        Open the issuing authority&apos;s own site, check the record, then record what it showed. The client sees that
        result as their brief, so record only what the official page said.
      </p>

      {items.length === 0 ? (
        <p className={`mt-3 text-[12px] font-semibold ${skin.muted}`}>No requests yet.</p>
      ) : (
        <div className="mt-3 space-y-2.5">
          {items.map((item) => {
            const draft = draftFor(item);
            return (
              <div key={item.id} className={`rounded-2xl border p-3 ${skin.isDark ? 'border-white/12 bg-white/[0.04]' : 'border-[#0B2545]/10 bg-white/70'}`}>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`text-[12.5px] font-extrabold ${skin.heading}`}>{item.countryName}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${skin.isDark ? 'bg-white/10 text-white/70' : 'bg-[#0B2545]/8 text-[#0B2545]/70'}`}>
                    {item.route === 'electronic' ? 'E-visa' : 'Sticker'}
                  </span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${item.status === 'done' ? 'bg-[#059669]/12 text-[#047857]' : 'bg-[#D97706]/12 text-[#B45309]'}`}>
                    {STATUS_LABELS[item.status]}
                  </span>
                </div>
                <p className={`mt-1 text-[11px] font-semibold ${skin.muted}`}>
                  {item.userName} · {item.userEmail}
                </p>
                <p className={`mt-0.5 text-[11px] font-medium ${skin.muted}`}>
                  Visa {item.visaNumber || '—'} · passport {item.passportNumber || '—'} · ref {item.reference || '—'}
                </p>
                {item.fileDataUrl ? (
                  <a href={item.fileDataUrl} target="_blank" rel="noreferrer" className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#006CE4]">
                    <FileText size={12} /> {item.fileName || 'uploaded document'}
                  </a>
                ) : null}

                <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  <input
                    aria-label="Official record URL"
                    value={draft.officialUrl}
                    onChange={(event) => setDraft(item.id, { officialUrl: event.target.value })}
                    placeholder="Official record URL you opened"
                    className={`rounded-xl border px-2.5 py-2 text-[11.5px] font-medium ${skin.input}`}
                  />
                  <select
                    aria-label="Outcome"
                    value={draft.verdict}
                    onChange={(event) => setDraft(item.id, { verdict: event.target.value as CheckVerdict })}
                    className={`rounded-xl border px-2.5 py-2 text-[11.5px] font-bold ${skin.input}`}
                  >
                    {(Object.keys(VERDICT_LABELS) as CheckVerdict[]).map((key) => (
                      <option key={key} value={key}>
                        {VERDICT_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  aria-label="Note for the client"
                  value={draft.note}
                  onChange={(event) => setDraft(item.id, { note: event.target.value })}
                  rows={2}
                  placeholder="What the official page showed, in your own words"
                  className={`mt-1.5 w-full rounded-xl border px-2.5 py-2 text-[11.5px] font-medium ${skin.input}`}
                />
                <div className="mt-1.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => record(item)}
                    className="rounded-full bg-[#006CE4] px-3.5 py-1.5 text-[11.5px] font-bold text-white"
                  >
                    Send the brief to the client
                  </button>
                  <button
                    type="button"
                    onClick={() => updateRequest(item.id, { status: 'verifying' })}
                    className={`rounded-full border px-3 py-1.5 text-[11px] font-bold ${skin.isDark ? 'border-white/15 text-white/75' : 'border-[#0B2545]/12 text-[#0B2545]/70'}`}
                  >
                    Mark as checking
                  </button>
                  <a
                    href={draft.officialUrl || 'https://www.immigration.gov.fj'}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#006CE4]"
                  >
                    <ExternalLink size={12} /> Open
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
