/**
 * Shared agency operational panels (Module C) used by /admin and /cockpit:
 * office file lifecycle board with SLA alerts + officer + masked phones,
 * B2B employer ledger, 30/40/30 installment tracker with TANIA reminders,
 * and the expiry renewal radar. All state flows through apiGateway.
 */

import { useState } from 'react';
import type { ApiGateway } from '@/services/apiGateway';
import type { B2BEmployer, FileStage, OfficeFileCase } from '@/types/ecosystem';
import { FILE_STAGES } from '@/types/ecosystem';

const STAGE_LABELS: Record<FileStage, string> = {
  docs_uploaded: 'Docs Uploaded',
  fraud_screened: 'AI Fraud Screened',
  form_filled: 'Form Auto-Filled',
  filed: 'Filed',
  delivered: 'Delivered',
};

const stageTone: Record<FileStage, string> = {
  docs_uploaded: 'border-sky-400/30 bg-sky-500/12 text-sky-200',
  fraud_screened: 'border-violet-400/30 bg-violet-500/12 text-violet-200',
  form_filled: 'border-indigo-400/30 bg-indigo-500/12 text-indigo-200',
  filed: 'border-amber-400/30 bg-amber-500/12 text-amber-200',
  delivered: 'border-emerald-400/30 bg-emerald-500/12 text-emerald-200',
};

function slaBadge(dueAt: string): { label: string; tone: string } {
  const hours = (new Date(dueAt).getTime() - Date.now()) / 3600e3;
  if (hours < 0) return { label: 'SLA breached', tone: 'border-rose-400/30 bg-rose-500/12 text-rose-200' };
  if (hours < 24) return { label: `SLA due in ${Math.max(1, Math.round(hours))}h`, tone: 'border-amber-400/30 bg-amber-500/12 text-amber-200' };
  return { label: `SLA in ${Math.round(hours / 24)}d`, tone: 'border-white/12 bg-white/8 text-white/65' };
}

export function FilesBoard({ gateway }: { gateway: ApiGateway }) {
  const [, bump] = useState(0);
  const refresh = () => bump((n) => n + 1);
  const state = gateway.getState();
  const officerName = (id: string) => state.users.find((u) => u.id === id)?.fullName ?? 'Unassigned';

  return (
    <div className="space-y-2.5" data-testid="files-board">
      {state.fileCases.map((c: OfficeFileCase) => {
        const sla = slaBadge(c.slaDueAt);
        return (
          <div key={c.id} className="rounded-2xl border border-white/12 bg-white/[0.05] p-3" data-testid={`file-case-${c.id}`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[13px] font-semibold text-white">{c.clientName}</p>
                <p className="text-[11px] text-white/55">
                  {c.applicationId} · <span data-testid={`file-phone-${c.id}`}>{gateway.phoneForActiveRole(c.clientPhone)}</span> · Officer: {officerName(c.assignedOfficerUserId)}
                </p>
              </div>
              <span className={`rounded-md border px-1.5 py-0.5 text-[10px] ${sla.tone}`} data-testid={`file-sla-${c.id}`}>{sla.label}</span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {FILE_STAGES.map((st) => (
                <span
                  key={st}
                  data-testid={`file-stage-${c.id}-${st}`}
                  className={`rounded-md border px-1.5 py-0.5 text-[9.5px] ${st === c.stage ? stageTone[st] : 'border-white/8 bg-white/[0.03] text-white/35'}`}
                >
                  {STAGE_LABELS[st]}
                </span>
              ))}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <select
                value={c.stage}
                data-testid={`file-advance-${c.id}`}
                onChange={(e) => {
                  gateway.advanceFileStage(c.id, e.target.value as FileStage);
                  refresh();
                }}
                className="h-9 flex-1 rounded-lg border border-white/12 bg-white/8 px-2 text-[12px] text-white outline-none"
              >
                {FILE_STAGES.map((st) => (
                  <option key={st} value={st}>{STAGE_LABELS[st]}</option>
                ))}
              </select>
              <span className="text-[10px] text-white/45">updated {new Date(c.updatedAt).toLocaleDateString()}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function B2BPanel({ gateway }: { gateway: ApiGateway }) {
  const [, bump] = useState(0);
  const refresh = () => bump((n) => n + 1);
  const employers = gateway.getState().employers;

  return (
    <div className="space-y-2.5" data-testid="b2b-panel">
      {employers.map((e: B2BEmployer) => {
        const pct = Math.round((e.quotaUsed / Math.max(1, e.quotaTotal)) * 100);
        return (
          <div key={e.id} className="rounded-2xl border border-white/12 bg-white/[0.05] p-3" data-testid={`employer-${e.id}`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[13px] font-semibold text-white">{e.name}</p>
                <p className="text-[11px] text-white/55">{e.sector} · {e.country}</p>
              </div>
              <span className={`rounded-md border px-1.5 py-0.5 text-[10px] ${e.status === 'active' ? 'border-emerald-400/30 bg-emerald-500/12 text-emerald-200' : 'border-white/12 bg-white/8 text-white/60'}`}>
                {e.status}
              </span>
            </div>
            <div className="mt-2">
              <div className="flex items-center justify-between text-[10.5px] text-white/60">
                <span>Quota</span>
                <span data-testid={`employer-quota-${e.id}`}>{e.quotaUsed}/{e.quotaTotal} placed ({pct}%)</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-gradient-to-r from-[#7C5CFF] to-[#22D3EE]" style={{ width: `${pct}%` }} />
              </div>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10.5px]">
              <span className={`rounded-md border px-1.5 py-0.5 ${e.demandLetter === 'received' ? 'border-emerald-400/30 bg-emerald-500/12 text-emerald-200' : e.demandLetter === 'pending' ? 'border-amber-400/30 bg-amber-500/12 text-amber-200' : 'border-rose-400/30 bg-rose-500/12 text-rose-200'}`}>
                Demand letter: {e.demandLetter}
              </span>
              <span className="rounded-md border border-white/12 bg-white/8 px-1.5 py-0.5 text-white/65">{e.batches} {e.batches === 1 ? 'batch' : 'batches'}</span>
              <span className={`rounded-md border px-1.5 py-0.5 ${e.commissionBalanceUsd < 0 ? 'border-rose-400/30 bg-rose-500/12 text-rose-200' : 'border-white/12 bg-white/8 text-white/65'}`} data-testid={`employer-balance-${e.id}`}>
                Balance {e.commissionBalanceUsd < 0 ? '-' : ''}${Math.abs(e.commissionBalanceUsd).toLocaleString()}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button
                type="button"
                data-testid={`employer-batch-${e.id}`}
                onClick={() => {
                  gateway.assignEmployerBatch(e.id, 5);
                  refresh();
                }}
                className="rounded-lg border border-white/12 bg-white/8 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/14"
              >
                + Assign batch (5)
              </button>
              <button
                type="button"
                data-testid={`employer-demand-${e.id}`}
                onClick={() => {
                  gateway.setEmployerDemandLetter(e.id, e.demandLetter === 'received' ? 'expired' : 'received');
                  refresh();
                }}
                className="rounded-lg border border-white/12 bg-white/8 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/14"
              >
                Toggle demand letter
              </button>
              <button
                type="button"
                data-testid={`employer-settle-${e.id}`}
                onClick={() => {
                  gateway.settleEmployerPayment(e.id, 1000);
                  refresh();
                }}
                className="rounded-lg border border-white/12 bg-white/8 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/14"
              >
                Settle $1,000
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function InstallmentsPanel({ gateway }: { gateway: ApiGateway }) {
  const [, bump] = useState(0);
  const refresh = () => bump((n) => n + 1);
  const plans = gateway.getState().installments;

  return (
    <div className="space-y-2.5" data-testid="installments-panel">
      {plans.map((p) => (
        <div key={p.id} className="rounded-2xl border border-white/12 bg-white/[0.05] p-3" data-testid={`installment-${p.id}`}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[13px] font-semibold text-white">{p.clientName}</p>
              <p className="text-[11px] text-white/55">{p.applicationId} · total ${p.totalUsd.toLocaleString()}</p>
            </div>
            <button
              type="button"
              data-testid={`tania-reminder-${p.id}`}
              onClick={() => {
                gateway.sendTaniaReminder(p.id);
                refresh();
              }}
              className="rounded-lg border border-[#7C5CFF]/40 bg-[#7C5CFF]/15 px-2.5 py-1.5 text-[11px] font-semibold text-[#D6CEFF] hover:bg-[#7C5CFF]/25"
            >
              📞 TANIA reminder {p.remindersSent > 0 ? `(${p.remindersSent})` : ''}
            </button>
          </div>
          <div className="mt-2 flex items-end gap-2">
            {p.schedule.map((s, i) => {
              const overdue = !s.paidAt && new Date(s.dueAt).getTime() < Date.now();
              return (
                <div key={`${p.id}-${i}`} className="flex-1">
                  <div className="flex items-center justify-between text-[9.5px] text-white/55">
                    <span>{s.pct}%</span>
                    <span>${Math.round((p.totalUsd * s.pct) / 100).toLocaleString()}</span>
                  </div>
                  <button
                    type="button"
                    data-testid={`installment-pay-${p.id}-${i}`}
                    onClick={() => {
                      if (!s.paidAt) {
                        gateway.payInstallment(p.id, i);
                        refresh();
                      }
                    }}
                    className={`mt-1 w-full rounded-lg border px-1.5 py-1.5 text-[10px] font-semibold ${
                      s.paidAt
                        ? 'border-emerald-400/30 bg-emerald-500/12 text-emerald-200'
                        : overdue
                          ? 'border-rose-400/30 bg-rose-500/12 text-rose-200'
                          : 'border-white/12 bg-white/8 text-white/70'
                    }`}
                  >
                    {s.paidAt ? `Paid ${new Date(s.paidAt).toLocaleDateString()}` : overdue ? `Overdue ${Math.ceil((Date.now() - new Date(s.dueAt).getTime()) / 86400e3)}d` : `Due ${new Date(s.dueAt).toLocaleDateString()}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Live document vault strip — previews + screening state, synced from client uploads. */
export function VaultDocsPanel({ gateway }: { gateway: ApiGateway }) {
  const docs = gateway.getState().vaultDocuments;
  return (
    <div className="space-y-1.5" data-testid="vault-docs-panel">
      {docs.length === 0 && <p className="text-[11px] text-white/45">No uploads yet — client uploads appear here instantly.</p>}
      {docs.map((d) => (
        <div key={d.id} className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.05] px-2.5 py-2" data-testid={`vault-doc-${d.id}`}>
          <div className="grid h-9 w-8 shrink-0 place-items-center overflow-hidden rounded-md border border-white/12 bg-white/8 text-[8.5px] text-white/60">
            {d.previewDataUrl ? (
              <img src={d.previewDataUrl} alt={`Preview of ${d.fileName}`} className="h-full w-full object-cover" />
            ) : (
              <span>{d.fileName.toLowerCase().endsWith('.pdf') ? 'PDF' : 'IMG'}</span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-semibold text-white">{d.fileName}</p>
            <p className="truncate text-[9.5px] text-white/50">{d.kind.replace('_', ' ')} · {(d.fileSize / 1024).toFixed(0)} KB</p>
          </div>
          <span className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[9px] ${d.screening.passed ? 'border-emerald-400/30 bg-emerald-500/12 text-emerald-200' : 'border-rose-400/30 bg-rose-500/12 text-rose-200'}`}>
            {d.screening.passed ? `passed${d.screening.flags.length ? ` · ${d.screening.flags.length} flag(s)` : ''}` : 'blocked'}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Immutable Super Admin security audit trail (append-only, newest first). */
export function AuditTrailPanel({ gateway }: { gateway: ApiGateway }) {
  const entries = [...gateway.getState().auditLog].reverse();
  return (
    <div className="space-y-1.5" data-testid="audit-trail">
      {entries.map((e) => (
        <div key={e.id} className="rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-white">{e.action}</span>
            <span className="text-[9.5px] text-white/45">{new Date(e.at).toLocaleString()}</span>
          </div>
          <p className="mt-0.5 text-[10.5px] text-white/65">
            <span className="text-white/80">{e.actorLabel}</span> — {e.detail}
          </p>
        </div>
      ))}
      {entries.length === 0 && <p className="text-[11px] text-white/45">No audit entries yet.</p>}
    </div>
  );
}

export function RenewalRadarPanel({ gateway }: { gateway: ApiGateway }) {
  const renewals = gateway.getState().renewals;
  return (
    <div className="space-y-2" data-testid="renewal-radar">
      {renewals.map((r) => {
        const days = Math.round((new Date(r.expiresAt).getTime() - Date.now()) / 86400e3);
        const urgent = days <= 30;
        return (
          <div key={r.id} className={`flex items-center justify-between rounded-2xl border p-2.5 ${urgent ? 'border-rose-400/30 bg-rose-500/10' : 'border-white/12 bg-white/[0.05]'}`} data-testid={`renewal-${r.id}`}>
            <div>
              <p className="text-[12.5px] font-semibold text-white">{r.clientName}</p>
              <p className="text-[10.5px] text-white/55">{r.kind === 'passport' ? 'Passport' : 'Visa'} · {r.iso2}</p>
            </div>
            <span className={`rounded-md border px-1.5 py-0.5 text-[10px] ${urgent ? 'border-rose-400/30 bg-rose-500/12 text-rose-200' : 'border-amber-400/30 bg-amber-500/12 text-amber-200'}`}>
              expires in {days}d
            </span>
          </div>
        );
      })}
    </div>
  );
}
