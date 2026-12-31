import { toNumber } from "@/lib/format";
import type {
  HoldingRead,
  MonthlySpendPoint,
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
  property: { label: "Property", order: 14 },
  vehicle: { label: "Vehicles", order: 15 },
  crypto: { label: "Crypto", order: 16 },
  other_asset: { label: "Other Assets", order: 17 },
  other_liability: { label: "Other Debts", order: 18 },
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
    const bal = toNumber(h.current_balance_inr ?? h.current_balance);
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
 * Maps FinOS's MonthlySpend points into the {income, expenses} series the
 * Money In/Out chart renders. The backend sends spend as `total` (absolute),
 * not `total_spend`/`spend` — reading only the long aliases silently produced
 * zero-height expense bars.
 *
 * `months` caps how many trailing points are kept (default 6); pass `0` to keep
 * every point so the dashboard period picker can widen the window.
 */
export function normalizeMonthlySpend(points: MonthlySpendPoint[], months = 6) {
  const windowed = months > 0 ? points.slice(-months) : points;
  return windowed.map((m) => ({
    month: m.month,
    income: toNumber(m.income ?? m.total_income ?? 0),
    expenses: Math.abs(toNumber(m.total ?? m.total_spend ?? m.spend ?? 0)),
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

  // setMonth overflows on month-end dates: from Mar 31, "−1 month" lands on
  // Mar 3 (JS rolls the extra day forward into the *following* month), which
  // then filters out all of February. Clamp to the last valid day instead.
  const shiftMonths = (months: number) => {
    const day = cutoff.getDate();
    cutoff.setDate(1);
    cutoff.setMonth(cutoff.getMonth() + months);
    const lastDay = new Date(cutoff.getFullYear(), cutoff.getMonth() + 1, 0).getDate();
    cutoff.setDate(Math.min(day, lastDay));
  };

  if (period === "1M") shiftMonths(-1);
  else if (period === "3M") shiftMonths(-3);
  else if (period === "6M") shiftMonths(-6);
  else if (period === "1Y") cutoff.setFullYear(cutoff.getFullYear() - 1);
  else if (period === "YTD") cutoff.setMonth(0, 1);

  return series.filter((pt) => new Date(pt.date) >= cutoff);
}
