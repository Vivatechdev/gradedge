export type SupportedCurrency = "USD" | "NGN" | "GBP" | "EUR" | "GHS" | "ZAR" | "KES";

export const SUPPORTED_CURRENCIES: SupportedCurrency[] = [
  "USD",
  "NGN",
  "GBP",
  "EUR",
  "GHS",
  "ZAR",
  "KES",
];

export const DEFAULT_CURRENCY: SupportedCurrency = "USD";
export const CURRENCY_COOKIE_NAME = "gradedge_currency";

export const COUNTRY_TO_CURRENCY_MAP: Record<string, SupportedCurrency> = {

  NG: "NGN",

  GH: "GHS",

  KE: "KES",

  ZA: "ZAR",

  GB: "GBP",

  AT: "EUR", // Austria
  BE: "EUR", // Belgium
  CY: "EUR", // Cyprus
  EE: "EUR", // Estonia
  FI: "EUR", // Finland
  FR: "EUR", // France
  DE: "EUR", // Germany
  GR: "EUR", // Greece
  IE: "EUR", // Ireland
  IT: "EUR", // Italy
  LV: "EUR", // Latvia
  LT: "EUR", // Lithuania
  LU: "EUR", // Luxembourg
  MT: "EUR", // Malta
  NL: "EUR", // Netherlands
  PT: "EUR", // Portugal
  SK: "EUR", // Slovakia
  SI: "EUR", // Slovenia
  ES: "EUR", // Spain

  US: "USD",
};

export interface CurrencyMetadata {
  code: SupportedCurrency;
  symbol: string;
  name: string;
  locale: string;
  paystackDirectSupported: boolean;
  approximateExchangeFromUsd: number;
}

export const CURRENCY_METADATA: Record<SupportedCurrency, CurrencyMetadata> = {
  USD: {
    code: "USD",
    symbol: "$",
    name: "US Dollar",
    locale: "en-US",
    paystackDirectSupported: true,
    approximateExchangeFromUsd: 1.0,
  },
  NGN: {
    code: "NGN",
    symbol: "₦",
    name: "Nigerian Naira",
    locale: "en-NG",
    paystackDirectSupported: true,
    approximateExchangeFromUsd: 1500,
  },
  GBP: {
    code: "GBP",
    symbol: "£",
    name: "British Pound",
    locale: "en-GB",
    paystackDirectSupported: false, // Charged in USD on Paystack account; displayed as approx. only
    approximateExchangeFromUsd: 0.79,
  },
  EUR: {
    code: "EUR",
    symbol: "€",
    name: "Euro",
    locale: "en-IE",
    paystackDirectSupported: false, // Charged in USD on Paystack account; displayed as approx. only
    approximateExchangeFromUsd: 0.92,
  },
  GHS: {
    code: "GHS",
    symbol: "GH₵",
    name: "Ghanaian Cedi",
    locale: "en-GH",
    paystackDirectSupported: true, // Supported natively by Paystack in West Africa
    approximateExchangeFromUsd: 15.5,
  },
  ZAR: {
    code: "ZAR",
    symbol: "R",
    name: "South African Rand",
    locale: "en-ZA",
    paystackDirectSupported: true, // Supported natively by Paystack in South Africa
    approximateExchangeFromUsd: 18.2,
  },
  KES: {
    code: "KES",
    symbol: "KSh",
    name: "Kenyan Shilling",
    locale: "en-KE",
    paystackDirectSupported: true, // Supported natively by Paystack in East Africa
    approximateExchangeFromUsd: 130,
  },
};

export function resolveCurrencyFromCountry(countryCode?: string | null): SupportedCurrency {
  if (!countryCode) return DEFAULT_CURRENCY;
  const upper = countryCode.trim().toUpperCase();
  return upper === "NG" ? "NGN" : "USD";
}

export function isSupportedCurrency(curr: string): curr is SupportedCurrency {
  return SUPPORTED_CURRENCIES.includes(curr.toUpperCase() as SupportedCurrency);
}

