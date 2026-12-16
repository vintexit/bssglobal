/**
 * GlassBackdrop — vibrant flowing light orbs + fine architectural
 * grid BEHIND the liquid-glass cards, so light visibly refracts and
 * reflects through the clear water-drop surfaces in both modes.
 */

import type { Theme } from '@/types/ecosystem';

const ORBS: ReadonlyArray<{ color: string; size: number; top: string; left: string; delay: string; darkOpacity: number }> = [
  { color: '#006CE4', size: 520, top: '-120px', left: '-100px', delay: '0s', darkOpacity: 0.5 },
  { color: '#059669', size: 430, top: '38%', left: '58%', delay: '-6s', darkOpacity: 0.38 },
  { color: '#F97316', size: 360, top: '68%', left: '-60px', delay: '-11s', darkOpacity: 0.3 },
  { color: '#6D5DF2', size: 300, top: '-40px', left: '62%', delay: '-3s', darkOpacity: 0.32 },
];

export function GlassBackdrop({ theme }: { theme: Theme }) {
  const dark = theme === 'dark';
  const gridColor = dark ? 'rgba(126,178,255,0.16)' : 'rgba(11,37,69,0.10)';
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden" style={{ zIndex: 0 }}>
      {/* fine architectural grid */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `linear-gradient(${gridColor} 1px, transparent 1px), linear-gradient(90deg, ${gridColor} 1px, transparent 1px)`,
          backgroundSize: '44px 44px',
        }}
      />
      {/* flowing depth orbs */}
      {ORBS.map((orb) => (
        <div
          key={orb.color}
          className="bss-orb absolute rounded-full"
          style={{
            width: orb.size,
            height: orb.size,
            top: orb.top,
            left: orb.left,
            background: `radial-gradient(circle at 32% 28%, ${orb.color}${dark ? 'CC' : '55'}, ${orb.color}${dark ? '22' : '10'} 62%, transparent 75%)`,
            filter: 'blur(46px)',
            opacity: dark ? orb.darkOpacity : 0.65,
            animationDelay: orb.delay,
          }}
        />
      ))}
    </div>
  );
}
