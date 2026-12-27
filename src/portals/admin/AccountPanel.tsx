/**
 * My account — the staff member's own page.
 *
 * Profile, email and password, all through Supabase Auth with the signed-in
 * token: the panel can never widen a role, only the person's own details.
 * Written mobile-first, because an admin fixes a password from a phone.
 */

import { useState, type FormEvent } from 'react';
import { CheckCircle2, KeyRound, Loader2, LogOut, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { glassSkin } from '@/shell/glass';
import type { Theme } from '@/types/ecosystem';
import {
  changeStaffPassword,
  getStaffAccount,
  requestStaffEmailChange,
  signOutEverywhere,
  signOutStaff,
  updateStaffName,
  type AccountResult,
} from '@/services/staffAuth';

const ROLE_LABEL: Record<string, string> = {
  super_admin: 'Super admin',
  senior_manager: 'Senior manager',
  work_permit_b2b: 'Work permit / B2B',
  visa_consultant: 'Visa consultant',
};

const ROLE_CAN: Record<string, string[]> = {
  super_admin: ['Every section, including Staff & access, Audit log, AI brain and API & SIP', 'Set roles and portal access', 'Read the audit trail and the live keys'],
  senior_manager: ['Operations, clients & calls, money', 'The cockpit: live calls, hand-offs, e-Visa bot', 'Files, renewals and the office desk'],
  work_permit_b2b: ['B2B employers and demand letters', 'Files, renewals and the office desk', 'Candidate batches'],
  visa_consultant: ['The visa check queue', 'Files and the document vault', 'Renewal radar'],
};

function initials(name: string, email: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0]![0]! + parts[1]![0]!).toUpperCase();
  return (name.trim() || email).slice(0, 2).toUpperCase();
}

export function AccountPanel({ theme }: { theme: Theme }) {
  const skin = glassSkin(theme);
  const account = getStaffAccount();
  const [name, setName] = useState(account?.fullName ?? '');
  const [email, setEmail] = useState('');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null);

  const run = async (key: string, fn: () => Promise<AccountResult>) => {
    setBusy(key);
    setNotice(null);
    const result = await fn();
    setBusy(null);
    if (result.ok) setNotice({ tone: 'ok', text: result.message ?? 'Saved.' });
    else setNotice({ tone: 'bad', text: result.error ?? 'That did not go through.' });
  };

  if (!account) {
    return (
      <section data-testid="admin-account-panel" className={`rounded-[18px] p-4 ${skin.card}`}>
        <div className="flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-[#006CE4]/12 text-[#006CE4]">
            <UserRound size={18} />
          </span>
          <div className="min-w-0">
            <h2 className={`text-[14px] font-extrabold ${skin.heading}`}>No staff account on this device</h2>
            <p className={`text-[11px] font-semibold ${skin.muted}`}>Sign in with your staff email to see your profile, email and password here.</p>
          </div>
        </div>
      </section>
    );
  }

  const field = `mt-1 h-12 w-full rounded-xl border border-[#0B2545]/12 bg-white px-3 text-[16px] font-semibold text-[#0B2545] outline-none focus:border-[#006CE4]/50`;
  const label = `block text-[10px] font-bold uppercase tracking-wide ${skin.muted}`;
  const primary = 'mt-2 flex min-h-12 w-full items-center justify-center gap-1.5 rounded-full bg-[#006CE4] px-4 text-[13px] font-extrabold text-white disabled:opacity-60';
  const secondary = `flex min-h-12 w-full items-center justify-center gap-1.5 rounded-full px-4 text-[12.5px] font-extrabold ${skin.btnGhost}`;
  const until = account.signedInUntil ? new Date(account.signedInUntil) : null;

  return (
    <div data-testid="admin-account-panel" className="space-y-3">
      {notice && (
        <p
          role="status"
          className={`flex items-start gap-1.5 rounded-xl px-3 py-2 text-[11.5px] font-bold ${
            notice.tone === 'ok' ? 'bg-[#059669]/12 text-[#047857]' : 'bg-[#F97316]/12 text-[#C2560B]'
          }`}
        >
          {notice.tone === 'ok' && <CheckCircle2 size={14} className="mt-0.5 shrink-0" />}
          {notice.text}
        </p>
      )}

      {/* who you are */}
      <section className={`rounded-[18px] p-4 ${skin.card}`}>
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#0B2545] text-[14px] font-black text-white">
            {initials(account.fullName, account.email)}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className={`truncate text-[15px] font-extrabold ${skin.heading}`}>{account.fullName}</h2>
            <p className={`truncate text-[11.5px] font-semibold ${skin.muted}`}>{account.email}</p>
          </div>
          <span className="shrink-0 rounded-full bg-[#7C5CFF]/12 px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-[#7C5CFF]">
            {ROLE_LABEL[account.role] ?? account.role}
          </span>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-[#0B2545]/4 px-2.5 py-2">
            <dt className={`text-[9.5px] font-bold uppercase tracking-wide ${skin.muted}`}>Staff ID</dt>
            <dd className={`mt-0.5 truncate text-[11px] font-bold ${skin.heading}`}>{account.id.slice(0, 8)}…</dd>
          </div>
          <div className="rounded-xl bg-[#0B2545]/4 px-2.5 py-2">
            <dt className={`text-[9.5px] font-bold uppercase tracking-wide ${skin.muted}`}>Signed in until</dt>
            <dd className={`mt-0.5 truncate text-[11px] font-bold ${skin.heading}`}>
              {until ? until.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'this session'}
            </dd>
          </div>
        </dl>
      </section>

      {/* name */}
      <section className={`rounded-[18px] p-4 ${skin.card}`}>
        <h3 className={`flex items-center gap-1.5 text-[12.5px] font-extrabold ${skin.heading}`}>
          <UserRound size={14} className="text-[#006CE4]" /> Your name
        </h3>
        <p className={`mt-0.5 text-[10.5px] font-semibold ${skin.muted}`}>Shown on briefs and in the audit log.</p>
        <form
          className="mt-2"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            void run('name', () => updateStaffName(name));
          }}
        >
          <label className={label}>
            Full name
            <input data-testid="account-name" value={name} onChange={(e) => setName(e.target.value)} className={field} placeholder="Your full name" />
          </label>
          <button type="submit" data-testid="account-save-name" disabled={busy === 'name'} className={primary}>
            {busy === 'name' ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />} Save name
          </button>
        </form>
      </section>

      {/* email */}
      <section className={`rounded-[18px] p-4 ${skin.card}`}>
        <h3 className={`flex items-center gap-1.5 text-[12.5px] font-extrabold ${skin.heading}`}>
          <Mail size={14} className="text-[#006CE4]" /> Email address
        </h3>
        <p className={`mt-0.5 text-[10.5px] font-semibold ${skin.muted}`}>
          Now {account.email}. Supabase sends a confirmation link to the new address; nothing changes until you open it.
        </p>
        <form
          className="mt-2"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            void run('email', () => requestStaffEmailChange(email));
          }}
        >
          <label className={label}>
            New email
            <input
              type="email"
              data-testid="account-email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              className={field}
              placeholder="you@bssglobal.com"
            />
          </label>
          <button type="submit" data-testid="account-save-email" disabled={busy === 'email'} className={primary}>
            {busy === 'email' ? <Loader2 size={15} className="animate-spin" /> : <Mail size={15} />} Send confirmation
          </button>
        </form>
      </section>

      {/* password */}
      <section className={`rounded-[18px] p-4 ${skin.card}`}>
        <h3 className={`flex items-center gap-1.5 text-[12.5px] font-extrabold ${skin.heading}`}>
          <KeyRound size={14} className="text-[#006CE4]" /> Password
        </h3>
        <p className={`mt-0.5 text-[10.5px] font-semibold ${skin.muted}`}>At least 8 characters. Your current password is checked first.</p>
        <form
          className="mt-2 space-y-2"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            if (next !== confirm) {
              setNotice({ tone: 'bad', text: 'The two new passwords do not match.' });
              return;
            }
            void run('password', () => changeStaffPassword(current, next));
          }}
        >
          <label className={label}>
            Current password
            <input
              type="password"
              data-testid="account-current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              autoComplete="current-password"
              className={field}
              placeholder="••••••••"
            />
          </label>
          <label className={label}>
            New password
            <input
              type="password"
              data-testid="account-new-password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
              autoComplete="new-password"
              className={field}
              placeholder="At least 8 characters"
            />
          </label>
          <label className={label}>
            Repeat new password
            <input
              type="password"
              data-testid="account-confirm-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              className={field}
              placeholder="Same again"
            />
          </label>
          <button type="submit" data-testid="account-save-password" disabled={busy === 'password'} className={primary}>
            {busy === 'password' ? <Loader2 size={15} className="animate-spin" /> : <KeyRound size={15} />} Change password
          </button>
        </form>
      </section>

      {/* what this role may do */}
      <section className={`rounded-[18px] p-4 ${skin.card}`}>
        <h3 className={`flex items-center gap-1.5 text-[12.5px] font-extrabold ${skin.heading}`}>
          <ShieldCheck size={14} className="text-[#006CE4]" /> What this account can do
        </h3>
        <ul className="mt-1.5 space-y-1">
          {(ROLE_CAN[account.role] ?? []).map((line) => (
            <li key={line} className={`flex gap-1.5 text-[11px] font-semibold leading-snug ${skin.muted}`}>
              <CheckCircle2 size={12} className="mt-0.5 shrink-0 text-[#059669]" />
              {line}
            </li>
          ))}
        </ul>
        <p className={`mt-2 text-[10px] font-semibold ${skin.muted}`}>
          Roles are set by a super admin in Staff &amp; access. You cannot widen your own.
        </p>
      </section>

      {/* sessions */}
      <section className={`rounded-[18px] p-4 ${skin.card}`}>
        <h3 className={`flex items-center gap-1.5 text-[12.5px] font-extrabold ${skin.heading}`}>
          <LogOut size={14} className="text-[#006CE4]" /> Sessions
        </h3>
        <div className="mt-2 space-y-2">
          <button
            type="button"
            data-testid="account-signout"
            onClick={() => signOutStaff()}
            className={secondary}
          >
            <LogOut size={14} /> Sign out of this device
          </button>
          <button
            type="button"
            data-testid="account-signout-all"
            disabled={busy === 'all'}
            onClick={() => void run('all', () => signOutEverywhere())}
            className={secondary}
          >
            {busy === 'all' ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />} Sign out of every device
          </button>
        </div>
      </section>
    </div>
  );
}
