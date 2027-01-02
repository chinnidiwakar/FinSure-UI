import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Play, Save, Sparkles, TrendingUp } from "lucide-react";
import { finosApi } from "@/api/client";
import type { RetirementPlanInput } from "@/api/types";
import { Card, InsetCard, InsetWell } from "@/components/ds/Card";
import { Badge } from "@/components/ds/Badge";
import { Button } from "@/components/ds/Button";
import { Input, Label } from "@/components/ds/Field";
import { useToast } from "@/components/ds/Toast";
import { ChartDataTable } from "@/components/charts/ChartDataTable";
import { chartTooltipLabelStyle, chartTooltipStyle } from "@/components/charts/ChartTooltip";
import { useApp, useMoney } from "@/context/AppContext";
import {
  DEFAULT_MONTE_CARLO_FORM,
  DEFAULT_SEED,
  DEFAULT_SIMULATIONS,
  SIMULATION_OPTIONS,
  formFromPlan,
  planFromForm,
  successBand,
  toMonteCarloChartRows,
  type MonteCarloChartRow,
  type MonteCarloForm,
} from "@/lib/monteCarlo";
import { toNumber } from "@/lib/format";
import { maskInsightCopy, type MoneyFormatters } from "@/lib/privacy";
import { cn } from "@/lib/cn";

type PlanField = Exclude<keyof MonteCarloForm, "simulations">;

const PLAN_FIELDS: {
  key: PlanField;
  label: string;
  min?: number;
  max?: number;
  step?: number;
}[] = [
  { key: "current_age", label: "Current age", min: 18, max: 90 },
  { key: "retirement_age", label: "Retire age", min: 20, max: 95 },
  { key: "life_expectancy", label: "Life expectancy", min: 40, max: 110 },
  { key: "current_corpus", label: "Current corpus (₹)", min: 0 },
  { key: "monthly_contribution", label: "Monthly SIP (₹)", min: 0 },
  { key: "monthly_expense_today", label: "Monthly expense (₹)", min: 0 },
  { key: "expected_return_pct", label: "Return (% p.a.)", min: 0, max: 40, step: 0.5 },
  { key: "return_volatility_pct", label: "Volatility (% p.a.)", min: 0, max: 40, step: 0.5 },
  { key: "inflation_pct", label: "Inflation (% p.a.)", min: 0, max: 25, step: 0.5 },
  { key: "safe_withdrawal_pct", label: "SWR (%)", min: 1, max: 15, step: 0.25 },
];

function MonteCarloChartTooltip({
  active,
  payload,
  money,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: MonteCarloChartRow }>;
  money: MoneyFormatters["money"];
}) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;
  const items = [
    { label: "90th percentile", value: row.p90 },
    { label: "75th percentile", value: row.p75 },
    { label: "Median", value: row.p50, strong: true },
    { label: "25th percentile", value: row.p25 },
    { label: "10th percentile", value: row.p10 },
    { label: "FIRE target", value: row.target },
  ];
  return (
    <div style={chartTooltipStyle}>
      <div style={chartTooltipLabelStyle}>
        Age {row.age} · {row.phase === "retirement" ? "Retirement" : "Accumulation"}
      </div>
      <div className="space-y-1">
        {items.map((item) => (
          <div
            key={item.label}
            className={cn(
              "flex items-center justify-between gap-5 text-xs tabular-nums",
              item.strong && "font-semibold"
            )}
          >
            <span className="text-secondary">{item.label}</span>
            <span data-privacy>{money(item.value, "INR", { compact: true })}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MonteCarloPanel() {
  const { privacyMode } = useApp();
  const { money, percent } = useMoney();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [form, setForm] = useState<MonteCarloForm>({ ...DEFAULT_MONTE_CARLO_FORM });
  const [submitted, setSubmitted] = useState<{
    plan: RetirementPlanInput;
    simulations: number;
    seed: number;
  } | null>(null);
  const seededRef = useRef(false);

  const {
    data: planData,
    isLoading: planLoading,
    isError: planError,
    refetch: refetchPlan,
  } = useQuery({
    queryKey: ["retirement", "plan"],
    queryFn: finosApi.retirementPlan,
  });

  const { data: dash } = useQuery({
    queryKey: ["dashboard", "summary"],
    queryFn: finosApi.dashboardSummary,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!planData?.plan || seededRef.current) return;
    seededRef.current = true;
    const next = formFromPlan(planData.plan, DEFAULT_SIMULATIONS);
    setForm(next);
    setSubmitted({ plan: planFromForm(next), simulations: next.simulations, seed: DEFAULT_SEED });
  }, [planData?.plan]);

  const {
    data: result,
    isFetching: simulating,
    isError: simError,
    error: simErrorObj,
    refetch: refetchSimulation,
  } = useQuery({
    queryKey: [
      "reports",
      "monte-carlo",
      submitted?.plan,
      submitted?.simulations,
      submitted?.seed,
    ],
    queryFn: () => {
      if (!submitted) throw new Error("No simulation request");
      return finosApi.monteCarlo({
        plan: submitted.plan,
        simulations: submitted.simulations,
        seed: submitted.seed,
      });
    },
    enabled: !!submitted,
    staleTime: 60_000,
    retry: false,
  });

  const saveMut = useMutation({
    mutationFn: () => finosApi.saveRetirementPlan(planFromForm(form)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["retirement", "plan"] });
      toast("Assumptions saved", "success");
    },
    onError: (e: Error) => toast(e.message || "Could not save assumptions", "error"),
  });

  const runSimulation = () => {
    setSubmitted({
      plan: planFromForm(form),
      simulations: form.simulations,
      seed: DEFAULT_SEED,
    });
  };

  const setNum = (key: PlanField, raw: string) => {
    setForm((prev) => ({ ...prev, [key]: raw === "" ? 0 : Number(raw) }));
  };

  const chartRows = useMemo(() => toMonteCarloChartRows(result), [result]);

  if (planLoading && !planData) {
    return (
      <Card className="p-8 text-center text-sm text-secondary">Loading retirement assumptions…</Card>
    );
  }

  if (planError && !planData) {
    return (
      <Card className="p-8 text-center space-y-3">
        <p className="text-sm font-medium">Couldn&apos;t load retirement assumptions</p>
        <p className="text-xs text-secondary">Check your connection or server, then try again.</p>
        <Button variant="outline" onClick={() => void refetchPlan()}>
          Try again
        </Button>
      </Card>
    );
  }

  const band = result ? successBand(result.success_probability_pct) : null;
  const lifeAge =
    result?.projection[result.projection.length - 1]?.age ?? planData?.plan.life_expectancy ?? 85;
  const retirementAge =
    result ? result.plan.current_age + result.years_to_retirement : form.retirement_age;

  return (
    <div className="space-y-5">
      <Card className="p-5 sm:p-6 space-y-4 no-print">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-container-inset border border-divider flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-primary" />
            </div>
            <div>
              <h2 className="text-sm font-semibold tracking-[-0.01em] text-primary">
                Monte Carlo assumptions
              </h2>
              <p className="text-mini text-subdued">
                Simulate accumulation and retirement drawdown with annual return volatility.
              </p>
            </div>
          </div>
          {dash?.net_worth !== undefined && (
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  current_corpus: Math.max(0, Math.round(toNumber(dash.net_worth))),
                }))
              }
              className="inline-flex items-center gap-1 text-xs font-medium text-info finos-link"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              Use current net worth
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {PLAN_FIELDS.map((field) => (
            <div key={field.key} className="space-y-1">
              <Label>{field.label}</Label>
              <Input
                type="number"
                min={field.min}
                max={field.max}
                step={field.step ?? 1}
                value={form[field.key]}
                onChange={(e) => setNum(field.key, e.target.value)}
              />
            </div>
          ))}
          <div className="space-y-1">
            <Label>Simulations</Label>
            <select
              value={form.simulations}
              onChange={(e) => setForm((prev) => ({ ...prev, simulations: Number(e.target.value) }))}
              className="w-full rounded-lg bg-surface border border-border-secondary px-3 py-2 text-xs text-primary"
            >
              {SIMULATION_OPTIONS.map((count) => (
                <option key={count} value={count}>
                  {count.toLocaleString("en-IN")}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end gap-2">
            <Button type="button" onClick={runSimulation} disabled={simulating}>
              <Play className="w-3.5 h-3.5" />
              {simulating ? "Running…" : "Run simulation"}
            </Button>
          </div>
          <div className="flex items-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => saveMut.mutate()}
              disabled={saveMut.isPending}
            >
              <Save className="w-3.5 h-3.5" />
              {saveMut.isPending ? "Saving…" : "Save assumptions"}
            </Button>
          </div>
        </div>
      </Card>

      {simError ? (
        <Card className="p-8 text-center space-y-3">
          <p className="text-sm font-medium">Couldn&apos;t run the simulation</p>
          <p className="text-xs text-secondary">
            {simErrorObj instanceof Error ? simErrorObj.message : "Check your connection and try again."}
          </p>
          <Button variant="outline" onClick={() => void refetchSimulation()}>
            Try again
          </Button>
        </Card>
      ) : !result ? (
        <div className="space-y-4">
          <div className="h-24 rounded-2xl bg-container shadow-border-xs finos-skeleton" />
          <div className="h-80 rounded-2xl bg-container shadow-border-xs finos-skeleton" />
        </div>
      ) : (
        <div className="space-y-5">
          <InsetWell className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1 finos-print-block">
            <InsetCard className="p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="text-mini font-medium text-secondary">Success probability</div>
                {band && <Badge variant={band.variant}>{band.label}</Badge>}
              </div>
              <div className="mt-1 text-lg leading-tight font-semibold tabular-nums" data-privacy>
                {percent(result.success_probability_pct, false)}
              </div>
              <div className="text-micro text-subdued mt-0.5">
                corpus lasts through age {lifeAge}
              </div>
            </InsetCard>
            <InsetCard className="p-4">
              <div className="text-mini font-medium text-secondary">Median at retirement</div>
              <div className="mt-1 text-lg leading-tight font-semibold tabular-nums" data-privacy>
                {money(toNumber(result.median_corpus_at_retirement), "INR", { compact: true })}
              </div>
              <div className="text-micro text-subdued mt-0.5">
                at age {retirementAge}
              </div>
            </InsetCard>
            <InsetCard className="p-4">
              <div className="text-mini font-medium text-secondary">10th–90th percentile</div>
              <div className="mt-1 text-lg leading-tight font-semibold tabular-nums" data-privacy>
                {money(toNumber(result.p10_corpus_at_retirement), "INR", { compact: true })}
                {" – "}
                {money(toNumber(result.p90_corpus_at_retirement), "INR", { compact: true })}
              </div>
              <div className="text-micro text-subdued mt-0.5">at retirement</div>
            </InsetCard>
            <InsetCard className="p-4">
              <div className="text-mini font-medium text-secondary">Chance of hitting FIRE target</div>
              <div className="mt-1 text-lg leading-tight font-semibold tabular-nums" data-privacy>
                {percent(result.probability_reaching_fire_target_pct, false)}
              </div>
              <div className="text-micro text-subdued mt-0.5">
                target{" "}
                <span data-privacy>
                  {money(toNumber(result.fire_number), "INR", { compact: true })}
                </span>
              </div>
            </InsetCard>
          </InsetWell>

          <Card className="p-5 sm:p-6 space-y-4 finos-print-block">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-medium">Projected retirement corpus</h2>
                <p className="text-xs text-secondary mt-0.5">
                  Percentile outcomes across {result.simulations.toLocaleString("en-IN")} seeded
                  simulations · age {result.plan.current_age}–{lifeAge}
                </p>
              </div>
              <div className="flex items-center gap-3 text-micro text-secondary flex-wrap">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: "var(--chart-2)", opacity: 0.28 }} />
                  P10–P90
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: "var(--chart-2)", opacity: 0.5 }} />
                  P25–P75
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-0.5 rounded-full" style={{ backgroundColor: "var(--chart-1)" }} />
                  Median
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-0.5 rounded-full border-t border-dashed"
                    style={{ borderColor: "var(--color-text-subdued)" }}
                  />
                  FIRE target
                </span>
              </div>
            </div>

            <div className="h-72 sm:h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={chartRows}
                  margin={{ top: 8, right: 12, left: 4, bottom: 0 }}
                  accessibilityLayer
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-divider)" vertical={false} />
                  <XAxis
                    dataKey="age"
                    tick={{ fontSize: 12, fill: "var(--color-text-subdued)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => money(Number(v), "INR", { compact: true })}
                    tick={{ fontSize: 12, fill: "var(--color-text-subdued)" }}
                    axisLine={false}
                    tickLine={false}
                    width={74}
                  />
                  <Tooltip
                    content={(props) => (
                      <MonteCarloChartTooltip
                        active={props.active}
                        payload={
                          props.payload as unknown as
                            | ReadonlyArray<{ payload?: MonteCarloChartRow }>
                            | undefined
                        }
                        money={money}
                      />
                    )}
                  />
                  <Area
                    type="monotone"
                    dataKey="p10"
                    stackId="outer"
                    stroke="none"
                    fill="transparent"
                    fillOpacity={0}
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="outerBand"
                    stackId="outer"
                    stroke="none"
                    fill="var(--chart-2)"
                    fillOpacity={0.12}
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="p25"
                    stackId="inner"
                    stroke="none"
                    fill="transparent"
                    fillOpacity={0}
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="innerBand"
                    stackId="inner"
                    stroke="none"
                    fill="var(--chart-2)"
                    fillOpacity={0.2}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="p50"
                    stroke="var(--chart-1)"
                    strokeWidth={2.25}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="target"
                    stroke="var(--color-text-subdued)"
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                    dot={false}
                    isAnimationActive={false}
                  />
                  {retirementAge >= result.plan.current_age && retirementAge <= lifeAge && (
                    <ReferenceLine
                      x={retirementAge}
                      stroke="var(--color-text-subdued)"
                      strokeDasharray="4 4"
                      label={{
                        value: "Retire",
                        position: "top",
                        fill: "var(--color-text-subdued)",
                        fontSize: 12,
                      }}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            <ChartDataTable
              title="Monte Carlo data"
              rows={chartRows}
              columns={[
                { key: "age", label: "Age", render: (row) => row.age },
                {
                  key: "p10",
                  label: "P10",
                  align: "right",
                  render: (row) => (
                    <span data-privacy>{money(row.p10, "INR", { compact: true })}</span>
                  ),
                },
                {
                  key: "p25",
                  label: "P25",
                  align: "right",
                  render: (row) => (
                    <span data-privacy>{money(row.p25, "INR", { compact: true })}</span>
                  ),
                },
                {
                  key: "p50",
                  label: "Median",
                  align: "right",
                  render: (row) => (
                    <span data-privacy>{money(row.p50, "INR", { compact: true })}</span>
                  ),
                },
                {
                  key: "p75",
                  label: "P75",
                  align: "right",
                  render: (row) => (
                    <span data-privacy>{money(row.p75, "INR", { compact: true })}</span>
                  ),
                },
                {
                  key: "p90",
                  label: "P90",
                  align: "right",
                  render: (row) => (
                    <span data-privacy>{money(row.p90, "INR", { compact: true })}</span>
                  ),
                },
                {
                  key: "target",
                  label: "FIRE target",
                  align: "right",
                  render: (row) => (
                    <span data-privacy>{money(row.target, "INR", { compact: true })}</span>
                  ),
                },
              ]}
            />
          </Card>

          <Card className="p-4 space-y-2 finos-print-block">
            <div className="text-mini font-semibold uppercase tracking-[0.08em] text-subdued">
              About this simulation
            </div>
            <p className="text-xs text-secondary" data-privacy>
              {maskInsightCopy(result.assumptions_note, privacyMode)}
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-micro text-subdued">
              <span>
                Median corpus lasts {result.median_years_corpus_lasts} retirement year
                {result.median_years_corpus_lasts === 1 ? "" : "s"}
              </span>
              <span>
                {result.on_track_median ? "Median reaches FIRE target" : "Median below FIRE target"}
              </span>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
