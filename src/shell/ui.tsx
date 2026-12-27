/**
 * Shared UI primitives.
 * - Client portal (daylight theme): Card, SectionTitle, StatTile, Badge
 * - Cross-portal overlays: Sheet (bottom drawer), Modal, Switch, Toast
 *
 * NOTE: overlays use `fixed` positioning — mount them at portal-root
 * level (never inside a `backdrop-filter`/`transform` ancestor).
 */

import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

// ── Client daylight primitives ──────────────────────────────

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section
      data-testid="portal-card"
      className={`rounded-[22px] border border-white/70 bg-white/70 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-1px_0_rgba(11,37,69,0.04),0_1px_2px_rgba(11,37,69,0.05),0_14px_34px_rgba(11,37,69,0.12)] backdrop-blur-[22px] backdrop-saturate-150 ${className}`}
    >
      {children}
    </section>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2 flex items-center justify-between gap-2">
      <h2 className="text-[13px] font-bold uppercase tracking-wide text-[#0B2545]/60">{children}</h2>
      {right}
    </div>
  );
}

export function StatTile({
  label,
  value,
  accent = '#0B2545',
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <div className="flex-1 rounded-xl border border-[#0B2545]/10 bg-[#F4F7FB] px-3 py-2">
      <div className="text-[10px] font-semibold uppercase tracking-wide text-[#0B2545]/55">{label}</div>
      <div className="mt-0.5 text-[15px] font-bold tabular-nums" style={{ color: accent }}>
        {value}
      </div>
    </div>
  );
}

export function Badge({ children, tone = 'blue' }: { children: ReactNode; tone?: 'blue' | 'green' | 'coral' | 'navy' }) {
  const tones: Record<string, string> = {
    blue: 'bg-[#006CE4]/10 text-[#006CE4]',
    green: 'bg-[#059669]/10 text-[#059669]',
    coral: 'bg-[#F97316]/10 text-[#F97316]',
    navy: 'bg-[#0B2545]/10 text-[#0B2545]',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${tones[tone] ?? tones.blue}`}>
      {children}
    </span>
  );
}

// ── Overlay primitives (all portals) ────────────────────────

function Scrim({
  onClose,
  children,
  align,
  bare,
}: {
  onClose: () => void;
  children: ReactNode;
  align: 'bottom' | 'center';
  bare?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex ${align === 'bottom' ? 'items-end' : 'items-center'} justify-center bg-[#0B2545]/45 backdrop-blur-[2px] ${bare ? '' : 'p-3'}`}
      data-testid="overlay-scrim"
      onClick={onClose}
      role="presentation"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={bare ? 'w-full' : 'w-full max-w-[430px] sm:max-w-[560px] lg:max-w-[680px]'}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function Sheet({
  title,
  onClose,
  children,
  testId,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  testId?: string;
}) {
  return (
    <Scrim onClose={onClose} align="bottom">
      <div
        data-testid={testId}
        role="dialog"
        aria-label={title}
        className="max-h-[82dvh] overflow-y-auto rounded-t-3xl border border-white/70 bg-white p-4 shadow-[0_-16px_48px_rgba(11,37,69,0.35)]"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-[15px] font-extrabold text-[#0B2545]">{title}</h3>
          <button
            type="button"
            aria-label="Close"
            data-testid="dialog-close"
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-full border border-[#0B2545]/12 bg-[#F4F7FB] text-[#0B2545]"
          >
            <X size={15} strokeWidth={2.6} />
          </button>
        </div>
        {children}
      </div>
    </Scrim>
  );
}

export function Modal({
  title,
  onClose,
  children,
  testId,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  testId?: string;
}) {
  return (
    <Scrim onClose={onClose} align="center">
      <div
        data-testid={testId}
        role="dialog"
        aria-label={title}
        className="max-h-[82dvh] overflow-y-auto rounded-3xl border border-white/70 bg-white p-4 shadow-[0_24px_64px_rgba(11,37,69,0.4)]"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-[15px] font-extrabold text-[#0B2545]">{title}</h3>
          <button
            type="button"
            aria-label="Close"
            data-testid="dialog-close"
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-full border border-[#0B2545]/12 bg-[#F4F7FB] text-[#0B2545]"
          >
            <X size={15} strokeWidth={2.6} />
          </button>
        </div>
        {children}
      </div>
    </Scrim>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  disabled = false,
  testId,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
  testId?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      data-testid={testId}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? 'bg-[#059669]' : 'bg-[#0B2545]/25'} disabled:opacity-45`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`}
      />
    </button>
  );
}

export function Toast({ message, tone = 'green' }: { message: string; tone?: 'green' | 'coral' }) {
  return createPortal(
    <div
      data-testid="toast"
      className={`pointer-events-none fixed bottom-[96px] left-1/2 z-[60] w-[calc(100%-48px)] max-w-[400px] -translate-x-1/2 rounded-2xl px-4 py-2.5 text-center text-[12px] font-bold shadow-[0_16px_40px_rgba(11,37,69,0.3)] ${
        tone === 'green' ? 'bg-[#059669] text-white' : 'bg-[#F97316] text-white'
      }`}
    >
      {message}
    </div>,
    document.body,
  );
}

/**
 * ChatSheet — a conversation, not a popup.
 *
 * On a phone it is the whole screen, so the thread scrolls on its own and the
 * composer never drifts out of reach. On a desk it is a tall panel. The body is
 * a flex column: the caller drops a `flex-1 min-h-0 overflow-y-auto` thread and
 * a footer, and neither fights the other for the scroll.
 */
export function ChatSheet({
  title,
  subtitle,
  onClose,
  children,
  testId,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  testId?: string;
}) {
  return (
    <Scrim onClose={onClose} align="bottom" bare>
      <div
        data-testid={testId}
        role="dialog"
        aria-label={title}
        className="mx-auto flex h-[100dvh] w-full max-w-[560px] flex-col overflow-hidden rounded-t-[26px] border border-white/70 bg-white shadow-[0_-16px_48px_rgba(11,37,69,0.35)] sm:h-[min(82dvh,680px)] sm:rounded-[26px] sm:mb-3"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#0B2545]/8 px-4 pb-2 pt-[max(12px,env(safe-area-inset-top))]">
          <div className="min-w-0">
            <h3 className="truncate text-[15px] font-extrabold leading-tight text-[#0B2545]">{title}</h3>
            {subtitle && <p className="truncate text-[10.5px] font-semibold text-[#0B2545]/55">{subtitle}</p>}
          </div>
          <button
            type="button"
            aria-label="Close"
            data-testid="dialog-close"
            onClick={onClose}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[#0B2545]/12 bg-[#F4F7FB] text-[#0B2545]"
          >
            <X size={17} strokeWidth={2.6} />
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      </div>
    </Scrim>
  );
}
