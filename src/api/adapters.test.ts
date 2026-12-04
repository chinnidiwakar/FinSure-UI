import { describe, expect, it } from "vitest";
import {
  displayMerchant,
  effectiveCategory,
  filterByPeriod,
  groupHoldings,
  normalizeMonthlySpend,
  normalizeNetWorthSeries,
} from "./adapters";
import type { HoldingRead, TransactionRead } from "./types";
import { formatCurrency } from "@/lib/format";

describe("FinOS Adapters & Formatters", () => {
  it("groups holdings by type and filters assets vs debts", () => {
    const holdings: HoldingRead[] = [
      {
        id: "1",
        holding_type: "savings_account",
        nickname: "HDFC Savings",
        institution: "HDFC",
        currency: "INR",
        is_asset: true,
        is_active: true,
        metadata: {},
        current_balance: "150000.00",
        balance_as_of: "2026-04-01",
      },
      {
        id: "2",
        holding_type: "credit_card",
        nickname: "Regalia Gold",
        institution: "HDFC",
        currency: "INR",
        is_asset: false,
        is_active: true,
        metadata: {},
        current_balance: "-25000.00",
        balance_as_of: "2026-04-01",
      },
      {
        id: "3",
        holding_type: "savings_account",
        nickname: "Old Dormant",
        institution: null,
        currency: "INR",
        is_asset: true,
        is_active: false,
        metadata: {},
        current_balance: "100.00",
        balance_as_of: null,
      },
    ];

    const all = groupHoldings(holdings, "all");
    expect(all).toHaveLength(2);
    expect(all[0].total).toBe(150000);
    expect(all[1].total).toBe(-25000);

    const assets = groupHoldings(holdings, "assets");
    expect(assets).toHaveLength(1);
    expect(assets[0].label).toBe("Cash & Savings");

    const debts = groupHoldings(holdings, "debts");
    expect(debts).toHaveLength(1);
    expect(debts[0].label).toBe("Credit Cards");
  });

  it("resolves effective category and clean merchant name", () => {
    const txn: TransactionRead = {
      id: "t1",
      txn_date: "2026-04-10",
      txn_time: null,
      amount: "-450.00",
      txn_type: "standard",
      description_raw: "UPI/SWIGGY/12345",
      merchant_clean: "Swiggy",
      txn_ref: null,
      category: "Dining",
      user_category: "Food Delivery",
      notes: null,
      account_id: "1",
      source: "sms",
      confidence: "0.9",
      is_pending: false,
      observation_count: 1,
      needs_review: false,
    };

    expect(effectiveCategory(txn)).toBe("Food Delivery");
    expect(displayMerchant(txn)).toBe("Swiggy");
  });

  it("normalizes and filters net worth history by period", () => {
    const raw = [
      { date: "2025-01-01", net_worth: "100000", total_assets: "120000", total_liabilities: "20000" },
      { date: "2026-03-01", net_worth: "150000", total_assets: "160000", total_liabilities: "10000" },
      { date: "2026-04-01", net_worth: "160000", total_assets: "170000", total_liabilities: "10000" },
    ];
    const series = normalizeNetWorthSeries(raw);
    expect(series).toHaveLength(3);
    const oneMonth = filterByPeriod(series, "1M");
    expect(oneMonth.length).toBe(2);
  });

  it("formats INR currency with Indian numbering and compact suffixes", () => {
    expect(formatCurrency(125000, "INR")).toContain("1,25,000");
    expect(formatCurrency(250000, "INR", { compact: true })).toBe("₹2.50L");
  });

  it("filterByPeriod does not overflow on month-end dates", () => {
    // Regress: setMonth from Mar 31 rolled forward to Mar 3, dropping all of
    // February from the 1M window and leaving a ~28-day gap.
    const series = [
      { date: "2026-01-31", net_worth: 1, total_assets: 1, total_liabilities: 0 },
      { date: "2026-02-28", net_worth: 2, total_assets: 2, total_liabilities: 0 },
      { date: "2026-03-31", net_worth: 3, total_assets: 3, total_liabilities: 0 },
    ];
    const kept = filterByPeriod(series, "1M").map((p) => p.date);
    expect(kept).toContain("2026-02-28");
    expect(kept).toContain("2026-03-31");
  });

  it("filterByPeriod 3M from a 31-day month keeps the prior quarter", () => {
    const series = [
      { date: "2025-12-31", net_worth: 1, total_assets: 1, total_liabilities: 0 },
      { date: "2026-01-01", net_worth: 1, total_assets: 1, total_liabilities: 0 },
      { date: "2026-03-31", net_worth: 1, total_assets: 1, total_liabilities: 0 },
    ];
    const kept = filterByPeriod(series, "3M").map((p) => p.date);
    // 3M back from 2026-03-31 must be 2025-12-31, so the 2025-12-31 point is
    // still inside the window (the buggy setMonth landed on 2026-01-03).
    expect(kept).toContain("2025-12-31");
  });

  it("normalizeMonthlySpend reads backend `total` as expenses", () => {
    // Regress: widget only read total_spend/spend, so expense bars were 0.
    const points = [
      { month: "2026-03", total: "-125000.00", income: "200000.00", txn_count: 12 },
      { month: "2026-04", total: "80000.00", income: "150000.00", txn_count: 9 },
    ];
    const series = normalizeMonthlySpend(points);
    expect(series).toEqual([
      { month: "2026-03", income: 200000, expenses: 125000 },
      { month: "2026-04", income: 150000, expenses: 80000 },
    ]);
  });

  it("normalizeMonthlySpend honors the months window", () => {
    const points = Array.from({ length: 12 }, (_, i) => ({
      month: `2025-${String(i + 1).padStart(2, "0")}`,
      total: "1000",
      income: "2000",
      txn_count: 1,
    }));

    expect(normalizeMonthlySpend(points, 3)).toHaveLength(3);
    expect(normalizeMonthlySpend(points, 3)[0].month).toBe("2025-10");
    // 0 (ALL) keeps every point.
    expect(normalizeMonthlySpend(points, 0)).toHaveLength(12);
  });
});
