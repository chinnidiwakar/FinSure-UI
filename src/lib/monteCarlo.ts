import type { MonteCarloResponse, RetirementPlanInput } from "@/api/types";
import { toNumber } from "@/lib/format";

export interface MonteCarloForm {
  current_age: number;
  retirement_age: number;
  life_expectancy: number;
  current_corpus: number;
  monthly_contribution: number;
  monthly_expense_today: number;
  expected_return_pct: number;
  return_volatility_pct: number;
  inflation_pct: number;
  safe_withdrawal_pct: number;
  simulations: number;
}

export const SIMULATION_OPTIONS = [500, 2000, 5000] as const;
export const DEFAULT_SIMULATIONS = 2000;
export const DEFAULT_SEED = 42;

export const DEFAULT_MONTE_CARLO_FORM: MonteCarloForm = {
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
  simulations: DEFAULT_SIMULATIONS,
};

export function formFromPlan(
  plan: RetirementPlanInput,
  simulations: number = DEFAULT_SIMULATIONS
): MonteCarloForm {
  return {
    current_age: toNumber(plan.current_age),
    retirement_age: toNumber(plan.retirement_age),
    life_expectancy: toNumber(plan.life_expectancy),
    current_corpus: toNumber(plan.current_corpus),
    monthly_contribution: toNumber(plan.monthly_contribution),
    monthly_expense_today: toNumber(plan.monthly_expense_today),
    expected_return_pct: toNumber(plan.expected_return_pct),
    return_volatility_pct:
      plan.return_volatility_pct === undefined
        ? DEFAULT_MONTE_CARLO_FORM.return_volatility_pct
        : toNumber(plan.return_volatility_pct),
    inflation_pct: toNumber(plan.inflation_pct),
    safe_withdrawal_pct: toNumber(plan.safe_withdrawal_pct),
    simulations,
  };
}

export function planFromForm(form: MonteCarloForm): RetirementPlanInput {
  return {
    current_age: form.current_age,
    retirement_age: form.retirement_age,
    life_expectancy: form.life_expectancy,
    current_corpus: form.current_corpus,
    monthly_contribution: form.monthly_contribution,
    monthly_expense_today: form.monthly_expense_today,
    expected_return_pct: form.expected_return_pct,
    return_volatility_pct: form.return_volatility_pct,
    inflation_pct: form.inflation_pct,
    safe_withdrawal_pct: form.safe_withdrawal_pct,
  };
}

export interface MonteCarloChartRow {
  age: number;
  year: number;
  phase: string;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
  target: number;
  outerBase: number;
  outerBand: number;
  innerBase: number;
  innerBand: number;
}

export function toMonteCarloChartRows(response: MonteCarloResponse | undefined): MonteCarloChartRow[] {
  if (!response) return [];
  return response.projection.map((point) => {
    const p10 = toNumber(point.p10);
    const p25 = toNumber(point.p25);
    const p50 = toNumber(point.p50);
    const p75 = toNumber(point.p75);
    const p90 = toNumber(point.p90);
    return {
      age: point.age,
      year: point.year,
      phase: point.phase,
      p10,
      p25,
      p50,
      p75,
      p90,
      target: toNumber(point.fire_target),
      outerBase: p10,
      outerBand: Math.max(0, p90 - p10),
      innerBase: p25,
      innerBand: Math.max(0, p75 - p25),
    };
  });
}

export function successBand(successPct: number): {
  label: string;
  variant: "success" | "warning" | "destructive";
} {
  if (successPct >= 85) return { label: "Strong", variant: "success" };
  if (successPct >= 60) return { label: "Moderate", variant: "warning" };
  return { label: "At risk", variant: "destructive" };
}
