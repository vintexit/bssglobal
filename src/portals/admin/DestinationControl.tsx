/**
 * Which destinations the public site advertises.
 *
 * The storefront shows only what is switched on here. Thirteen are on by
 * default (src/data/featuredCountries.ts); switch any other country on and it
 * appears on the client home and in the visa grid immediately, switch it off
 * and it disappears. The catalogue itself is untouched, so the visa check keeps
 * covering every country.
 */

import { useEffect, useState } from 'react';
import type { ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { glassSkin } from '@/shell/glass';
import type { Theme } from '@/types/ecosystem';
import { activeDestinations, resetDestinations, subscribeDestinations, toggleDestination } from '@/services/destinationPolicy';

export function DestinationControl({ gateway, theme }: { gateway: ApiGateway; theme: Theme }) {
  const skin = glassSkin(theme);
  const state = useEcosystem(gateway);
  const [live, setLive] = useState<string[]>(() => activeDestinations());
  const [query, setQuery] = useState('');

  useEffect(() => subscribeDestinations(() => setLive(activeDestinations())), []);

  const rows = state.countries
    .filter((country) => country.name.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <section data-testid="admin-destinations" className={`${skin.card} p-4`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className={`flex items-center gap-1.5 text-[15px] font-extrabold ${skin.heading}`}>Live destinations</h2>
          <p className={`mt-0.5 text-[11px] font-semibold ${skin.muted}`}>
            {live.length} of {state.countries.length} shown on the client site
          </p>
        </div>
        <button
          type="button"
          data-testid="destinations-reset"
          onClick={() => setLive(resetDestinations())}
          className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${skin.btnGhost}`}
        >
          Reset to 13
        </button>
      </div>

      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Find a country"
        aria-label="Find a country"
        className={`mt-2.5 w-full px-3 py-2 text-[12px] font-semibold ${skin.input}`}
      />

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {rows.map((country) => {
          const on = live.includes(country.iso2);
          return (
            <button
              key={country.id}
              type="button"
              data-testid={`destination-toggle-${country.iso2}`}
              aria-pressed={on}
              onClick={() => setLive(toggleDestination(country.iso2))}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                on
                  ? 'border-transparent bg-[#006CE4] text-white'
                  : skin.isDark
                    ? 'border-white/15 bg-white/[0.06] text-white/60'
                    : 'border-[#0B2545]/12 bg-white text-[#0B2545]/55'
              }`}
            >
              {country.iso2} · {country.name}
            </button>
          );
        })}
      </div>
    </section>
  );
}
