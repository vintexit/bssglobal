/**
 * feeMath — pure, deterministic pricing & revenue math.
 * ─────────────────────────────────────────────────────────────
 * No I/O, no fixtures, no state. Every function is total and
 * testable in isolation; `apiGateway` is the only caller.
 */

import type {
  PriceBreakdown,
  PriceLine,
  RevenuePeriod,
  RevenueSnapshot,
} from '@/types/ecosystem';

/** Canonical USD fee table for the Zero-Hassle concierge. */
export const FEE_TABLE = {
  serviceFeeUsd: 49,
  /** €30,000 embassy-approved travel medical insurance. */
  insurancePremiumUsd: 34,
  translationPerDocUsd: 18,
  legalizationFlatUsd: 65,
  coverLetterUsd: 15,
  itineraryPerDayUsd: 4,
  flightReservationUsd: 39,
  hotelVoucherUsd: 29,
  hotelPerNightUsd: 22,
  /** Bundle discount applied to Visa + Travel combo subtotals. */
  comboDiscountRate: 0.08,
} as const;

/** Round to whole cents (2 decimals), deterministically. */
export function roundUsd(n: number): number {
  return Math.round(n * 100) / 100;
}

function travelersOf(travelers: number | undefined): number {
  return Math.max(1, Math.floor(travelers ?? 1));
}

export interface VisaQuoteInput {
  /** Government/embassy fee per traveler, from the country's VisaRule. */
  visaFeeUsd: number;
  travelers?: number;
  /** Zero-Hassle All-Inclusive package toggle. */
  zeroHassle?: boolean;
  /** Itinerary days (Zero-Hassle cover-letter bundle). */
  itineraryDays?: number;
  /** Certified translation is priced per document (not per traveler). */
  translatedDocCount?: number;
  includeLegalization?: boolean;
  /** Region-appropriate insurance wording (see visaPolicy.insuranceLabelFor). */
  insuranceLabel?: string;
}

export function computeVisaQuote(input: VisaQuoteInput): PriceBreakdown {
  const travelers = travelersOf(input.travelers);
  const lines: PriceLine[] = [
    { label: 'Government visa fee', amountUsd: roundUsd(input.visaFeeUsd * travelers) },
    { label: 'BSS concierge service fee', amountUsd: roundUsd(FEE_TABLE.serviceFeeUsd * travelers) },
  ];

  if (input.zeroHassle) {
    lines.push(
      {
        label: input.insuranceLabel ?? 'Travel medical insurance (€30k cover)',
        amountUsd: roundUsd(FEE_TABLE.insurancePremiumUsd * travelers),
      },
      {
        label: 'Confirmed flight reservation',
        amountUsd: roundUsd(FEE_TABLE.flightReservationUsd * travelers),
      },
      {
        label: 'Hotel & accommodation plan',
        amountUsd: roundUsd(FEE_TABLE.hotelVoucherUsd * travelers),
      },
      {
        label: 'Cover letter & day-by-day itinerary',
        amountUsd: roundUsd(
          FEE_TABLE.coverLetterUsd * travelers +
            FEE_TABLE.itineraryPerDayUsd * Math.max(0, Math.floor(input.itineraryDays ?? 0)),
        ),
      },
    );
  }

  const docs = Math.max(0, Math.floor(input.translatedDocCount ?? 0));
  if (docs > 0) {
    lines.push({
      label: `Certified translation (${docs} doc${docs === 1 ? '' : 's'})`,
      amountUsd: roundUsd(FEE_TABLE.translationPerDocUsd * docs),
    });
  }
  if (input.includeLegalization) {
    lines.push({ label: 'Legalization & attestation', amountUsd: FEE_TABLE.legalizationFlatUsd });
  }

  const subtotalUsd = roundUsd(lines.reduce((sum, l) => sum + l.amountUsd, 0));
  return { lines, subtotalUsd, discountUsd: 0, totalUsd: subtotalUsd, currency: 'USD' };
}

export interface ComboQuoteInput {
  /** Government/embassy fee per traveler. */
  visaFeeUsd: number;
  /** Flight sector price per traveler. */
  flightUsd: number;
  hotelNights: number;
  travelers?: number;
  itineraryDays?: number;
  translatedDocCount?: number;
  /** Region-appropriate insurance wording (see visaPolicy.insuranceLabelFor). */
  insuranceLabel?: string;
}

/**
 * Visa + Travel Combo: Zero-Hassle visa package + flight + hotel,
 * with the combo bundle discount applied to the whole subtotal.
 */
export function computeComboQuote(input: ComboQuoteInput): PriceBreakdown {
  const travelers = travelersOf(input.travelers);
  const hotelNights = Math.max(0, Math.floor(input.hotelNights));
  const lines: PriceLine[] = [
    { label: 'Government visa fee', amountUsd: roundUsd(input.visaFeeUsd * travelers) },
    { label: 'BSS concierge service fee', amountUsd: roundUsd(FEE_TABLE.serviceFeeUsd * travelers) },
    { label: input.insuranceLabel ?? 'Travel medical insurance (€30k cover)', amountUsd: roundUsd(FEE_TABLE.insurancePremiumUsd * travelers) },
    { label: 'Confirmed flight reservation', amountUsd: roundUsd((FEE_TABLE.flightReservationUsd + input.flightUsd) * travelers) },
    {
      label: `Hotel & accommodation plan (${hotelNights} night${hotelNights === 1 ? '' : 's'})`,
      amountUsd: roundUsd(
        (FEE_TABLE.hotelVoucherUsd + FEE_TABLE.hotelPerNightUsd * hotelNights) * travelers,
      ),
    },
    {
      label: 'Cover letter & day-by-day itinerary',
      amountUsd: roundUsd(
        FEE_TABLE.coverLetterUsd * travelers +
          FEE_TABLE.itineraryPerDayUsd * Math.max(0, Math.floor(input.itineraryDays ?? 0)),
      ),
    },
  ];

  const docs = Math.max(0, Math.floor(input.translatedDocCount ?? 0));
  if (docs > 0) {
    lines.push({
      label: `Certified translation (${docs} doc${docs === 1 ? '' : 's'})`,
      amountUsd: roundUsd(FEE_TABLE.translationPerDocUsd * docs),
    });
  }

  const subtotalUsd = roundUsd(lines.reduce((sum, l) => sum + l.amountUsd, 0));
  const discountUsd = roundUsd(subtotalUsd * FEE_TABLE.comboDiscountRate);
  return {
    lines,
    subtotalUsd,
    discountUsd,
    totalUsd: roundUsd(subtotalUsd - discountUsd),
    currency: 'USD',
  };
}

export interface RevenueInput {
  period: RevenuePeriod;
  /** Fixture baseline gross for the period (pre-order). */
  baseGrossUsd: number;
  staffSalaryUsd: number;
  aiVendorCostUsd: number;
  b2bFulfillmentCostUsd: number;
  /** New orders placed through Portal 1 during this session. */
  newOrderRevenueUsd: number;
}

export function computeRevenueSnapshot(input: RevenueInput): RevenueSnapshot {
  const grossRevenueUsd = roundUsd(input.baseGrossUsd + input.newOrderRevenueUsd);
  const operatingCostsUsd = roundUsd(
    input.staffSalaryUsd + input.aiVendorCostUsd + input.b2bFulfillmentCostUsd,
  );
  const netProfitUsd = roundUsd(grossRevenueUsd - operatingCostsUsd);
  // Margin rounded to 4 decimals for deterministic downstream display (e.g. 0.767 → "76.7%").
  const margin = grossRevenueUsd > 0 ? Math.round((netProfitUsd / grossRevenueUsd) * 10000) / 10000 : 0;
  return {
    period: input.period,
    grossRevenueUsd,
    operatingCostsUsd,
    staffSalaryUsd: roundUsd(input.staffSalaryUsd),
    aiVendorCostUsd: roundUsd(input.aiVendorCostUsd),
    b2bFulfillmentCostUsd: roundUsd(input.b2bFulfillmentCostUsd),
    netProfitUsd,
    margin,
  };
}
