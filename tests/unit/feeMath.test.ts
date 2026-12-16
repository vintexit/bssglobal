import { describe, expect, it } from 'vitest';
import {
  FEE_TABLE,
  computeComboQuote,
  computeRevenueSnapshot,
  computeVisaQuote,
  roundUsd,
} from '@/services/feeMath';

describe('roundUsd', () => {
  it('rounds to whole cents deterministically', () => {
    expect(roundUsd(10.005)).toBe(10.01);
    expect(roundUsd(46.640000000000004)).toBe(46.64);
    expect(roundUsd(0)).toBe(0);
  });
});

describe('computeVisaQuote', () => {
  it('prices a plain visa order as gov fee + service fee', () => {
    const quote = computeVisaQuote({ visaFeeUsd: 129 });
    expect(quote.lines).toHaveLength(2);
    expect(quote.subtotalUsd).toBe(178);
    expect(quote.discountUsd).toBe(0);
    expect(quote.totalUsd).toBe(178);
    expect(quote.currency).toBe('USD');
  });

  it('adds every Zero-Hassle asset line exactly once', () => {
    const quote = computeVisaQuote({
      visaFeeUsd: 89,
      zeroHassle: true,
      itineraryDays: 5,
      translatedDocCount: 2,
      includeLegalization: true,
    });
    // 89 gov + 49 service + 34 insurance + 39 flight + 29 hotel
    // + (15 cover + 4×5 itinerary) + 36 translation + 65 legalization = 376
    expect(quote.totalUsd).toBe(376);
    const labels = quote.lines.map((l) => l.label);
    expect(labels).toContain('Travel medical insurance (€30k cover)');
    expect(labels).toContain('Certified translation (2 docs)');
    expect(labels).toContain('Legalization & attestation');
  });

  it('multiplies per-traveler fees but keeps per-doc translation flat', () => {
    const quote = computeVisaQuote({
      visaFeeUsd: 100,
      travelers: 2,
      translatedDocCount: 1,
    });
    // (100 + 49) × 2 + 18 = 316
    expect(quote.totalUsd).toBe(316);
  });

  it('clamps bad traveler counts to 1', () => {
    const a = computeVisaQuote({ visaFeeUsd: 50, travelers: 0 });
    const b = computeVisaQuote({ visaFeeUsd: 50, travelers: -3 });
    expect(a.totalUsd).toBe(99);
    expect(b.totalUsd).toBe(99);
  });
});

describe('computeComboQuote', () => {
  it('bundles visa + flight + hotel and applies the 8% combo discount', () => {
    const quote = computeComboQuote({
      visaFeeUsd: 89,
      flightUsd: 220,
      hotelNights: 4,
      itineraryDays: 5,
    });
    // 89 + 49 + 34 + (39+220) + (29 + 22×4) + (15 + 4×5) = 583
    expect(quote.subtotalUsd).toBe(583);
    expect(quote.discountUsd).toBe(roundUsd(583 * FEE_TABLE.comboDiscountRate)); // 46.64
    expect(quote.totalUsd).toBe(roundUsd(583 - 46.64)); // 536.36
    expect(quote.totalUsd).toBeLessThan(quote.subtotalUsd);
  });

  it('zero nights prices the hotel voucher without nightly fees', () => {
    const quote = computeComboQuote({ visaFeeUsd: 89, flightUsd: 100, hotelNights: 0 });
    // 89 + 49 + 34 + 139 + 29 + 15 = 355 → 8% off
    expect(quote.subtotalUsd).toBe(355);
    expect(quote.totalUsd).toBe(roundUsd(355 * 0.92));
  });
});

describe('computeRevenueSnapshot', () => {
  it('derives net profit and margin from the demo baselines', () => {
    const snapshot = computeRevenueSnapshot({
      period: 'today',
      baseGrossUsd: 164800,
      staffSalaryUsd: 22000,
      aiVendorCostUsd: 8400,
      b2bFulfillmentCostUsd: 8000,
      newOrderRevenueUsd: 0,
    });
    expect(snapshot.grossRevenueUsd).toBe(164800);
    expect(snapshot.operatingCostsUsd).toBe(38400);
    expect(snapshot.netProfitUsd).toBe(126400);
    // 126400 / 164800 ≈ 0.76699 → 0.767 → "76.7%" displayed (matches the spec)
    expect(snapshot.margin).toBe(0.767);
  });

  it('folds new Portal 1 orders into gross and net', () => {
    const snapshot = computeRevenueSnapshot({
      period: 'today',
      baseGrossUsd: 164800,
      staffSalaryUsd: 22000,
      aiVendorCostUsd: 8400,
      b2bFulfillmentCostUsd: 8000,
      newOrderRevenueUsd: 300,
    });
    expect(snapshot.grossRevenueUsd).toBe(165100);
    expect(snapshot.netProfitUsd).toBe(126700);
  });

  it('is safe at zero gross', () => {
    const snapshot = computeRevenueSnapshot({
      period: 'today',
      baseGrossUsd: 0,
      staffSalaryUsd: 0,
      aiVendorCostUsd: 0,
      b2bFulfillmentCostUsd: 0,
      newOrderRevenueUsd: 0,
    });
    expect(snapshot.margin).toBe(0);
    expect(snapshot.netProfitUsd).toBe(0);
  });
});
