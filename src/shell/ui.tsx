/**
 * Shared lightweight UI primitives for portal stub screens.
 * Every card carries `data-testid="portal-card"` — the Playwright
 * viewport suite asserts none of them clip or hide behind the nav.
 */

import type { ReactNode } from 'react';

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section
      data-testid="portal-card"
      className={`rounded-2xl border border-white/80 bg-white/90 p-4 shadow-[0_8px_24px_rgba(11,37,69,0.10)] ${className}`}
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
