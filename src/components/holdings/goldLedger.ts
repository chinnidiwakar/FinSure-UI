import type { HoldingRead, MetalRates } from "@/api/types";
import { toNumber } from "@/lib/format";

export interface GoldPurchaseLot {
  date: string;
  grams: number;
  total_cost_inr: number;
  rate_per_gram: number;
  invoice_no?: string | null;
  order_id?: string | null;
  source?: string;
}

export interface GoldLedgerRow extends GoldPurchaseLot {
  holdingId: string;
  holdingName: string;
  metal: string;
  cumulativeGrams: number;
  liveRate: number | null;
  valueToday: number | null;
  gain: number | null;
  gainPct: number | null;
}

function liveRateFor(
  metadata: Record<string, unknown>,
  rates: MetalRates | null | undefined
): number | null {
  const metal = String(metadata.metal ?? "gold").toLowerCase();
  const purity = String(
    metadata.purity ?? (metal === "silver" ? "999" : "24K")
  ).toUpperCase();
  const unitPrice = toNumber(metadata.unit_price as number);

  if (!rates) return unitPrice > 0 ? unitPrice : null;

  if (metal === "silver" && rates.silver_999 !== null) return rates.silver_999;
  if (metal === "gold") {
    if (purity.includes("22")) return rates.gold_22k;
    if (purity.includes("18")) return rates.gold_18k;
    return rates.gold_24k;
  }
  return unitPrice > 0 ? unitPrice : null;
}

/**
 * Flattens every recorded gold/silver purchase lot across all holdings into a
 * single newest-first ledger with running cumulative grams and today's
 * mark-to-market value.
 */
export function buildGoldLedger(
  holdings: HoldingRead[],
  rates: MetalRates | null | undefined
): GoldLedgerRow[] {
  const rows: GoldLedgerRow[] = [];

  for (const h of holdings) {
    const metadata = (h.metadata ?? {}) as Record<string, unknown>;
    const metal = String(metadata.metal ?? "gold").toLowerCase();
    const liveRate = liveRateFor(metadata, rates);

    const rawLots = Array.isArray(metadata.purchases)
      ? (metadata.purchases as GoldPurchaseLot[])
      : [];
    const grams = toNumber((metadata.quantity_grams ?? metadata.quantity) as number);
    const invested = toNumber(metadata.invested_value as number);
    const lots =
      rawLots.length > 0
        ? rawLots
        : grams > 0 && invested > 0
          ? [
              {
                date: String(metadata.purchase_date ?? h.balance_as_of ?? ""),
                grams,
                total_cost_inr: invested,
                rate_per_gram: invested / grams,
                source: "opening",
              } satisfies GoldPurchaseLot,
            ]
          : [];
    const sortedLots = [...lots].sort((a, b) =>
      String(a.date).localeCompare(String(b.date))
    );

    let running = 0;
    for (const lot of sortedLots) {
      running += Number(lot.grams || 0);
      const valueToday = liveRate !== null ? lot.grams * liveRate : null;
      const gain =
        valueToday !== null && lot.total_cost_inr > 0
          ? valueToday - lot.total_cost_inr
          : null;
      const gainPct =
        gain !== null && lot.total_cost_inr > 0
          ? (gain / lot.total_cost_inr) * 100
          : null;

      rows.push({
        ...lot,
        holdingId: h.id,
        holdingName: h.nickname,
        metal: metal.toUpperCase(),
        cumulativeGrams: running,
        liveRate,
        valueToday,
        gain,
        gainPct,
      });
    }
  }

  return rows.sort((a, b) => String(b.date).localeCompare(String(a.date)));
}
