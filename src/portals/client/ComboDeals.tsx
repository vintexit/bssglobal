/**
 * Combo Deals — "Visa + Flight + Hotel + Insurance All-Inclusive"
 * cards priced through feeMath and booked straight into apiGateway.
 */

import { BadgeCheck, Plane, ShieldCheck, Sparkles } from 'lucide-react';
import { FIXTURE_COMBOS } from '@/data/fixtures';
import type { ApiGateway } from '@/services/apiGateway';
import { computeComboQuote } from '@/services/feeMath';
import { insuranceLabelFor, insuranceShortLabelFor } from '@/services/visaPolicy';
import { Badge, Card, SectionTitle } from '@/shell/ui';
import type { ComboDeal } from '@/types/ecosystem';

const usd = (n: number) => `$${n.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;

const INCLUDES = [
  { icon: BadgeCheck, label: 'Visa processing' },
  { icon: Plane, label: 'Return flight' },
  { icon: Sparkles, label: 'Hotel stay' },
  { icon: ShieldCheck, label: 'Travel insurance' },
];

export function ComboDeals({
  gateway,
  onBook,
}: {
  gateway: ApiGateway;
  onBook: (combo: ComboDeal) => void;
}) {
  return (
    <Card>
      <SectionTitle right={<Badge tone="coral">Save 8% bundle</Badge>}>
        All-Inclusive Combo Deals
      </SectionTitle>
      <p className="mb-2 text-[11px] font-semibold leading-relaxed text-[#0B2545]/60">
        Visa + Flight + Hotel + Insurance — one transparent price, arranged end-to-end by your BSS Global
        concierge.
      </p>
      <div className="space-y-2.5">
        {FIXTURE_COMBOS.map((combo) => {
          const country = gateway.getCountry(combo.iso2);
          const rule = country.visaRules.find((r) => r.category === combo.category) ?? country.visaRules[0]!;
          const quote = computeComboQuote({
            visaFeeUsd: rule.feeUsd,
            flightUsd: combo.flightUsd,
            hotelNights: combo.nights,
            itineraryDays: 5,
            translatedDocCount: 2,
            insuranceLabel: insuranceLabelFor(combo.iso2),
          });
          return (
            <div
              key={combo.id}
              data-testid="combo-card"
              className="overflow-hidden rounded-2xl border border-[#0B2545]/10 bg-white"
            >
              <div className="flex items-center justify-between bg-gradient-to-r from-[#0B2545] to-[#006CE4] px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{combo.flagEmoji}</span>
                  <div>
                    <div className="text-[13px] font-extrabold text-white">{combo.countryName}</div>
                    <div className="text-[9px] font-semibold text-white/75">{combo.highlight}</div>
                  </div>
                </div>
                <span className="rounded-full bg-white/20 px-2 py-1 text-[9px] font-bold text-white">
                  {combo.promoBadge}
                </span>
              </div>
              <div className="p-3">
                <div className="grid grid-cols-2 gap-1.5">
                  {INCLUDES.map((item) => {
                    const Icon = item.icon;
                    const label = item.label === 'Travel insurance' ? insuranceShortLabelFor(combo.iso2) : item.label;
                    return (
                    <div key={label} className="flex items-center gap-1.5 rounded-lg bg-[#F4F7FB] px-2 py-1.5 text-[9px] font-bold text-[#0B2545]/70">
                      <Icon size={11} className="text-[#059669]" />
                      {label}
                    </div>
                    );
                  })}
                </div>
                <div className="mt-2 flex items-center justify-between text-[10px] font-semibold text-[#0B2545]/60">
                  <span>
                    {combo.airline} · {combo.hotelName} · {combo.nights} nights
                  </span>
                  <span className="rounded-full bg-[#059669]/10 px-2 py-0.5 font-bold text-[#059669]">
                    −{usd(quote.discountUsd)} vs. à la carte
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <div>
                    <div className="text-[16px] font-extrabold tabular-nums text-[#0B2545]">
                      {usd(quote.totalUsd)}
                    </div>
                    <div className="text-[8px] font-semibold uppercase text-[#0B2545]/45">all-inclusive total</div>
                  </div>
                  <button
                    type="button"
                    data-testid={`book-combo-${combo.id}`}
                    onClick={() => onBook(combo)}
                    data-primary-cta="true"
                    className="rounded-full bg-[#F97316] px-4 py-2 text-[11px] font-bold text-white shadow-[0_8px_20px_rgba(249,115,22,0.35)]"
                  >
                    Book Combo
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
