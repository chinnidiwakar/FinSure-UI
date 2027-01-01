import { describe, expect, it } from "vitest";
import { buildGoldLedger } from "./goldLedger";
import { paceEstimate } from "../spend/SpendKpis";
import type { HoldingRead, SpendSummary } from "@/api/types";

function goldHolding(overrides: Partial<HoldingRead> = {}): HoldingRead {
  return {
    id: "g1",
    holding_type: "gold",
    nickname: "MMTC Gold",
    institution: null,
    currency: "INR",
    is_asset: true,
    is_active: true,
    metadata: {
      metal: "gold",
      purity: "24K",
      purchases: [
        { date: "2026-01-10", grams: 2, total_cost_inr: 12000, rate_per_gram: 6000, invoice_no: "A1" },
        { date: "2026-03-05", grams: 3, total_cost_inr: 21000, rate_per_gram: 7000, invoice_no: "A2" },
      ],
    },
    current_balance: "30000",
    balance_as_of: "2026-04-01",
    ...overrides,
  };
}

describe("buildGoldLedger", () => {
  it("flattens lots newest-first with running cumulative grams", () => {
    const ledger = buildGoldLedger([goldHolding()], {
      gold_24k: 8000,
      gold_22k: 7500,
      gold_18k: 6100,
      silver_999: 90,
      currency: "INR",
      unit: "g",
    });

    expect(ledger.map((r) => r.date)).toEqual(["2026-03-05", "2026-01-10"]);
    // cumulative is computed per-holding in date order, so the newer lot carries the total
    const newer = ledger.find((r) => r.date === "2026-03-05")!;
    expect(newer.cumulativeGrams).toBe(5);
    expect(newer.valueToday).toBe(3 * 8000);
    expect(newer.gain).toBe(24000 - 21000);
    expect(newer.gainPct).toBeCloseTo((3000 / 21000) * 100, 5);
  });

  it("returns an empty ledger when there are no purchase lots", () => {
    const ledger = buildGoldLedger([goldHolding({ metadata: {} })], null);
    expect(ledger).toEqual([]);
  });

  it("synthesizes an opening lot from grams and invested value", () => {
    const ledger = buildGoldLedger(
      [
        goldHolding({
          metadata: {
            metal: "gold",
            purity: "24K",
            quantity_grams: 25,
            invested_value: 150000,
            purchase_date: "2026-06-01",
          },
        }),
      ],
      {
        gold_24k: 8000,
        gold_22k: 7500,
        gold_18k: 6100,
        silver_999: 90,
        currency: "INR",
        unit: "g",
      }
    );
    expect(ledger).toHaveLength(1);
    expect(ledger[0].grams).toBe(25);
    expect(ledger[0].total_cost_inr).toBe(150000);
    expect(ledger[0].valueToday).toBe(200000);
    expect(ledger[0].gain).toBe(50000);
    expect(ledger[0].source).toBe("opening");
  });

  it("uses 22K rate for 22K purity gold", () => {
    const h = goldHolding({
      metadata: {
        metal: "gold",
        purity: "22K",
        purchases: [{ date: "2026-02-01", grams: 1, total_cost_inr: 7000, rate_per_gram: 7000 }],
      },
    });
    const ledger = buildGoldLedger([h], {
      gold_24k: 8000,
      gold_22k: 7500,
      gold_18k: 6100,
      silver_999: null,
      currency: "INR",
      unit: "g",
    });
    expect(ledger[0].liveRate).toBe(7500);
  });
});

function spendSummary(overrides: Partial<SpendSummary> = {}): SpendSummary {
  return {
    month: "2026-04",
    total_spend: "10000",
    total_income: "50000",
    prev_total_spend: "8000",
    prev_total_income: "45000",
    daily_spend: [],
    prev_daily_spend: [],
    uncategorized_count: 0,
    auto_cat_count: 0,
    user_cat_count: 0,
    review_count: 0,
    categories: [],
    income_categories: [],
    ...overrides,
  };
}

describe("paceEstimate", () => {
  it("returns null for a past month", () => {
    expect(paceEstimate(spendSummary(), "2020-01")).toBeNull();
  });

  it("returns null when there is not enough prior-month data", () => {
    const now = new Date();
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    expect(paceEstimate(spendSummary({ prev_daily_spend: [] }), month)).toBeNull();
  });

  it("projects month-end spend from last month's remainder", () => {
    // Fixed "today" so the expectation doesn't shift near month-end.
    const today = new Date(2026, 3, 10); // 2026-04-10
    const ahead = [1, 11, 12, 13, 14, 15].map((d) => ({
      day: `2026-03-${String(d).padStart(2, "0")}`,
      total: "1000",
    }));

    const pace = paceEstimate(
      spendSummary({ total_spend: "5000", prev_daily_spend: ahead }),
      "2026-04",
      today
    );
    // Only the five prior-month days after the 10th (11–15) count toward the remainder;
    // the 1st is already in the past.
    expect(pace).toBe(5000 + 5 * 1000);
  });
});
