import { toNumber } from "@/lib/format";
import type {
  HoldingRead,
  NetWorthPoint,
  TransactionRead,
} from "./types";

export interface AccountGroup {
  key: string;
  label: string;
  isAsset: boolean;
  total: number;
  accounts: HoldingRead[];
}

const HOLDING_GROUP_META: Record<string, { label: string; order: number }> = {
  savings_account: { label: "Cash & Savings", order: 1 },
  current_account: { label: "Checking & Current", order: 2 },
  wallet: { label: "Wallets", order: 3 },
  credit_card: { label: "Credit Cards", order: 4 },
  fd: { label: "Fixed Deposits", order: 5 },
  stock: { label: "Stocks", order: 6 },
  mutual_fund: { label: "Mutual Funds", order: 7 },
  etf: { label: "ETFs", order: 8 },
  us_stock: { label: "US Stocks", order: 9 },
  nps: { label: "NPS", order: 10 },
  epf: { label: "EPF", order: 11 },
  ppf: { label: "PPF", order: 12 },
  gold: { label: "Gold", order: 13 },
  other: { label: "Other", order: 99 },
};

export function formatHoldingType(type: string): string {
  return (
    HOLDING_GROUP_META[type]?.label ??
    type
      .split("_")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ")
  );
}

/**
 * Groups FinOS holdings into Sure-style sidebar / balance sheet groups.
 */
export function groupHoldings(
  holdings: HoldingRead[],
  filter: "all" | "assets" | "debts" = "all"
): AccountGroup[] {
  const filtered = holdings.filter((h) => {
    if (!h.is_active) return false;
    if (filter === "assets") return h.is_asset;
    if (filter === "debts") return !h.is_asset;
    return true;
  });

  const map = new Map<string, AccountGroup>();
  for (const h of filtered) {
    const key = h.holding_type;
    const existing = map.get(key);
    const bal = toNumber(h.current_balance);
    if (existing) {
      existing.accounts.push(h);
      existing.total += bal;
    } else {
      map.set(key, {
        key,
        label: formatHoldingType(key),
        isAsset: h.is_asset,
        total: bal,
        accounts: [h],
      });
    }
  }

  return Array.from(map.values()).sort(
    (a, b) =>
      (HOLDING_GROUP_META[a.key]?.order ?? 50) -
      (HOLDING_GROUP_META[b.key]?.order ?? 50)
  );
}

export function effectiveCategory(txn: TransactionRead): string {
  return txn.user_category || txn.category || "Uncategorized";
}

export function displayMerchant(txn: TransactionRead): string {
  return txn.merchant_clean || txn.description_raw;
}

/**
 * Normalizes net worth history points into numeric series for Recharts.
 */
export function normalizeNetWorthSeries(points: NetWorthPoint[]) {
  return points.map((p) => ({
    date: p.date,
    netWorth: toNumber(p.net_worth),
    assets: toNumber(p.total_assets),
    liabilities: Math.abs(toNumber(p.total_liabilities)),
  }));
}

/**
 * Filters a time series by Sure's period picker ("1M", "3M", "6M", "YTD", "1Y", "ALL").
 */
export function filterByPeriod<T extends { date: string }>(
  series: T[],
  period: "1M" | "3M" | "6M" | "YTD" | "1Y" | "ALL"
): T[] {
  if (period === "ALL" || series.length === 0) return series;
  const latest = new Date(series[series.length - 1].date);
  const cutoff = new Date(latest);

  if (period === "1M") cutoff.setMonth(cutoff.getMonth() - 1);
  else if (period === "3M") cutoff.setMonth(cutoff.getMonth() - 3);
  else if (period === "6M") cutoff.setMonth(cutoff.getMonth() - 6);
  else if (period === "1Y") cutoff.setFullYear(cutoff.getFullYear() - 1);
  else if (period === "YTD") cutoff.setMonth(0, 1);

  return series.filter((pt) => new Date(pt.date) >= cutoff);
}
