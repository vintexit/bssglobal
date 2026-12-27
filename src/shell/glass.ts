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
  page: 'bg-[#F5F8FC] text-[#0B2545]',
  card: 'rounded-[26px] border border-white/70 bg-white/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-1px_0_rgba(11,37,69,0.04),0_1px_2px_rgba(11,37,69,0.05),0_14px_34px_rgba(11,37,69,0.12)] backdrop-blur-[22px] backdrop-saturate-150',
  panel: 'rounded-[20px] border border-white/60 bg-white/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]',
  heading: 'text-[#0B2545]',
  body: 'text-[#0B2545]/85',
  muted: 'text-[#0B2545]/65',
  input:
    'rounded-xl border border-[#0B2545]/12 bg-white text-[#0B2545] placeholder:text-[#0B2545]/45 outline-none focus:ring-2 focus:ring-[#006CE4]/40',
  btnPrimary:
    'rounded-full bg-[#006CE4] text-white shadow-[0_8px_20px_rgba(0,108,228,0.35)] disabled:opacity-45',
  btnGhost: 'rounded-full border border-[#0B2545]/12 bg-white text-[#0B2545] disabled:opacity-45',
  chipBlue: 'bg-[#006CE4]/12 text-[#006CE4]',
  chipGreen: 'bg-[#059669]/12 text-[#059669]',
  chipCoral: 'bg-[#F97316]/14 text-[#C2560B]',
  chipNavy: 'bg-[#0B2545]/10 text-[#0B2545]',
  navCapsule: 'border-white/70 bg-white/72 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_1px_2px_rgba(11,37,69,0.06),0_12px_30px_rgba(11,37,69,0.14)] backdrop-blur-[24px] backdrop-saturate-150',
  navItemActive: 'text-[#006CE4]',
  navItemIdle: 'text-[#0B2545]/65',
};

const DARK: GlassSkin = {
  isDark: true,
  page: 'bg-[#05070C] text-white',
  card: 'rounded-[26px] border border-white/14 bg-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.18),inset_0_-1px_0_rgba(255,255,255,0.05),0_16px_38px_rgba(0,0,0,0.5)] backdrop-blur-[22px] backdrop-saturate-150',
  panel: 'rounded-[20px] border border-white/12 bg-white/[0.06] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]',
  heading: 'text-white',
  body: 'text-white/85',
  muted: 'text-white/65',
  input:
    'rounded-xl border border-white/20 bg-white/10 text-white placeholder:text-white/40 outline-none focus:ring-2 focus:ring-[#006CE4]/50',
  btnPrimary:
    'rounded-full bg-[#006CE4] text-white shadow-[0_8px_24px_rgba(0,108,228,0.5)] disabled:opacity-45',
  btnGhost: 'rounded-full border border-white/25 bg-white/10 text-white disabled:opacity-45',
  chipBlue: 'bg-[#006CE4]/25 text-[#7FB7FF]',
  chipGreen: 'bg-[#059669]/25 text-[#4ADE9E]',
  chipCoral: 'bg-[#F97316]/22 text-[#FFB27A]',
  chipNavy: 'bg-white/12 text-white/85',
  navCapsule: 'border-white/14 bg-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_12px_30px_rgba(0,0,0,0.55)] backdrop-blur-[24px] backdrop-saturate-150',
  navItemActive: 'text-[#7FB7FF]',
  navItemIdle: 'text-white/65',
};

export function glassSkin(theme: Theme): GlassSkin {
  return theme === 'dark' ? DARK : LIGHT;
}
