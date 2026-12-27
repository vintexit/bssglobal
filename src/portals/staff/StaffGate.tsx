/**
 * StaffGate — mandatory auth screen for /admin and /cockpit in production
 * mode. Demo mode (?demo=true or VITE_DEMO_MODE=true) skips it entirely.
 */

import { useState, type FormEvent } from 'react';
import { Loader2, LockKeyhole, ShieldCheck } from 'lucide-react';
import type { ApiGateway } from '@/services/apiGateway';
import { getStaffSession, signInStaff, signOutStaff, useStaffAuth } from '@/services/staffAuth';

export default function StaffGate({ portal, gateway }: { portal: 'admin' | 'cockpit'; gateway: ApiGateway }) {
  const { user } = useStaffAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const locked = user !== null; // signed in, but this portal needs a higher role

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await signInStaff(email, password);
    if (result.ok) {
      const sessionUser = getStaffSession();
      if (sessionUser) gateway.switchRole(sessionUser.role);
    } else {
      setError(result.error ?? 'Sign-in failed.');
    }
    setBusy(false);
  };

  return (
    <div data-testid="staff-login-gate" className="mx-auto w-full max-w-[420px] px-0.5 pt-3 sm:pt-6">
      <div className="rounded-[20px] border border-white/12 bg-white/[0.06] p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-[#7C5CFF]/15 text-[#B9AEFF]">
            <ShieldCheck size={20} strokeWidth={2.4} />
          </span>
          <div>
            <h2 className="text-[16px] font-extrabold leading-tight text-white">
              Sign in to the {portal === 'admin' ? 'admin panel' : 'cockpit'}
            </h2>
            <p className="text-[10.5px] font-semibold text-white/55">
              {portal === 'admin' ? '/admin requires a super_admin account.' : '/cockpit requires an authorized staff account.'}
            </p>
          </div>
        </div>

        {locked ? (
          <div className="mt-4">
            <p className="rounded-xl border border-amber-400/30 bg-amber-500/12 px-3 py-2 text-[11.5px] font-semibold text-amber-100" data-testid="staff-role-denied">
              Signed in as {user.email} ({user.role.replace('_', ' ')}) — this role cannot open /{portal}.
            </p>
            <button
              type="button"
              data-testid="staff-signout-btn"
              onClick={() => {
                signOutStaff();
                setError(null);
              }}
              className="mt-3 w-full rounded-full border border-white/15 bg-white/8 py-2.5 text-[12px] font-bold text-white"
            >
              Sign out and switch account
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-2.5">
            <label className="block text-[10px] font-bold uppercase tracking-wide text-white/55">
              Staff email
              <input
                type="email"
                data-testid="staff-email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
                placeholder="name@bssglobal.app"
                className="mt-1 h-11 w-full rounded-xl border border-white/12 bg-white/8 px-3 text-[16px] font-semibold text-white placeholder:text-white/35 outline-none"
              />
            </label>
            <label className="block text-[10px] font-bold uppercase tracking-wide text-white/55">
              Password
              <span className="relative mt-1 block">
                <input
                  type={showPassword ? 'text' : 'password'}
                  data-testid="staff-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="h-12 w-full rounded-xl border border-white/12 bg-white/8 pl-3 pr-14 text-[16px] font-semibold text-white placeholder:text-white/35 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-1 top-1 h-10 rounded-lg px-2.5 text-[10.5px] font-bold uppercase tracking-wide text-white/55"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </span>
            </label>
            {error && (
              <p role="alert" data-testid="staff-login-error" className="rounded-lg border border-rose-400/30 bg-rose-500/12 px-2.5 py-1.5 text-[11px] font-semibold text-rose-200">
                {error}
              </p>
            )}
            <button
              type="submit"
              data-testid="staff-login-submit"
              disabled={busy}
              className="flex min-h-12 w-full items-center justify-center gap-1.5 rounded-full bg-[#7C5CFF] px-4 text-[13px] font-extrabold text-white disabled:opacity-60"
            >
              {busy ? <Loader2 size={14} className="animate-spin" /> : <LockKeyhole size={14} strokeWidth={2.5} />}
              Sign in
            </button>
          </form>
        )}

        <p className="mt-3 text-[10px] font-semibold leading-relaxed text-white/45">
          Signed in with your staff email. Once you are in, your profile, email and password live under{' '}
          <span className="font-bold text-white/70">Team &amp; security → My account</span>.
        </p>
      </div>
    </div>
  );
}
