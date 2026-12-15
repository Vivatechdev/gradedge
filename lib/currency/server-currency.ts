import { cookies, headers } from "next/headers";
import { CURRENCY_COOKIE_NAME, resolveCurrencyFromCountry } from "./config";

export async function getServerDisplayCurrency(): Promise<"NGN" | "USD"> {
  const cookieStore = await cookies();
  const rawCookie = cookieStore.get(CURRENCY_COOKIE_NAME)?.value?.toUpperCase();
  if (rawCookie === "NGN") return "NGN";
  if (rawCookie === "USD") return "USD";

  const headerStore = await headers();
  const headerCurrency = headerStore.get("x-gradedge-currency")?.toUpperCase();
  if (headerCurrency === "NGN") return "NGN";
  if (headerCurrency === "USD") return "USD";

  const country =
    headerStore.get("x-vercel-ip-country") ||
    headerStore.get("cf-ipcountry") ||
    headerStore.get("x-country");
  return resolveCurrencyFromCountry(country) === "NGN" ? "NGN" : "USD";
}

