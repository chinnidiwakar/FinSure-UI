import { describe, expect, it } from "vitest";
import type { MonteCarloResponse } from "@/api/types";
import {
  DEFAULT_MONTE_CARLO_FORM,
  formFromPlan,
  planFromForm,
  successBand,
  toMonteCarloChartRows,
} from "./monteCarlo";

const response: MonteCarloResponse = {
  plan: {
    current_age: 30,
    retirement_age: 55,
    life_expectancy: 85,
    current_corpus: "0",
    monthly_contribution: "25000",
    monthly_expense_today: "50000",
    expected_return_pct: "10",
    return_volatility_pct: "12",
    inflation_pct: "6",
    safe_withdrawal_pct: "4",
  },
  simulations: 2000,
  seed: 42,
  years_to_retirement: 25,
  fire_number: "5000000",
  success_probability_pct: 74.5,
  median_corpus_at_retirement: "4500000",
  p10_corpus_at_retirement: "2000000",
  p90_corpus_at_retirement: "8000000",
  probability_reaching_fire_target_pct: 48.2,
  median_years_corpus_lasts: 27,
  on_track_median: false,
  projection: [
    {
      age: 30,
      year: 2027,
      phase: "accumulation",
      p10: "0",
      p25: "0",
      p50: "0",
      p75: "0",
      p90: "0",
      fire_target: "2400000",
      annual_contribution: "300000",
      annual_expense_nominal: "600000",
    },
    {
      age: 55,
      year: 2052,
      phase: "retirement",
      p10: "2000000",
      p25: "3000000",
      p50: "4500000",
      p75: "6000000",
      p90: "8000000",
      fire_target: "5000000",
      annual_contribution: "0",
      annual_expense_nominal: "2574056",
    },
  ],
  assumptions_note: "seeded simulation — not financial advice",
};

describe("monteCarlo helpers", () => {
  it("converts projection points into bands and omits negative band widths", () => {
    const rows = toMonteCarloChartRows(response);
    expect(rows).toHaveLength(2);
    expect(rows[1]).toMatchObject({
      age: 55,
      p10: 2000000,
      p25: 3000000,
      p50: 4500000,
      p75: 6000000,
      p90: 8000000,
      outerBase: 2000000,
      outerBand: 6000000,
      innerBase: 3000000,
      innerBand: 3000000,
    });
    expect(toMonteCarloChartRows(undefined)).toEqual([]);
  });

  it("maps success probability to risk bands", () => {
    expect(successBand(92)).toEqual({ label: "Strong", variant: "success" });
    expect(successBand(70)).toEqual({ label: "Moderate", variant: "warning" });
    expect(successBand(41)).toEqual({ label: "At risk", variant: "destructive" });
  });

  it("round-trips the plan form with volatility and simulations", () => {
    const form = formFromPlan(response.plan, 500);
    expect(form.return_volatility_pct).toBe(12);
    expect(form.simulations).toBe(500);
    expect(planFromForm(form)).toEqual({
      current_age: 30,
      retirement_age: 55,
      life_expectancy: 85,
      current_corpus: 0,
      monthly_contribution: 25000,
      monthly_expense_today: 50000,
      expected_return_pct: 10,
      return_volatility_pct: 12,
      inflation_pct: 6,
      safe_withdrawal_pct: 4,
    });
    expect(DEFAULT_MONTE_CARLO_FORM.return_volatility_pct).toBe(12);
  });
});
