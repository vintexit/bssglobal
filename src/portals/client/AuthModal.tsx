/**
 * Client Auth Modal — Create Account / Sign In / One-Click Demo Login.
 *
 * 16px inputs everywhere (no iOS zoom), wired to Supabase Auth when
 * configured with a seamless local-session fallback. Launched from the
 * client header, from the My Trips / Office gate, and from checkout.
 */

import { useState } from 'react';
import { Loader2, LockKeyhole, Sparkles, UserPlus } from 'lucide-react';
import { FIXTURE_COUNTRIES } from '@/data/fixtures';
import {
  closeAuthModal,
  demoLogin,
  signIn,
  signUp,
  useClientAuth,
} from '@/services/clientAuth';
import { demoModeEnabled } from '@/services/productionFlags';
import { openLegalModal } from '@/portals/client/SiteFooter';
import { Sheet } from '@/shell/ui';

const NATIONALITIES = [...FIXTURE_COUNTRIES].sort((a, b) => a.name.localeCompare(b.name));

export function AuthModal() {
  const { modalOpen } = useClientAuth();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [nationality, setNationality] = useState('BD');
  const [password, setPassword] = useState('');
  const [identifier, setIdentifier] = useState('');

  if (!modalOpen) return null;

  const inputClass =
    'w-full rounded-xl border border-[#0B2545]/12 bg-[#F4F7FB] px-3 py-2.5 text-[16px] font-semibold text-[#0B2545] outline-none focus:border-[#006CE4]/50';

  const run = async (fn: () => Promise<unknown> | unknown) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong — please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      title={mode === 'signup' ? 'Create your BSS Global account' : 'Sign in to BSS Global'}
      testId="auth-modal"
      onClose={closeAuthModal}
    >
      <p className="mb-3 text-[11px] font-semibold leading-snug text-[#0B2545]/60">
        {mode === 'signup'
          ? 'A genuine email is required — visa checks and briefs are tied to it.'
          : 'Your files, checks and briefs live in your own account.'}
      </p>
      {/* mode switch */}
      <div className="mb-3 flex gap-1.5">
        <button
          type="button"
          data-testid="auth-mode-signin"
          onClick={() => {
            setMode('signin');
            setError(null);
          }}
          className={`flex-1 rounded-full py-2 text-[12px] font-bold ${
            mode === 'signin' ? 'bg-[#0B2545] text-white' : 'border border-[#0B2545]/12 bg-white text-[#0B2545]/70'
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          data-testid="auth-mode-signup"
          onClick={() => {
            setMode('signup');
            setError(null);
          }}
          className={`flex-1 rounded-full py-2 text-[12px] font-bold ${
            mode === 'signup' ? 'bg-[#0B2545] text-white' : 'border border-[#0B2545]/12 bg-white text-[#0B2545]/70'
          }`}
        >
          Create Account
        </button>
      </div>

      {mode === 'signup' ? (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            void run(() => signUp({ fullName, email, phone, nationalityIso2: nationality, password }));
          }}
        >
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-[#0B2545]/50">Full Name</label>
            <input data-testid="signup-name" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Your full name" className={inputClass} />
          </div>
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-[#0B2545]/50">Email</label>
            <input data-testid="signup-email" required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className={inputClass} />
          </div>
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-[#0B2545]/50">Phone Number</label>
            <input data-testid="signup-phone" required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+880 1XXX XXXXXX" className={inputClass} />
          </div>
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-[#0B2545]/50">Passport Nationality</label>
            <select data-testid="signup-nationality" value={nationality} onChange={(e) => setNationality(e.target.value)} className={inputClass}>
              {NATIONALITIES.map((c) => (
                <option key={c.iso2} value={c.iso2}>
                  {c.name} ({c.iso2})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-[#0B2545]/50">Password</label>
            <input data-testid="signup-password" required type="password" minLength={4} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 4 characters" className={inputClass} />
          </div>

          {error && (
            <div data-testid="auth-error" className="rounded-xl border border-[#F97316]/30 bg-[#F97316]/10 px-3 py-2 text-[11px] font-bold text-[#C2560B]">
              {error}
            </div>
          )}

          <button
            type="submit"
            data-testid="signup-submit"
            disabled={busy}
            className="flex min-h-12 w-full items-center justify-center gap-1.5 rounded-full bg-[#006CE4] px-4 text-[13px] font-extrabold text-white shadow-[0_10px_26px_rgba(0,108,228,0.35)] disabled:opacity-60"
          >
            {busy ? <Loader2 size={15} className="animate-spin" /> : <UserPlus size={15} strokeWidth={2.5} />}
            Create Account
          </button>
        </form>
      ) : (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            void run(() => signIn(identifier, password));
          }}
        >
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-[#0B2545]/50">Email or Phone</label>
            <input data-testid="signin-identifier" required value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="you@example.com or phone" className={inputClass} />
          </div>
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-[#0B2545]/50">Password</label>
            <input data-testid="signin-password" required type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" className={inputClass} />
          </div>

          {error && (
            <div data-testid="auth-error" className="rounded-xl border border-[#F97316]/30 bg-[#F97316]/10 px-3 py-2 text-[11px] font-bold text-[#C2560B]">
              {error}
            </div>
          )}

          <button
            type="submit"
            data-testid="signin-submit"
            disabled={busy}
            className="flex min-h-12 w-full items-center justify-center gap-1.5 rounded-full bg-[#0B2545] px-4 text-[13px] font-extrabold text-white shadow-[0_10px_26px_rgba(11,37,69,0.3)] disabled:opacity-60"
          >
            {busy ? <Loader2 size={15} className="animate-spin" /> : <LockKeyhole size={15} strokeWidth={2.5} />}
            Sign In
          </button>

          {demoModeEnabled() && (
            <>
              <div className="flex items-center gap-2 py-1">
                <span className="h-px flex-1 bg-[#0B2545]/10" />
                <span className="text-[9px] font-bold uppercase tracking-wide text-[#0B2545]/40">or</span>
                <span className="h-px flex-1 bg-[#0B2545]/10" />
              </div>

              <button
                type="button"
                data-testid="demo-login-btn"
                onClick={() => demoLogin()}
                className="flex w-full items-center justify-center gap-1.5 rounded-full border border-[#006CE4]/30 bg-[#006CE4]/10 py-2.5 text-[12px] font-extrabold text-[#006CE4]"
              >
                <Sparkles size={14} strokeWidth={2.5} /> One-Click Demo Client Login
              </button>
            </>
          )}
        </form>
      )}

      <p className="mt-3 text-center text-[9px] font-semibold leading-relaxed text-[#0B2545]/45">
        By continuing you agree to the{' '}
        <button
          type="button"
          data-testid="auth-terms-link"
          onClick={() => openLegalModal('concierge')}
          className="font-bold text-[#006CE4] underline underline-offset-2"
        >
          BSS Global concierge terms
        </button>
        .{' '}
        {demoModeEnabled()
          ? 'Demo data is clearly labeled; your session stays on this device unless Supabase Auth is connected.'
          : 'Your session is managed securely on this device.'}
      </p>
    </Sheet>
  );
}
