/**
 * Client home — the landing page.
 *
 * One 3D banner carrying the BSS Global mark and the account entry, then the
 * live destinations only. Browsing here is promotional; the full visa check
 * with every country lives in its own Visa tab, so this page never becomes a
 * catalogue.
 */

import { useEffect, useState } from 'react';
import { ArrowRight, Globe2, ShieldCheck, Sparkles, UserRound } from 'lucide-react';
import type { ApiGateway } from '@/services/apiGateway';
import { useEcosystem } from '@/services/useEcosystem';
import { countryCrop, countrySlug, countryTint, destinationImage } from '@/data/destinationArt';
import { activeDestinations, subscribeDestinations } from '@/services/destinationPolicy';
import { openAuthModal, useClientAuth } from '@/services/clientAuth';
import { getCitizenOf, rulesForPassport } from '@/services/visaPolicy';
import { useMoney } from '@/services/currency';

export function HomeLanding({
  gateway,
  onOpenVisas,
  onOpenCountry,
  onOpenTrips,
}: {
  gateway: ApiGateway;
  onOpenVisas: () => void;
  onOpenCountry: (slug: string) => void;
  onOpenTrips: () => void;
}) {
  const usd = useMoney();
  const state = useEcosystem(gateway);
  const { user } = useClientAuth();
  const [live, setLive] = useState<string[]>(() => activeDestinations());

  useEffect(() => subscribeDestinations(() => setLive(activeDestinations())), []);

  const citizenOf = getCitizenOf();
  const cards = live
    .map((iso) => state.countries.find((c) => c.iso2 === iso))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  return (
    <>
      {/* ── 3D banner ─────────────────────────────────────────── */}
      <section
        data-testid="home-banner"
        className="relative overflow-hidden rounded-[26px] bg-[#0B2545] px-4 pb-5 pt-4 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_18px_44px_rgba(11,37,69,0.35)]"
      >
        <span className="pointer-events-none absolute -right-20 -top-24 h-60 w-60 rounded-full bg-[radial-gradient(circle_at_32%_30%,rgba(0,108,228,0.95),rgba(0,108,228,0.18)_58%,transparent_72%)] blur-2xl" />
        <span className="pointer-events-none absolute -bottom-28 -left-16 h-56 w-56 rounded-full bg-[radial-gradient(circle_at_42%_42%,rgba(5,150,105,0.65),transparent_70%)] blur-2xl" />
        <span className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent" />

        <div className="relative flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="grid h-11 w-11 place-items-center rounded-[14px] bg-white/12 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_8px_18px_rgba(0,0,0,0.28)] ring-1 ring-white/25">
              <Globe2 size={22} strokeWidth={2.2} />
            </span>
            <div>
              <p className="text-[17px] font-extrabold leading-none tracking-tight">BSS GLOBAL</p>
              <p className="mt-1 text-[9.5px] font-semibold uppercase tracking-[0.18em] text-white/55">
                Visa · Travel · Concierge
              </p>
            </div>
          </div>

          {/* account entry, right corner */}
          <button
            type="button"
            data-testid="home-account"
            onClick={user ? onOpenTrips : openAuthModal}
            className="flex shrink-0 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-1.5 text-[11px] font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3)] backdrop-blur-md"
          >
            {user ? (
              <>
                <span className="grid h-5 w-5 place-items-center rounded-full bg-[#006CE4] text-[9px] font-extrabold">
                  {user.fullName.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase()}
                </span>
                <span className="max-w-[62px] truncate">{user.fullName.split(' ')[0]}</span>
              </>
            ) : (
              <>
                <UserRound size={13} strokeWidth={2.4} />
                Sign in
              </>
            )}
          </button>
        </div>

        <h1 className="relative mt-5 max-w-[16rem] text-[25px] font-extrabold leading-[1.12] tracking-tight">
          Your visa, handled end to end.
        </h1>
        <p className="relative mt-1.5 max-w-[17rem] text-[12px] font-medium leading-relaxed text-white/70">
          Documents, application and embassy follow-up in one place. Upload once, we carry the file.
        </p>

        <div className="relative mt-4 flex items-center gap-2">
          <button
            type="button"
            data-testid="home-check-visa"
            onClick={onOpenVisas}
            className="flex items-center gap-1.5 rounded-full bg-white px-4 py-2.5 text-[12px] font-extrabold text-[#0B2545] shadow-[0_10px_24px_rgba(0,0,0,0.28)]"
          >
            Check a visa
            <ArrowRight size={14} strokeWidth={2.6} />
          </button>
          <span className="flex items-center gap-1 text-[10.5px] font-semibold text-white/60">
            <ShieldCheck size={13} strokeWidth={2.2} /> 24/7 concierge
          </span>
        </div>
      </section>

      {/* ── live destinations ─────────────────────────────────── */}
      <section className="mt-5">
        <div className="mb-2 flex items-end justify-between px-1">
          <h2 className="text-[15px] font-extrabold tracking-tight text-[#0B2545]">Where to next?</h2>
          <button
            type="button"
            onClick={onOpenVisas}
            className="flex min-h-11 items-center gap-1 px-1 text-[11.5px] font-bold text-[#006CE4]"
          >
            All visas <ArrowRight size={12} strokeWidth={2.6} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-x-2.5 gap-y-3 md:grid-cols-3 xl:grid-cols-4">
          {cards.map((country) => {
            const rules = rulesForPassport(country, citizenOf);
            const from = rules.length ? Math.min(...rules.map((r) => r.feeUsd)) : null;
            return (
              <button
                key={country.id}
                type="button"
                data-testid="home-country-card"
                onClick={() => onOpenCountry(countrySlug(country.name))}
                className="group text-left"
              >
                <div className="relative aspect-[3/4] max-h-[320px] min-h-[200px] overflow-hidden rounded-[20px] ring-1 ring-white/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_10px_26px_rgba(11,37,69,0.16)] transition-transform duration-200 group-hover:-translate-y-0.5">
                  <img
                    src={destinationImage(country.iso2)}
                    alt={`${country.name} destination`}
                    loading="lazy"
                    className="absolute inset-0 h-full w-full bg-[#E3EAF4] object-cover"
                    style={{ objectPosition: countryCrop(country.iso2) }}
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                  <span className="absolute inset-0" style={{ background: countryTint(country.iso2) }} />
                  <span className="absolute left-2 top-2 rounded-full bg-white/92 px-2 py-[3px] text-[10px] font-extrabold tracking-wide text-[#0B2545] shadow-sm">
                    {country.iso2}
                  </span>
                  <div className="absolute inset-x-2 bottom-2">
                    <div className="truncate text-[13px] font-extrabold leading-tight text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.55)]">
                      {country.name}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.08em] text-white/85">
                      <span>{rules.length} visa {rules.length === 1 ? 'type' : 'types'}</span>
                      {from !== null && (
                        <>
                          <span className="text-white/50">·</span>
                          <span>from {usd(from)}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {cards.length === 0 && (
          <p className="rounded-[18px] border border-dashed border-[#0B2545]/15 px-3 py-6 text-center text-[11.5px] font-semibold text-[#0B2545]/55">
            No destinations are live yet — switch some on from the admin portal.
          </p>
        )}

        <div className="mt-4 flex items-center gap-2 rounded-[18px] border border-white/70 bg-white/70 px-3 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-[22px]">
          <Sparkles size={15} className="shrink-0 text-[#006CE4]" />
          <p className="text-[11.5px] font-semibold leading-relaxed text-[#0B2545]/70">
            Not sure which visa fits? Ask the concierge and get the route, the documents and the total cost.
          </p>
        </div>
      </section>
    </>
  );
}
