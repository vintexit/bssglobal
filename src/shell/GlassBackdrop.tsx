/**
 * GlassBackdrop — the canvas the whole system sits on.
 *
 * Clean by design: no animated orbs, no grid, no colour wash behind the text.
 * A single soft vertical gradient gives the page depth without competing with
 * the content, which is what made the old backdrop read as noise and pushed
 * text contrast down.
 */

import type { Theme } from '@/types/ecosystem';

export function GlassBackdrop({ theme }: { theme: Theme }) {
  const dark = theme === 'dark';
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0"
      style={{
        zIndex: 0,
        background: dark
          ? 'linear-gradient(180deg, #05070C 0%, #0A101B 55%, #070B12 100%)'
          : 'linear-gradient(180deg, #F8FAFD 0%, #F2F6FB 55%, #EDF2F8 100%)',
      }}
    />
  );
}
