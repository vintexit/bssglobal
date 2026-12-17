/**
 * Currency for the client portal.
 *
 * Every price in the app is stored in USD. This layer shows it in the
 * visitor's own money: the country is inferred from the browser (timezone,
 * then language), that country's currency becomes the default, and the choice
 * is remembered once the visitor picks one by hand.
 *
 * Rates come from our own /fx/rates endpoint (live, cached six hours). If they
 * are unavailable we fall back to USD instead of inventing a number.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { API_BASE_URL } from '@/services/apiGateway';

export interface CurrencyInfo {
  code: string;
  symbol: string;
  label: string;
}

export const CURRENCIES: ReadonlyArray<CurrencyInfo> = [
  { code: 'BDT', symbol: '৳', label: 'Bangladeshi Taka' },
  { code: 'USD', symbol: '$', label: 'US Dollar' },
  { code: 'EUR', symbol: '€', label: 'Euro' },
  { code: 'GBP', symbol: '£', label: 'British Pound' },
  { code: 'AED', symbol: 'د.إ', label: 'UAE Dirham' },
  { code: 'SAR', symbol: '﷼', label: 'Saudi Riyal' },
  { code: 'QAR', symbol: 'ر.ق', label: 'Qatari Riyal' },
  { code: 'KWD', symbol: 'د.ك', label: 'Kuwaiti Dinar' },
  { code: 'OMR', symbol: 'ر.ع.', label: 'Omani Rial' },
  { code: 'BHD', symbol: '.د.ب', label: 'Bahraini Dinar' },
  { code: 'MYR', symbol: 'RM', label: 'Malaysian Ringgit' },
  { code: 'SGD', symbol: 'S$', label: 'Singapore Dollar' },
  { code: 'THB', symbol: '฿', label: 'Thai Baht' },
  { code: 'IDR', symbol: 'Rp', label: 'Indonesian Rupiah' },
  { code: 'VND', symbol: '₫', label: 'Vietnamese Dong' },
  { code: 'PHP', symbol: '₱', label: 'Philippine Peso' },
  { code: 'INR', symbol: '₹', label: 'Indian Rupee' },
  { code: 'PKR', symbol: '₨', label: 'Pakistani Rupee' },
  { code: 'NPR', symbol: 'रू', label: 'Nepalese Rupee' },
  { code: 'LKR', symbol: 'Rs', label: 'Sri Lankan Rupee' },
  { code: 'CNY', symbol: '¥', label: 'Chinese Yuan' },
  { code: 'JPY', symbol: '¥', label: 'Japanese Yen' },
  { code: 'KRW', symbol: '₩', label: 'South Korean Won' },
  { code: 'TRY', symbol: '₺', label: 'Turkish Lira' },
  { code: 'EGP', symbol: 'E£', label: 'Egyptian Pound' },
  { code: 'JOD', symbol: 'JD', label: 'Jordanian Dinar' },
  { code: 'CAD', symbol: 'C$', label: 'Canadian Dollar' },
  { code: 'AUD', symbol: 'A$', label: 'Australian Dollar' },
  { code: 'NZD', symbol: 'NZ$', label: 'New Zealand Dollar' },
  { code: 'CHF', symbol: 'CHF', label: 'Swiss Franc' },
  { code: 'SEK', symbol: 'kr', label: 'Swedish Krona' },
  { code: 'NOK', symbol: 'kr', label: 'Norwegian Krone' },
  { code: 'DKK', symbol: 'kr', label: 'Danish Krone' },
  { code: 'PLN', symbol: 'zł', label: 'Polish Zloty' },
  { code: 'CZK', symbol: 'Kč', label: 'Czech Koruna' },
  { code: 'RON', symbol: 'lei', label: 'Romanian Leu' },
  { code: 'HUF', symbol: 'Ft', label: 'Hungarian Forint' },
  { code: 'BRL', symbol: 'R$', label: 'Brazilian Real' },
  { code: 'MXN', symbol: 'MX$', label: 'Mexican Peso' },
  { code: 'ZAR', symbol: 'R', label: 'South African Rand' },
  { code: 'NGN', symbol: '₦', label: 'Nigerian Naira' },
  { code: 'KES', symbol: 'KSh', label: 'Kenyan Shilling' },
  { code: 'HKD', symbol: 'HK$', label: 'Hong Kong Dollar' },
];

/** Country (ISO-2) → the money people actually use there. */
export const COUNTRY_CURRENCY: Record<string, string> = {
  BD: 'BDT', US: 'USD', GB: 'GBP', AE: 'AED', SA: 'SAR', QA: 'QAR', KW: 'KWD',
  OM: 'OMR', BH: 'BHD', MY: 'MYR', SG: 'SGD', TH: 'THB', ID: 'IDR', VN: 'VND',
  PH: 'PHP', IN: 'INR', PK: 'PKR', NP: 'NPR', LK: 'LKR', CN: 'CNY', JP: 'JPY',
  KR: 'KRW', TR: 'TRY', EG: 'EGP', JO: 'JOD', CA: 'CAD', AU: 'AUD', NZ: 'NZD',
  CH: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', CZ: 'CZK', RO: 'RON',
  HU: 'HUF', BR: 'BRL', MX: 'MXN', ZA: 'ZAR', NG: 'NGN', KE: 'KES', HK: 'HKD',
  DE: 'EUR', FR: 'EUR', IT: 'EUR', ES: 'EUR', NL: 'EUR', PT: 'EUR', IE: 'EUR',
  AT: 'EUR', BE: 'EUR', FI: 'EUR', GR: 'EUR', SK: 'EUR', SI: 'EUR', EE: 'EUR',
  LV: 'EUR', LT: 'EUR', LU: 'EUR', MT: 'EUR', CY: 'EUR', HR: 'EUR',
};

const TIMEZONE_COUNTRY: Record<string, string> = {
  'Asia/Dhaka': 'BD', 'Asia/Kolkata': 'IN', 'Asia/Karachi': 'PK',
  'Asia/Kathmandu': 'NP', 'Asia/Colombo': 'LK', 'Asia/Dubai': 'AE',
  'Asia/Riyadh': 'SA', 'Asia/Qatar': 'QA', 'Asia/Kuwait': 'KW',
  'Asia/Muscat': 'OM', 'Asia/Bahrain': 'BH', 'Asia/Kuala_Lumpur': 'MY',
  'Asia/Singapore': 'SG', 'Asia/Bangkok': 'TH', 'Asia/Jakarta': 'ID',
  'Asia/Ho_Chi_Minh': 'VN', 'Asia/Manila': 'PH', 'Asia/Shanghai': 'CN',
  'Asia/Tokyo': 'JP', 'Asia/Seoul': 'KR', 'Asia/Istanbul': 'TR',
  'Africa/Cairo': 'EG', 'Asia/Amman': 'JO', 'America/Toronto': 'CA',
  'America/New_York': 'US', 'America/Chicago': 'US', 'America/Denver': 'US',
  'America/Los_Angeles': 'US', 'America/Sao_Paulo': 'BR',
  'America/Mexico_City': 'MX', 'Europe/London': 'GB', 'Europe/Berlin': 'DE',
  'Europe/Paris': 'FR', 'Europe/Rome': 'IT', 'Europe/Madrid': 'ES',
  'Europe/Amsterdam': 'NL', 'Europe/Lisbon': 'PT', 'Europe/Dublin': 'IE',
  'Europe/Vienna': 'AT', 'Europe/Brussels': 'BE', 'Europe/Helsinki': 'FI',
  'Europe/Athens': 'GR', 'Europe/Bratislava': 'SK', 'Europe/Ljubljana': 'SI',
  'Europe/Tallinn': 'EE', 'Europe/Riga': 'LV', 'Europe/Vilnius': 'LT',
  'Europe/Warsaw': 'PL', 'Europe/Prague': 'CZ', 'Europe/Bucharest': 'RO',
  'Europe/Budapest': 'HU', 'Europe/Zurich': 'CH', 'Europe/Stockholm': 'SE',
  'Europe/Oslo': 'NO', 'Europe/Copenhagen': 'DK', 'Africa/Johannesburg': 'ZA',
  'Africa/Lagos': 'NG', 'Africa/Nairobi': 'KE', 'Asia/Hong_Kong': 'HK',
  'Australia/Sydney': 'AU', 'Pacific/Auckland': 'NZ',
};

const STORAGE_KEY = 'bss.currency';

/** Country the visitor is in, guessed from the browser. */
export function detectCountry(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const fromTz = TIMEZONE_COUNTRY[tz];
    if (fromTz) return fromTz;
  } catch {
    /* fall through to the language tag */
  }
  const region = (navigator.language || '').split('-')[1];
  return region ? region.toUpperCase() : 'BD';
}

export function currencyForCountry(country: string): string {
  return COUNTRY_CURRENCY[country] ?? 'USD';
}

interface CurrencyContextValue {
  currency: string;
  country: string;
  /** USD → selected currency. 1 when rates are not loaded yet. */
  rate: number;
  ratesReady: boolean;
  /** True when the visitor picked the currency by hand. */
  isManual: boolean;
  setCurrency: (code: string) => void;
  format: (amountUsd: number) => string;
  info: CurrencyInfo;
}

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const country = useMemo(() => detectCountry(), []);
  const [manual, setManual] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [rates, setRates] = useState<Record<string, number>>({});

  const currency = manual ?? currencyForCountry(country);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/fx/rates`);
        if (!res.ok) return;
        const body = await res.json();
        if (!cancelled && body?.rates) setRates(body.rates as Record<string, number>);
      } catch {
        /* offline: stay in USD rather than guess a rate */
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const setCurrency = useCallback((code: string) => {
    setManual(code);
    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch {
      /* private mode: the choice just does not persist */
    }
  }, []);

  const rate = currency === 'USD' ? 1 : rates[currency] ?? 0;

  const format = useCallback(
    (amountUsd: number) => {
      const info = CURRENCIES.find((c) => c.code === currency) ?? CURRENCIES[1]!;
      if (!rate) return `$${amountUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
      const value = amountUsd * rate;
      const digits = value >= 10 ? 0 : 2;
      return `${info.symbol}${value.toLocaleString('en-US', {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      })}`;
    },
    [currency, rate],
  );

  const value: CurrencyContextValue = {
    currency,
    country,
    rate,
    ratesReady: Object.keys(rates).length > 0,
    isManual: manual !== null,
    setCurrency,
    format,
    info: CURRENCIES.find((c) => c.code === currency) ?? CURRENCIES[1]!,
  };

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency(): CurrencyContextValue {
  const ctx = useContext(CurrencyContext);
  if (ctx) return ctx;
  // Outside the provider (admin screens, tests) prices stay in USD.
  const usdInfo = CURRENCIES[1]!;
  return {
    currency: 'USD',
    country: 'US',
    rate: 1,
    ratesReady: false,
    isManual: false,
    setCurrency: () => undefined,
    format: (n: number) => `$${n.toLocaleString('en-US', { maximumFractionDigits: 0 })}`,
    info: usdInfo,
  };
}

/** Shorthand used by the price components. */
export function useMoney(): (amountUsd: number) => string {
  return useCurrency().format;
}
