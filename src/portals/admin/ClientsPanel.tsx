/**
 * Clients — every client order and its history, in one place.
 *
 * The client portal pushes an order to /applications/orders, the gateway
 * hydrates it, and this panel shows it. Privacy is by role: a super admin and a
 * senior manager see the full passport and date of birth; every other role sees
 * the record with the identity masked, and the panel says so instead of hiding
 * the fact that it is hidden.
 */

import { useMemo, useState } from 'react';
import { ChevronDown, FileText, Search, ShieldCheck } from 'lucide-react';
import type { ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { glassSkin } from '@/shell/glass';
import type { ApplicationStatus, Theme } from '@/types/ecosystem';

const STATUS_LABEL: Record<ApplicationStatus, string> = {
  docs_pending: 'Documents pending',
  docs_verified: 'Documents verified',
  travel_docs_issued: 'Travel docs issued',
  embassy_scheduled: 'Embassy scheduled',
  visa_approved: 'Visa approved',
  delivered: 'Delivered',
  rejected: 'Rejected',
};

const mask = (value: string) => (value ? `${value.slice(0, 2)}••••${value.slice(-2)}` : '—');
const date = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

export function ClientsPanel({ gateway, theme }: { gateway: ApiGateway; theme: Theme }) {
  useEcosystem(gateway);
  const skin = glassSkin(theme);
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [fullAccess, setFullAccess] = useState(false);

  const applications = gateway.getState().applications;
  const maySeeIdentity = gateway.getState().session.activeRole === 'super_admin' || gateway.getState().session.activeRole === 'senior_manager';

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return applications;
    return applications.filter((a) =>
      `${a.clientName} ${a.id} ${a.targetCountryName} ${a.applicant.passportNumber}`.toLowerCase().includes(q),
    );
  }, [applications, query]);

  return (
    <div className="space-y-3" data-testid="clients-panel">
      <div className={`${skin.card} p-3`}>
        <div className="flex items-center gap-2">
          <Search size={14} className="text-[#006CE4]" />
          <input
            data-testid="clients-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search client, order number, passport or country"
            className={`h-11 flex-1 text-[12.5px] font-semibold ${skin.input}`}
          />
        </div>
        <p className={`mt-2 text-[11px] font-semibold ${skin.muted}`}>
          {applications.length} client {applications.length === 1 ? 'order' : 'orders'} · identity{' '}
          {maySeeIdentity ? 'visible to your role' : 'masked for your role'}
        </p>
        {maySeeIdentity && (
          <button
            type="button"
            data-testid="clients-reveal"
            onClick={() => setFullAccess((v) => !v)}
            className={`mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[11px] font-bold ${skin.btnGhost}`}
          >
            <ShieldCheck size={13} /> {fullAccess ? 'Hide identity' : 'Reveal identity'}
          </button>
        )}
      </div>

      {!rows.length && (
        <div className={`${skin.card} px-3.5 py-4`} data-testid="clients-empty">
          <p className="text-[12.5px] font-extrabold">No client orders yet</p>
          <p className={`mt-0.5 text-[11px] font-semibold leading-relaxed ${skin.muted}`}>
            An order lands here the moment a client finishes an application in their own account.
          </p>
        </div>
      )}

      {rows.map((app) => {
        const open = openId === app.id;
        const showPii = maySeeIdentity && fullAccess;
        return (
          <div key={app.id} className={`${skin.card} overflow-hidden`} data-testid={`client-row-${app.id}`}>
            <button
              type="button"
              onClick={() => setOpenId(open ? null : app.id)}
              className="flex w-full min-w-0 items-center gap-2.5 px-3.5 py-3 text-left"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#006CE4]/10 text-[12px] font-black text-[#006CE4]">
                {app.clientName.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] font-extrabold">{app.clientName}</span>
                <span className={`mt-0.5 block truncate text-[10.5px] font-semibold ${skin.muted}`}>
                  {app.id} · {app.targetCountryName} · {STATUS_LABEL[app.status]}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-[12px] font-extrabold">${app.breakdown.totalUsd.toLocaleString()}</span>
                <span className={`mt-0.5 block text-[9.5px] font-bold uppercase tracking-wide ${skin.muted}`}>{date(app.createdAt)}</span>
              </span>
              <ChevronDown size={15} className={`shrink-0 transition ${open ? 'rotate-180' : ''}`} />
            </button>

            {open && (
              <div className="border-t border-[#0B2545]/8 px-3.5 py-3">
                <dl className="grid grid-cols-2 gap-2">
                  {[
                    ['Full name', app.applicant.fullName],
                    ['Passport', showPii ? app.applicant.passportNumber : mask(app.applicant.passportNumber)],
                    ['Date of birth', showPii ? app.applicant.dateOfBirth : '••••••'],
                    ['Passport expiry', showPii ? app.applicant.passportExpiry : '••••••'],
                    ['Nationality', app.applicant.nationalityIso2],
                    ['Category', app.category ?? '—'],
                  ].map(([label, value]) => (
                    <div key={label} className="min-w-0">
                      <dt className={`text-[9.5px] font-bold uppercase tracking-wide ${skin.muted}`}>{label}</dt>
                      <dd className="truncate text-[12px] font-bold">{value}</dd>
                    </div>
                  ))}
                </dl>

                <div className="mt-3">
                  <p className={`text-[9.5px] font-bold uppercase tracking-wide ${skin.muted}`}>History</p>
                  <ol className="mt-1 space-y-1">
                    {app.milestones.map((m) => (
                      <li key={m.key} className="flex items-center gap-2 text-[11.5px] font-semibold">
                        <span className={`h-1.5 w-1.5 rounded-full ${m.completedAt ? 'bg-[#059669]' : 'bg-[#0B2545]/20'}`} />
                        <span className={m.completedAt ? '' : skin.muted}>{m.label}</span>
                        <span className={`ml-auto text-[10px] font-bold ${skin.muted}`}>{m.completedAt ? date(m.completedAt) : '—'}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="mt-3">
                  <p className={`text-[9.5px] font-bold uppercase tracking-wide ${skin.muted}`}>Documents</p>
                  <p className="mt-1 flex items-center gap-1.5 text-[11.5px] font-semibold">
                    <FileText size={13} className="text-[#006CE4]" />
                    {app.kind === 'combo' ? 'Combo order — visa, flight and hotel assets' : 'Visa order'} ·{' '}
                    {app.breakdown.lines.length} priced lines
                  </p>
                </div>

                {!maySeeIdentity && (
                  <p className={`mt-3 text-[10.5px] font-semibold ${skin.muted}`}>
                    Passport and date of birth are hidden for your role. A super admin or senior manager can open them.
                  </p>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
