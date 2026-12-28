import { formatPrice } from "@/lib/currency/format";
export { formatPrice };

export function cn(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(" ");
}

export function formatCurrency(amountMinor: number, currency: string = "USD", locale?: string): string {
  return formatPrice(amountMinor, currency, locale);
}

