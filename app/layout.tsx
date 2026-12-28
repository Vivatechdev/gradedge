import type { Metadata } from "next";
import { Fraunces, Instrument_Sans } from "next/font/google";
import { cookies } from "next/headers";
import { CurrencyProvider } from "@/components/currency/currency-context";
import {
  CURRENCY_COOKIE_NAME,
  DEFAULT_CURRENCY,
  SupportedCurrency,
  isSupportedCurrency,
} from "@/lib/currency/config";
import { CookieNotice } from "@/components/privacy/cookie-notice";
import { NavigationProgress } from "@/components/layout/navigation-progress";
import "./globals.css";

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  axes: ["opsz"],
  display: "swap",
});

const instrumentSans = Instrument_Sans({
  variable: "--font-instrument-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://getgradedge.com"),
  title: {
    template: "%s | GradEdge Academic Solutions",
    default: "GradEdge Academic Solutions | Graduate Research Coaching and Mentoring",
  },
  description:
    "Rigorous, ethical academic coaching, dissertation mentoring, research design, and data analysis support for postgraduate researchers worldwide.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const rawCurrency = cookieStore.get(CURRENCY_COOKIE_NAME)?.value;
  const initialCurrency: SupportedCurrency =
    rawCurrency && isSupportedCurrency(rawCurrency)
      ? (rawCurrency.toUpperCase() as SupportedCurrency)
      : DEFAULT_CURRENCY;

  return (
    <html lang="en" className={`${fraunces.variable} ${instrumentSans.variable} h-full antialiased`}>
      <head>
        <meta charSet="utf-8" />
        {process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN && (
          <script
            defer
            data-domain={process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN}
            src="https://plausible.io/js/script.js"
          />
        )}
      </head>
      <body className="min-h-full flex flex-col bg-paper text-tone-body font-sans">
        <NavigationProgress />
        <CurrencyProvider initialCurrency={initialCurrency}>
          {children}
          <CookieNotice />
        </CurrencyProvider>
      </body>
    </html>
  );
}
