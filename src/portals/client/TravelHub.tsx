/**
 * Flights & Hotels — ShareTrip-style travel hub with interactive
 * search over the fixture inventory (swap point: Amadeus/Duffel
 * via apiGateway — never exposed to the client UI).
 *
 * Booking flow: pick From/To cities → Search Flights → "Select Flight"
 * adds the fare to the visible booking/checkout state ("Your Booking"),
 * where the traveler can continue to checkout or remove it.
 */

import { useMemo, useState } from 'react';
import { Building2, Check, Plane, Search, Star, Timer, X } from 'lucide-react';
import { FIXTURE_FLIGHTS, FIXTURE_HOTELS } from '@/data/fixtures';
import type { FlightOffer, HotelOffer } from '@/types/ecosystem';
import { openAuthModal, useClientAuth } from '@/services/clientAuth';
import { Badge, Card, Modal, SectionTitle } from '@/shell/ui';

const usd = (n: number) => `$${n.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;

const ORIGINS = [
  { code: 'DAC', label: 'Dhaka (DAC)' },
  { code: 'CGP', label: 'Chittagong (CGP)' },
  { code: 'ZYL', label: 'Sylhet (ZYL)' },
];

const DESTINATIONS = [
  { iso2: 'ALL', label: 'Anywhere' },
  { iso2: 'AE', label: 'Dubai' },
  { iso2: 'QA', label: 'Doha' },
  { iso2: 'TR', label: 'Istanbul' },
  { iso2: 'GB', label: 'London' },
  { iso2: 'MY', label: 'Kuala Lumpur' },
  { iso2: 'TH', label: 'Bangkok' },
  { iso2: 'SA', label: 'Jeddah' },
];

export function TravelHub({ showToast }: { showToast: (message: string) => void }) {
  const [origin, setOrigin] = useState('DAC');
  const [destination, setDestination] = useState('ALL');
  const [cabin, setCabin] = useState<'All' | 'Economy' | 'Premium Economy' | 'Business'>('All');
  const [searched, setSearched] = useState(true);
  const [hotelCity, setHotelCity] = useState('ALL');
  const [selectedFlight, setSelectedFlight] = useState<FlightOffer | null>(null);
  const { user } = useClientAuth();

  // ── Hotel reserve flow ─────────────────────────────────────
  const isoPlusDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
  const [reserveHotel, setReserveHotel] = useState<HotelOffer | null>(null);
  const [checkIn, setCheckIn] = useState(isoPlusDays(7));
  const [checkOut, setCheckOut] = useState(isoPlusDays(11));
  const [guests, setGuests] = useState(2);
  const [rooms, setRooms] = useState(1);
  const [reserveError, setReserveError] = useState<string | null>(null);
  const [reservations, setReservations] = useState<
    ReadonlyArray<{ hotel: HotelOffer; checkIn: string; checkOut: string; guests: number; rooms: number; totalUsd: number }>
  >([]);

  const reserveNights = (from: string, to: string): number => {
    const ms = new Date(to).getTime() - new Date(from).getTime();
    return Number.isFinite(ms) ? Math.max(1, Math.round(ms / 86_400_000)) : 1;
  };
  const reserveTotal = reserveHotel ? reserveNights(checkIn, checkOut) * reserveHotel.pricePerNightUsd * rooms : 0;

  const confirmReserve = () => {
    if (!reserveHotel) return;
    if (new Date(checkOut).getTime() <= new Date(checkIn).getTime()) {
      setReserveError('Check-out must be after check-in.');
      return;
    }
    setReserveError(null);
    if (!user) {
      openAuthModal();
      return;
    }
    setReservations((list) => [
      ...list,
      { hotel: reserveHotel, checkIn, checkOut, guests, rooms, totalUsd: reserveTotal },
    ]);
    showToast(`${reserveHotel.name} reserved — ${reserveNights(checkIn, checkOut)} night(s), $${reserveTotal.toLocaleString()}.`);
    setReserveHotel(null);
  };

  const flights = useMemo(
    () =>
      FIXTURE_FLIGHTS.filter(
        (f) =>
          f.fromCode === origin &&
          (destination === 'ALL' || f.toIso2 === destination) &&
          (cabin === 'All' || f.cabin === cabin),
      ),
    [origin, destination, cabin],
  );

  const hotels = useMemo(() => FIXTURE_HOTELS.filter((h) => hotelCity === 'ALL' || h.toIso2 === hotelCity), [hotelCity]);

  return (
    <>
      <Card>
        <SectionTitle right={<Badge tone="blue">Round-trip · from {origin}</Badge>}>
          <span className="flex items-center gap-1.5">
            <Plane size={14} className="text-[#006CE4]" /> Flight Search
          </span>
        </SectionTitle>
        <div className="grid grid-cols-2 gap-2">
          <label className="rounded-xl border border-[#0B2545]/10 bg-[#F4F7FB] px-3 py-2 text-[12px] font-semibold text-[#0B2545]/70">
            <span className="block text-[9px] font-bold uppercase tracking-wide text-[#0B2545]/45">From</span>
            <select
              data-testid="flight-origin"
              value={origin}
              onChange={(e) => {
                setOrigin(e.target.value);
                setSearched(true);
              }}
              className="w-full bg-transparent font-semibold text-[#0B2545] outline-none"
            >
              {ORIGINS.map((o) => (
                <option key={o.code} value={o.code}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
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

      {/* Booking / checkout state — the selected flight lives here */}
      {selectedFlight && (
        <Card>
          <SectionTitle right={<Badge tone="green">Held 24h</Badge>}>Your Booking</SectionTitle>
          <div data-testid="booking-checkout" className="rounded-xl border border-[#006CE4]/25 bg-[#006CE4]/6 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate text-[12px] font-extrabold text-[#0B2545]">
                  {selectedFlight.airline} · {selectedFlight.flightNumber}
                </div>
                <div className="mt-0.5 text-[10px] font-semibold text-[#0B2545]/65">
                  {selectedFlight.fromCode} → {selectedFlight.toCity} · {selectedFlight.departTime} →{' '}
                  {selectedFlight.arriveTime} · {selectedFlight.cabin}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[13px] font-extrabold tabular-nums text-[#0B2545]">{usd(selectedFlight.priceUsd)}</div>
                <div className="text-[8px] font-semibold uppercase text-[#0B2545]/45">per traveler</div>
              </div>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                data-testid="booking-continue"
                data-primary-cta="true"
                onClick={() => {
                  if (!user) {
                    // Personal bookings require an account — prompt sign-in.
                    openAuthModal();
                    return;
                  }
                  showToast(`Booking ready for ${user.fullName} — our concierge will finalize it shortly.`);
                }}
                className="flex-1 rounded-full bg-[#006CE4] py-2 text-[11px] font-bold text-white shadow-[0_6px_16px_rgba(0,108,228,0.3)]"
              >
                Continue to Checkout
              </button>
              <button
                type="button"
                data-testid="booking-remove"
                onClick={() => {
                  setSelectedFlight(null);
                  showToast('Flight removed from your booking.');
                }}
                className="flex items-center gap-1 rounded-full border border-[#0B2545]/12 px-3 py-2 text-[10px] font-bold text-[#0B2545]/60"
              >
                <X size={11} strokeWidth={2.6} /> Remove
              </button>
            </div>
          </div>
        </Card>
      )}

      {searched && (
        <Card>
          <SectionTitle right={<Badge tone="navy">{flights.length} results</Badge>}>Best Fares</SectionTitle>
          <div className="space-y-2">
            {flights.map((flight) => {
              const isSelected = selectedFlight?.id === flight.id;
              return (
                <div
                  key={flight.id}
                  data-testid="flight-card"
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 ${
                    isSelected ? 'border-[#006CE4]/45 bg-[#006CE4]/6' : 'border-[#0B2545]/10 bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate text-[12px] font-bold text-[#0B2545]">
                      {flight.airline} · {flight.flightNumber}
                    </div>
                    <div className="text-[10px] font-semibold text-[#0B2545]/70">
                      {flight.fromCode} → {flight.toCity}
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
                      data-testid="select-flight"
                      onClick={() => {
                        setSelectedFlight(flight);
                        showToast(`${flight.flightNumber} added to your booking.`);
                      }}
                      className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                        isSelected
                          ? 'border border-[#059669]/30 bg-[#059669]/12 text-[#059669]'
                          : 'border border-[#006CE4]/30 bg-[#006CE4]/10 text-[#006CE4]'
                      }`}
                    >
                      {isSelected ? (
                        <>
                          <Check size={10} strokeWidth={3} /> Selected
                        </>
                      ) : (
                        'Select Flight'
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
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
              <img
                src={hotel.imageUrl}
                alt={`${hotel.name}, ${hotel.city} — hotel exterior`}
                loading="lazy"
                width={280}
                height={160}
                className="h-24 w-full rounded-lg bg-[#E3EAF4] object-cover"
              />
              <div className="mt-1.5 text-[11px] font-bold leading-tight text-[#0B2545]">{hotel.name}</div>
              <div className="mt-0.5 flex items-center gap-1 text-[9px] font-semibold text-[#0B2545]/60">
                <Star size={9} className="fill-[#F97316] text-[#F97316]" />
                {hotel.rating} ({hotel.reviewCount.toLocaleString()}) · {hotel.city}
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
                  data-testid={`hotel-reserve-${hotel.id}`}
                  onClick={() => {
                    setReserveError(null);
                    setReserveHotel(hotel);
                  }}
                  className="rounded-full border border-[#059669]/30 bg-[#059669]/10 px-2.5 py-1 text-[9px] font-bold text-[#059669]"
                >
                  Reserve
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Booking summary — reservations land here after checkout */}
        {reservations.length > 0 && (
          <div data-testid="hotel-booking-summary" className="mt-3 rounded-xl border border-[#006CE4]/25 bg-[#006CE4]/6 p-3">
            <div className="text-[11px] font-bold text-[#0B2545]">Your hotel reservations</div>
            {reservations.map((r, i) => (
              <div key={`${r.hotel.id}-${i}`} className="mt-1.5 flex items-center justify-between text-[10px] font-semibold text-[#0B2545]/75">
                <span>
                  {r.hotel.name} · {r.checkIn} → {r.checkOut} · {r.guests} guest(s) · {r.rooms} room(s)
                </span>
                <span className="tabular-nums text-[#0B2545]">{usd(r.totalUsd)}</span>
              </div>
            ))}
            <div className="mt-2 flex justify-between border-t border-[#0B2545]/10 pt-1.5 text-[12px] font-extrabold text-[#0B2545]">
              <span>Total</span>
              <span className="tabular-nums">{usd(reservations.reduce((sum, r) => sum + r.totalUsd, 0))}</span>
            </div>
          </div>
        )}
      </Card>

      {/* Reserve drawer — dates, guests, rooms, live total */}
      {reserveHotel && (
        <Modal title={`Reserve — ${reserveHotel.name}`} testId="reserve-drawer" onClose={() => setReserveHotel(null)}>
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-[10px] font-bold uppercase tracking-wide text-[#0B2545]/55">
                Check-in
                <input
                  type="date"
                  data-testid="reserve-checkin"
                  value={checkIn}
                  onChange={(e) => setCheckIn(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-[#0B2545]/12 bg-[#F4F7FB] px-2.5 text-[16px] font-semibold text-[#0B2545] outline-none"
                />
              </label>
              <label className="block text-[10px] font-bold uppercase tracking-wide text-[#0B2545]/55">
                Check-out
                <input
                  type="date"
                  data-testid="reserve-checkout"
                  value={checkOut}
                  onChange={(e) => setCheckOut(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-[#0B2545]/12 bg-[#F4F7FB] px-2.5 text-[16px] font-semibold text-[#0B2545] outline-none"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-[10px] font-bold uppercase tracking-wide text-[#0B2545]/55">
                Guests
                <input
                  type="number"
                  min={1}
                  max={12}
                  data-testid="reserve-guests"
                  value={guests}
                  onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))}
                  className="mt-1 h-11 w-full rounded-xl border border-[#0B2545]/12 bg-[#F4F7FB] px-2.5 text-[16px] font-semibold text-[#0B2545] outline-none"
                />
              </label>
              <label className="block text-[10px] font-bold uppercase tracking-wide text-[#0B2545]/55">
                Rooms
                <input
                  type="number"
                  min={1}
                  max={6}
                  data-testid="reserve-rooms"
                  value={rooms}
                  onChange={(e) => setRooms(Math.max(1, Number(e.target.value) || 1))}
                  className="mt-1 h-11 w-full rounded-xl border border-[#0B2545]/12 bg-[#F4F7FB] px-2.5 text-[16px] font-semibold text-[#0B2545] outline-none"
                />
              </label>
            </div>

            <div className="rounded-xl border border-[#0B2545]/10 bg-[#F4F7FB] px-3 py-2.5 text-[11px] font-semibold text-[#0B2545]/75">
              <div className="flex justify-between">
                <span>
                  {usd(reserveHotel.pricePerNightUsd)} × {reserveNights(checkIn, checkOut)} night(s) × {rooms} room(s)
                </span>
                <span data-testid="reserve-total" className="tabular-nums text-[13px] font-extrabold text-[#0B2545]">
                  {usd(reserveTotal)}
                </span>
              </div>
              <p className="mt-1 text-[9.5px] font-semibold text-[#0B2545]/50">Free cancellation until 48h before check-in.</p>
            </div>

            {reserveError && (
              <p role="alert" data-testid="reserve-error" className="rounded-lg border border-rose-300/60 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-600">
                {reserveError}
              </p>
            )}

            <button
              type="button"
              data-testid="reserve-confirm"
              data-primary-cta="true"
              onClick={confirmReserve}
              className="w-full rounded-full bg-[#059669] py-3 text-[12px] font-bold text-white shadow-[0_8px_20px_rgba(5,150,105,0.3)]"
            >
              {user ? `Reserve for ${usd(reserveTotal)}` : 'Sign in to complete reservation'}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
