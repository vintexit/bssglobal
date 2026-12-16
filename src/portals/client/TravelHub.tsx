/**
 * Flights & Hotels — ShareTrip-style travel hub with interactive
 * search over the fixture inventory (swap point: Amadeus/Duffel
 * via apiGateway — never exposed to the client UI).
 */

import { useMemo, useState } from 'react';
import { Building2, Plane, Search, Star, Timer } from 'lucide-react';
import { FIXTURE_FLIGHTS, FIXTURE_HOTELS } from '@/data/fixtures';
import { Badge, Card, SectionTitle } from '@/shell/ui';

const usd = (n: number) => `$${n.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;

const DESTINATIONS = [
  { iso2: 'ALL', label: '🌍 Anywhere' },
  { iso2: 'AE', label: '🇦🇪 Dubai' },
  { iso2: 'QA', label: '🇶🇦 Doha' },
  { iso2: 'TR', label: '🇹🇷 Istanbul' },
  { iso2: 'GB', label: '🇬🇧 London' },
  { iso2: 'MY', label: '🇲🇾 Kuala Lumpur' },
  { iso2: 'TH', label: '🇹🇭 Bangkok' },
  { iso2: 'SA', label: '🇸🇦 Jeddah' },
];

export function TravelHub({ showToast }: { showToast: (message: string) => void }) {
  const [destination, setDestination] = useState('ALL');
  const [cabin, setCabin] = useState<'All' | 'Economy' | 'Premium Economy' | 'Business'>('All');
  const [searched, setSearched] = useState(true);
  const [hotelCity, setHotelCity] = useState('ALL');

  const flights = useMemo(
    () =>
      FIXTURE_FLIGHTS.filter(
        (f) =>
          (destination === 'ALL' || f.toIso2 === destination) &&
          (cabin === 'All' || f.cabin === cabin),
      ),
    [destination, cabin],
  );

  const hotels = useMemo(
    () => FIXTURE_HOTELS.filter((h) => hotelCity === 'ALL' || h.toIso2 === hotelCity),
    [hotelCity],
  );

  return (
    <>
      <Card>
        <SectionTitle right={<Badge tone="blue">Round-trip · from Dhaka</Badge>}>
          <span className="flex items-center gap-1.5">
            <Plane size={14} className="text-[#006CE4]" /> Flight Search
          </span>
        </SectionTitle>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-[#0B2545]/10 bg-[#F4F7FB] px-3 py-2 text-[12px] font-semibold text-[#0B2545]/70">
            <span className="block text-[9px] font-bold uppercase tracking-wide text-[#0B2545]/45">From</span>
            🇧🇩 Dhaka (DAC)
          </div>
          <label className="rounded-xl border border-[#0B2545]/10 bg-[#F4F7FB] px-3 py-2 text-[12px] font-semibold text-[#0B2545]/70">
            <span className="block text-[9px] font-bold uppercase tracking-wide text-[#0B2545]/45">To</span>
            <select
              data-testid="flight-destination"
              value={destination}
              onChange={(e) => {
                setDestination(e.target.value);
                setSearched(true);
              }}
              className="w-full bg-transparent font-semibold text-[#0B2545] outline-none"
            >
              {DESTINATIONS.map((d) => (
                <option key={d.iso2} value={d.iso2}>
                  {d.label}
                </option>
              ))}
            </select>
          </label>
          <label className="rounded-xl border border-[#0B2545]/10 bg-[#F4F7FB] px-3 py-2 text-[12px] font-semibold text-[#0B2545]/70">
            <span className="block text-[9px] font-bold uppercase tracking-wide text-[#0B2545]/45">Depart</span>
            <input type="date" defaultValue="2027-01-15" className="w-full bg-transparent font-semibold text-[#0B2545] outline-none" />
          </label>
          <label className="rounded-xl border border-[#0B2545]/10 bg-[#F4F7FB] px-3 py-2 text-[12px] font-semibold text-[#0B2545]/70">
            <span className="block text-[9px] font-bold uppercase tracking-wide text-[#0B2545]/45">Cabin</span>
            <select
              value={cabin}
              onChange={(e) => setCabin(e.target.value as typeof cabin)}
              className="w-full bg-transparent font-semibold text-[#0B2545] outline-none"
            >
              <option>All</option>
              <option>Economy</option>
              <option>Premium Economy</option>
              <option>Business</option>
            </select>
          </label>
        </div>
        <button
          type="button"
          data-testid="flight-search"
          onClick={() => {
            setSearched(true);
            showToast(`Found ${flights.length} flights for your dates.`);
          }}
          className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-full bg-[#006CE4] py-2.5 text-[12px] font-bold text-white shadow-[0_8px_20px_rgba(0,108,228,0.35)]"
        >
          <Search size={13} strokeWidth={2.6} /> Search Flights
        </button>
      </Card>

      {searched && (
        <Card>
          <SectionTitle right={<Badge tone="navy">{flights.length} results</Badge>}>Best Fares</SectionTitle>
          <div className="space-y-2">
            {flights.map((flight) => (
              <div
                key={flight.id}
                data-testid="flight-card"
                className="flex items-center justify-between gap-2 rounded-xl border border-[#0B2545]/10 bg-white px-3 py-2.5"
              >
                <div className="min-w-0">
                  <div className="truncate text-[12px] font-bold text-[#0B2545]">
                    {flight.airline} · {flight.flightNumber}
                  </div>
                  <div className="text-[10px] font-semibold text-[#0B2545]/55">
                    {flight.departTime} → {flight.arriveTime} ·{' '}
                    <Timer size={9} className="inline" /> {flight.durationHours}h ·{' '}
                    {flight.stops === 0 ? 'Non-stop' : `${flight.stops} stop`} · {flight.cabin}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <div className="text-right">
                    <div className="text-[13px] font-extrabold tabular-nums text-[#0B2545]">{usd(flight.priceUsd)}</div>
                    <div className="text-[8px] font-semibold uppercase text-[#0B2545]/45">per traveler</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => showToast(`${flight.flightNumber} held for your file — add a visa to complete.`)}
                    className="rounded-full border border-[#006CE4]/30 bg-[#006CE4]/10 px-2.5 py-1 text-[10px] font-bold text-[#006CE4]"
                  >
                    Select
                  </button>
                </div>
              </div>
            ))}
            {flights.length === 0 && (
              <div className="rounded-xl border border-dashed border-[#0B2545]/15 px-3 py-5 text-center text-[11px] font-semibold text-[#0B2545]/50">
                No flights match — widen your search.
              </div>
            )}
          </div>
        </Card>
      )}

      <Card>
        <SectionTitle
          right={
            <select
              data-testid="hotel-city"
              value={hotelCity}
              onChange={(e) => setHotelCity(e.target.value)}
              className="rounded-full border border-[#0B2545]/12 bg-white px-2 py-1 text-[10px] font-bold text-[#0B2545] outline-none"
            >
              {DESTINATIONS.map((d) => (
                <option key={d.iso2} value={d.iso2}>
                  {d.label}
                </option>
              ))}
            </select>
          }
        >
          <span className="flex items-center gap-1.5">
            <Building2 size={14} className="text-[#F97316]" /> Hand-Picked Hotels
          </span>
        </SectionTitle>
        <div className="grid grid-cols-2 gap-2">
          {hotels.map((hotel) => (
            <div
              key={hotel.id}
              data-testid="hotel-card"
              className="flex flex-col rounded-xl border border-[#0B2545]/10 bg-white p-2.5"
            >
              <div className="flex h-16 items-center justify-center rounded-lg bg-gradient-to-br from-[#006CE4]/15 to-[#059669]/20 text-[10px] font-bold text-[#0B2545]/50">
                {hotel.city}
              </div>
              <div className="mt-1.5 text-[11px] font-bold leading-tight text-[#0B2545]">{hotel.name}</div>
              <div className="mt-0.5 flex items-center gap-1 text-[9px] font-semibold text-[#0B2545]/60">
                <Star size={9} className="fill-[#F97316] text-[#F97316]" />
                {hotel.rating} ({hotel.reviewCount.toLocaleString()})
              </div>
              <div className="mt-1 flex flex-wrap gap-1">
                {hotel.tags.map((tag) => (
                  <span key={tag} className="rounded-full bg-[#F4F7FB] px-1.5 py-0.5 text-[8px] font-bold text-[#0B2545]/55">
                    {tag}
                  </span>
                ))}
              </div>
              <div className="mt-1.5 flex items-center justify-between">
                <div className="text-[12px] font-extrabold tabular-nums text-[#0B2545]">
                  {usd(hotel.pricePerNightUsd)}
                  <span className="text-[8px] font-semibold text-[#0B2545]/45"> /night</span>
                </div>
                <button
                  type="button"
                  onClick={() => showToast(`${hotel.name} added to your accommodation plan.`)}
                  className="rounded-full border border-[#059669]/30 bg-[#059669]/10 px-2.5 py-1 text-[9px] font-bold text-[#059669]"
                >
                  Reserve
                </button>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}
