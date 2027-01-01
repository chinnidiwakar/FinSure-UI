import { formatCurrency, formatPercent } from "./format";

export const PRIVACY_MASK = "••••";

export interface MoneyFormatters {
  masked: boolean;
  /** Currency amounts for HTML, SVG text, native titles, tooltips and aria labels. */
  money: (
    amount: string | number | null | undefined,
    currency?: string,
    options?: { compact?: boolean; showSign?: boolean; decimals?: number }
  ) => string;
  percent: (val: number | null | undefined, showSign?: boolean) => string;
}

const INSIGHT_AMOUNT_RE = /(?:₹|\$)?\d[\d,]*(?:\.\d+)?%?/g;

/** Hide figures inside insight titles and bodies while privacy mode is on. */
export function maskInsightCopy(text: string, masked: boolean): string {
  if (!masked || !text) return text;
  return text.replace(INSIGHT_AMOUNT_RE, PRIVACY_MASK);
}

export function createMoneyFormatters(masked: boolean): MoneyFormatters {
  if (!masked) {
    return {
      masked: false,
      money: (amount, currency, options) => formatCurrency(amount, currency, options),
      percent: (val, showSign) => formatPercent(val, showSign),
    };
  }
  return {
    masked: true,
    money: () => PRIVACY_MASK,
    percent: () => PRIVACY_MASK,
  };
}
