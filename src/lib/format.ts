export function toNumber(val: string | number | null | undefined): number {
  if (val === null || val === undefined || val === "") return 0;
  const n = typeof val === "number" ? val : Number(val);
  return Number.isFinite(n) ? n : 0;
}

export function formatCurrency(
  amount: string | number | null | undefined,
  currency = "INR",
  options?: { compact?: boolean; showSign?: boolean; decimals?: number }
): string {
  const num = toNumber(amount);
  const locale = currency === "INR" ? "en-IN" : "en-US";
  const decimals = options?.decimals ?? (Math.abs(num) >= 1000 && options?.compact ? 1 : 0);

  if (options?.compact) {
    if (currency === "INR") {
      const abs = Math.abs(num);
      const sign = num < 0 ? "-" : options?.showSign && num > 0 ? "+" : "";
      if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(2)}Cr`;
      if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(2)}L`;
      if (abs >= 1e3) return `${sign}₹${(abs / 1e3).toFixed(1)}k`;
    }
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      notation: "compact",
      maximumFractionDigits: 1,
      signDisplay: options?.showSign ? "exceptZero" : "auto",
    }).format(num);
  }

  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    signDisplay: options?.showSign ? "exceptZero" : "auto",
  }).format(num);
}

const FOREX_TAG_RE = /^\[([A-Z]{3})\s+([\d,]+(?:\.\d+)?)\]/;

// Non-INR card alerts arrive with amount 0 and the original value embedded in
// the description ("[USD 2.00] ..."), since the INR amount is only known once
// the statement settles. Returns null when there is no such tag.
export function parseForexTag(
  description: string | null | undefined
): { currency: string; amount: number } | null {
  const m = FOREX_TAG_RE.exec(description || "");
  if (!m) return null;
  const amount = Number(m[2].replace(/,/g, ""));
  return Number.isFinite(amount) ? { currency: m[1], amount } : null;
}

export function formatPercent(val: number | null | undefined, showSign = true): string {
  const num = val ?? 0;
  const sign = showSign && num > 0 ? "+" : "";
  return `${sign}${num.toFixed(1)}%`;
}

export function localDateISO(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function formatDate(iso: string | null | undefined, style: "short" | "medium" | "month" = "medium"): string {
  if (!iso) return "—";
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  if (style === "month") {
    return d.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
  }
  if (style === "short") {
    return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  }
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function currentMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function formatMonthKey(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}
