"use client";

import React, { createContext, useContext, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  SupportedCurrency,
  DEFAULT_CURRENCY,
  CURRENCY_COOKIE_NAME,
  CURRENCY_METADATA,
} from "@/lib/currency/config";
import { formatPrice } from "@/lib/currency/format";

const GEO_STORAGE_KEY = "gradedge_geo_currency";

interface CurrencyContextType {
  currency: SupportedCurrency;
  setCurrency: (c: SupportedCurrency) => void;
  format: (amountMinor: number, customCurrency?: SupportedCurrency) => string;
  isLoaded: boolean;
  supportedCurrencies: SupportedCurrency[];
  paystackDirectSupported: boolean;
}

const CurrencyContext = createContext<CurrencyContextType>({
  currency: DEFAULT_CURRENCY,
  setCurrency: () => {},
  format: (amountMinor) => formatPrice(amountMinor, DEFAULT_CURRENCY),
  isLoaded: false,
  supportedCurrencies: ["USD", "NGN"],
  paystackDirectSupported: true,
});

function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp("(^|; )" + name + "=([^;]+)"));
  return match ? decodeURIComponent(match[2]) : null;
}

function setCookie(name: string, value: string, days: number = 365) {
  if (typeof document === "undefined") return;
  const expires = new Date(Date.now() + days * 864e5).toUTCString();
  document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
}

function normalizeTwoCurrency(val?: string | null): "NGN" | "USD" | null {
  if (!val) return null;
  const upper = val.trim().toUpperCase();
  if (upper === "NGN") return "NGN";
  if (upper === "USD") return "USD";
  return null;
}

function fallbackTimezoneCurrency(): "NGN" | "USD" {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    if (tz === "Africa/Lagos") return "NGN";
  } catch {
    // Ignore Intl errors
  }
  return "USD";
}

export function CurrencyProvider({
  initialCurrency,
  children,
}: {
  initialCurrency?: SupportedCurrency;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const safeInitial: "NGN" | "USD" =
    normalizeTwoCurrency(initialCurrency) || "USD";
  const [currency, setCurrencyState] = useState<SupportedCurrency>(safeInitial);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let active = true;

    async function detectCurrency() {
      // 1. Check cookie or localStorage cache first
      const cookieVal = normalizeTwoCurrency(getCookie(CURRENCY_COOKIE_NAME));
      let storageVal: "NGN" | "USD" | null = null;
      try {
        storageVal = normalizeTwoCurrency(window.localStorage.getItem(GEO_STORAGE_KEY));
      } catch {
        // Ignore storage errors
      }

      const cached = cookieVal || storageVal;
      if (cached) {
        if (active) {
          setCurrencyState(cached);
          setCookie(CURRENCY_COOKIE_NAME, cached);
          try {
            window.localStorage.setItem(GEO_STORAGE_KEY, cached);
          } catch {
            // Ignore
          }
          setIsLoaded(true);
          if (cached !== safeInitial) {
            startTransition(() => router.refresh());
          }
        }
        return;
      }

      // 2. Fallback to lightweight IP geolocation with 2s timeout
      let detected: "NGN" | "USD" | null = null;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2000);

      try {
        const res = await fetch("https://ipapi.co/json/", {
          signal: controller.signal,
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.country_code) {
            detected = String(data.country_code).trim().toUpperCase() === "NG" ? "NGN" : "USD";
          }
        }
      } catch {
        // Timeout or network error -> fall back to timezone check below
      } finally {
        clearTimeout(timeoutId);
      }

      const finalCurrency = detected || fallbackTimezoneCurrency();
      if (!active) return;

      setCurrencyState(finalCurrency);
      setCookie(CURRENCY_COOKIE_NAME, finalCurrency);
      try {
        window.localStorage.setItem(GEO_STORAGE_KEY, finalCurrency);
      } catch {
        // Ignore
      }
      setIsLoaded(true);

      if (finalCurrency !== safeInitial) {
        startTransition(() => router.refresh());
      }
    }

    detectCurrency();
    return () => {
      active = false;
    };
  }, [router, safeInitial]);

  const setCurrency = (c: SupportedCurrency) => {
    const normalized = normalizeTwoCurrency(c) || "USD";
    setCurrencyState(normalized);
    setCookie(CURRENCY_COOKIE_NAME, normalized);
    try {
      window.localStorage.setItem(GEO_STORAGE_KEY, normalized);
    } catch {
      // Ignore
    }
    startTransition(() => {
      router.refresh();
    });
  };

  const format = (amountMinor: number, customCurrency?: SupportedCurrency) => {
    return formatPrice(amountMinor, customCurrency || currency);
  };

  const paystackDirectSupported =
    CURRENCY_METADATA[currency]?.paystackDirectSupported ?? true;

  return (
    <CurrencyContext.Provider
      value={{
        currency,
        setCurrency,
        format,
        isLoaded,
        supportedCurrencies: ["USD", "NGN"],
        paystackDirectSupported,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  return useContext(CurrencyContext);
}
