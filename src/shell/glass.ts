/**
 * glass.ts — True Reflective Water-Drop Liquid Glass design tokens.
 * ─────────────────────────────────────────────────────────────
 * Per spec: crystal-clear refraction (`blur(1.5px) contrast(1.1)
 * saturate(1.45)` — NEVER heavy milky blur), curved specular
 * water-meniscus inset highlights, in both Light (#EEF3FA canvas)
 * and Dark (#05070C canvas) modes. The Client portal stays in the
 * clean daylight brand theme and does not use these skins.
 */

import type { Theme } from '@/types/ecosystem';

export interface GlassSkin {
  isDark: boolean;
  /** Portal canvas. */
  page: string;
  /** Glass card: clear refraction + specular meniscus rim. */
  card: string;
  /** Solid-ish panel nested inside a glass card. */
  panel: string;
  heading: string;
  body: string;
  muted: string;
  input: string;
  btnPrimary: string;
  btnGhost: string;
  chipBlue: string;
  chipGreen: string;
  chipCoral: string;
  chipNavy: string;
  navCapsule: string;
  navItemActive: string;
  navItemIdle: string;
}

const LIGHT: GlassSkin = {
  isDark: false,
  page: 'bg-[#EEF3FA] text-[#0B2545]',
  card: 'rounded-3xl border border-white/85 bg-white/35 shadow-[inset_0_2px_3px_rgba(255,255,255,0.9),inset_0_-2px_4px_rgba(255,255,255,0.18),0_12px_32px_rgba(0,0,0,0.15)] backdrop-blur-[1.5px] backdrop-contrast-[110%] backdrop-saturate-[145%]',
  panel: 'rounded-2xl border border-white/70 bg-white/55',
  heading: 'text-[#0B2545]',
  body: 'text-[#0B2545]/80',
  muted: 'text-[#0B2545]/55',
  input:
    'rounded-xl border border-white/80 bg-white/70 text-[#0B2545] placeholder:text-[#0B2545]/40 outline-none focus:ring-2 focus:ring-[#006CE4]/40',
  btnPrimary:
    'rounded-full bg-[#006CE4] text-white shadow-[0_8px_20px_rgba(0,108,228,0.35)] disabled:opacity-45',
  btnGhost: 'rounded-full border border-white/80 bg-white/60 text-[#0B2545] disabled:opacity-45',
  chipBlue: 'bg-[#006CE4]/12 text-[#006CE4]',
  chipGreen: 'bg-[#059669]/12 text-[#059669]',
  chipCoral: 'bg-[#F97316]/14 text-[#C2560B]',
  chipNavy: 'bg-[#0B2545]/10 text-[#0B2545]',
  navCapsule: 'border-white/80 bg-white/90 shadow-[0_12px_32px_rgba(11,37,69,0.28)]',
  navItemActive: 'text-[#006CE4]',
  navItemIdle: 'text-[#0B2545]/70',
};

const DARK: GlassSkin = {
  isDark: true,
  page: 'bg-[#05070C] text-white',
  card: 'rounded-3xl border border-white/[0.34] bg-white/[0.06] shadow-[inset_0_2px_3px_rgba(255,255,255,0.20),inset_0_-2px_4px_rgba(255,255,255,0.10),0_12px_32px_rgba(0,0,0,0.45)] backdrop-blur-[1.5px] backdrop-contrast-[110%] backdrop-saturate-[145%]',
  panel: 'rounded-2xl border border-white/15 bg-white/[0.07]',
  heading: 'text-white',
  body: 'text-white/80',
  muted: 'text-white/55',
  input:
    'rounded-xl border border-white/20 bg-white/10 text-white placeholder:text-white/40 outline-none focus:ring-2 focus:ring-[#006CE4]/50',
  btnPrimary:
    'rounded-full bg-[#006CE4] text-white shadow-[0_8px_24px_rgba(0,108,228,0.5)] disabled:opacity-45',
  btnGhost: 'rounded-full border border-white/25 bg-white/10 text-white disabled:opacity-45',
  chipBlue: 'bg-[#006CE4]/25 text-[#7FB7FF]',
  chipGreen: 'bg-[#059669]/25 text-[#4ADE9E]',
  chipCoral: 'bg-[#F97316]/22 text-[#FFB27A]',
  chipNavy: 'bg-white/12 text-white/85',
  navCapsule: 'border-white/20 bg-[rgba(15,23,42,0.85)] shadow-[0_12px_32px_rgba(0,0,0,0.55)]',
  navItemActive: 'text-[#7FB7FF]',
  navItemIdle: 'text-white/70',
};

export function glassSkin(theme: Theme): GlassSkin {
  return theme === 'dark' ? DARK : LIGHT;
}
