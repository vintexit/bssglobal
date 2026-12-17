/**
 * Small currency switcher for the client portal. The default follows the
 * visitor's own country; picking one here overrides it everywhere.
 */

import { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { CURRENCIES, useCurrency } from '@/services/currency';

export function CurrencyPicker({ className = '' }: { className?: string }) {
  const { currency, setCurrency, isManual, ratesReady } = useCurrency();
  const [open, setOpen] = useState(false);
  const active = CURRENCIES.find((c) => c.code === currency) ?? CURRENCIES[1]!;

  return (
    <div className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Currency: ${active.code}. Change currency`}
        data-testid="currency-picker"
        className="flex items-center gap-1 rounded-full border border-[#0B2545]/12 bg-white/90 px-2.5 py-1 text-[11px] font-bold text-[#0B2545] shadow-sm"
      >
        <span className="text-[12px] leading-none">{active.symbol}</span>
        {active.code}
        <ChevronDown size={12} strokeWidth={2.6} className="text-[#64748B]" />
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label="Close currency list"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 cursor-default"
          />
          <div className="absolute right-0 z-50 mt-1 max-h-64 w-52 overflow-y-auto rounded-2xl border border-[#0B2545]/10 bg-white p-1 shadow-[0_12px_32px_rgba(11,37,69,0.16)]">
            {!ratesReady && (
              <p className="px-3 py-2 text-[10px] leading-snug text-[#94A3B8]">
                Loading live rates. Prices show in USD until they arrive.
              </p>
            )}
            {CURRENCIES.map((c) => (
              <button
                key={c.code}
                type="button"
                onClick={() => {
                  setCurrency(c.code);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-[12px] font-semibold ${
                  c.code === currency ? 'bg-[#006CE4]/10 text-[#006CE4]' : 'text-[#0B2545]'
                }`}
              >
                <span className="truncate">
                  {c.symbol} {c.code}
                  <span className="ml-1 font-normal text-[#94A3B8]">{c.label}</span>
                </span>
                {c.code === currency && <Check size={13} strokeWidth={3} />}
              </button>
            ))}
            {isManual && (
              <p className="px-3 py-2 text-[10px] text-[#94A3B8]">
                Saved for your next visit.
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
