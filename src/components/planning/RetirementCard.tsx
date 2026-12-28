import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Sparkles, TrendingUp } from "lucide-react";
import { finosApi } from "@/api/client";
import type { RetirementPlanInput } from "@/api/types";
import { Card, InsetCard, InsetWell } from "@/components/ds/Card";
import { Badge } from "@/components/ds/Badge";
import { Input, Label } from "@/components/ds/Field";
import { useToast } from "@/components/ds/Toast";
import { ChartDataTable } from "@/components/charts/ChartDataTable";
import { formatCurrency, toNumber } from "@/lib/format";
import { cn } from "@/lib/cn";

export function RetirementCard() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data } = useQuery({
    queryKey: ["retirement", "plan"],
    queryFn: finosApi.retirementPlan,
  });

  const { data: dash } = useQuery({
    queryKey: ["dashboard", "summary"],
    queryFn: finosApi.dashboardSummary,
    staleTime: 60_000,
  });

  const [form, setForm] = useState<RetirementPlanInput>({
    current_age: 30,
    retirement_age: 55,
    life_expectancy: 85,
    current_corpus: 0,
    monthly_contribution: 25000,
    monthly_expense_today: 50000,
    expected_return_pct: 10,
    inflation_pct: 6,
    safe_withdrawal_pct: 4,
  });

  useEffect(() => {
    if (data?.plan) {
      setForm({
        current_age: data.plan.current_age,
        retirement_age: data.plan.retirement_age,
        life_expectancy: data.plan.life_expectancy,
        current_corpus: toNumber(data.plan.current_corpus),
        monthly_contribution: toNumber(data.plan.monthly_contribution),
        monthly_expense_today: toNumber(data.plan.monthly_expense_today),
        expected_return_pct: toNumber(data.plan.expected_return_pct),
        inflation_pct: toNumber(data.plan.inflation_pct),
        safe_withdrawal_pct: toNumber(data.plan.safe_withdrawal_pct),
      });
    }
  }, [data?.plan]);

  const saveMut = useMutation({
    mutationFn: () => finosApi.saveRetirementPlan(form),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["retirement", "plan"] });
      toast("Retirement plan updated", "success");
    },
    onError: (e: Error) => toast(e.message || "Could not save plan", "error"),
  });

  const chartData = (data?.projection ?? []).map((p) => ({
    age: p.age,
    corpus: toNumber(p.corpus),
    target: toNumber(p.fire_target),
  }));

  const onTrack = !!data?.on_track;
  const setNum = (key: keyof RetirementPlanInput, raw: string) =>
    setForm((prev) => ({ ...prev, [key]: raw === "" ? 0 : Number(raw) }));

  return (
    <div className="space-y-5">
      <Card className="p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-container-inset border border-divider flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4 text-primary" />
            </div>
            <div>
              <h2 className="text-sm font-semibold tracking-[-0.01em] text-primary">
                Retirement &amp; FIRE Projection
              </h2>
              <p className="text-mini text-subdued">
                Inflation-adjusted corpus projection using your withdrawal rate.
              </p>
            </div>
          </div>
          {data && (
            <Badge variant={onTrack ? "success" : "warning"}>
              {onTrack ? "On track" : "Shortfall"}
            </Badge>
          )}
        </div>

        {data && (
          <InsetWell className="grid grid-cols-2 lg:grid-cols-4 gap-1">
            <InsetCard className="p-3.5">
              <div className="text-mini text-secondary">FIRE Target</div>
              <div className="mt-1 text-base font-semibold tabular-nums" data-privacy>
                {formatCurrency(data.fire_number, "INR", { compact: true })}
              </div>
              <div className="text-micro text-subdued">at age {form.retirement_age}</div>
            </InsetCard>
            <InsetCard className="p-3.5">
              <div className="text-mini text-secondary">Projected Corpus</div>
              <div
                className={cn(
                  "mt-1 text-base font-semibold tabular-nums",
                  onTrack ? "text-success" : "text-warning"
                )}
                data-privacy
              >
                {formatCurrency(data.projected_corpus_at_retirement, "INR", { compact: true })}
              </div>
              <div className="text-micro text-subdued">{data.years_to_retirement} yrs away</div>
            </InsetCard>
            <InsetCard className="p-3.5">
              <div className="text-mini text-secondary">{onTrack ? "Surplus" : "Gap"}</div>
              <div
                className={cn(
                  "mt-1 text-base font-semibold tabular-nums",
                  onTrack ? "text-success" : "text-destructive"
                )}
                data-privacy
              >
                {formatCurrency(Math.abs(toNumber(data.surplus_or_shortfall)), "INR", { compact: true })}
              </div>
              <div className="text-micro text-subdued">vs FIRE target</div>
            </InsetCard>
            <InsetCard className="p-3.5">
              <div className="text-mini text-secondary">Corpus Lasts</div>
              <div className="mt-1 text-base font-semibold tabular-nums">
                {data.years_corpus_lasts} yrs
              </div>
              <div className="text-micro text-subdued">
                ~{formatCurrency(data.monthly_expense_at_retirement, "INR", { compact: true })}/mo nominal
              </div>
            </InsetCard>
          </InsetWell>
        )}

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={chartData}
              margin={{ top: 10, right: 12, left: 4, bottom: 0 }}
              accessibilityLayer
            >
              <defs>
                <linearGradient id="retCorpusGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-divider)" vertical={false} />
              <XAxis
                dataKey="age"
                tick={{ fontSize: 11, fill: "var(--color-text-subdued)" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v) => formatCurrency(v, "INR", { compact: true })}
                tick={{ fontSize: 11, fill: "var(--color-text-subdued)" }}
                axisLine={false}
                tickLine={false}
                width={68}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--color-container)",
                  border: "1px solid var(--color-border-subdued)",
                  borderRadius: 10,
                  boxShadow: "var(--shadow-border-md)",
                  fontSize: 12,
                  color: "var(--color-text-primary)",
                }}
                formatter={(value: number, name: string) => [
                  formatCurrency(value, "INR", { compact: true }),
                  name === "corpus" ? "Projected corpus" : "FIRE target",
                ]}
                labelFormatter={(age) => `Age ${age}`}
              />
              <ReferenceLine
                x={form.retirement_age}
                stroke="var(--color-text-subdued)"
                strokeDasharray="4 4"
                label={{ value: "Retire", position: "top", fill: "var(--color-text-subdued)", fontSize: 10 }}
              />
              <Area
                type="monotone"
                dataKey="corpus"
                stroke="var(--chart-1)"
                strokeWidth={2}
                fill="url(#retCorpusGrad)"
              />
              <Area
                type="monotone"
                dataKey="target"
                stroke="var(--chart-7)"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                fill="none"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <ChartDataTable
          rows={chartData}
          columns={[
            { key: "age", label: "Age", render: (row) => row.age },
            {
              key: "corpus",
              label: "Projected corpus",
              align: "right",
              render: (row) => (
                <span data-privacy>{formatCurrency(row.corpus, "INR", { compact: true })}</span>
              ),
            },
            {
              key: "target",
              label: "FIRE target",
              align: "right",
              render: (row) => (
                <span data-privacy>{formatCurrency(row.target, "INR", { compact: true })}</span>
              ),
            },
          ]}
        />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMut.mutate();
          }}
          className="space-y-4 pt-2 border-t border-divider"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-micro uppercase tracking-[0.08em] text-subdued font-semibold">
              Assumptions
            </span>
            {dash?.net_worth !== undefined && (
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    current_corpus: Math.max(0, Math.round(toNumber(dash.net_worth))),
                  }))
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-info hover:underline"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Use current net worth
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="space-y-1">
              <Label>Current age</Label>
              <Input type="number" min={18} max={90} value={form.current_age} onChange={(e) => setNum("current_age", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Retire age</Label>
              <Input type="number" min={20} max={95} value={form.retirement_age} onChange={(e) => setNum("retirement_age", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Life expectancy</Label>
              <Input type="number" min={40} max={110} value={form.life_expectancy} onChange={(e) => setNum("life_expectancy", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Current corpus (₹)</Label>
              <Input type="number" min={0} value={form.current_corpus} onChange={(e) => setNum("current_corpus", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Monthly SIP (₹)</Label>
              <Input type="number" min={0} value={form.monthly_contribution} onChange={(e) => setNum("monthly_contribution", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Monthly expense (₹)</Label>
              <Input type="number" min={0} value={form.monthly_expense_today} onChange={(e) => setNum("monthly_expense_today", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Return (% p.a.)</Label>
              <Input type="number" step="0.5" min={0} max={40} value={form.expected_return_pct} onChange={(e) => setNum("expected_return_pct", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Inflation (% p.a.)</Label>
              <Input type="number" step="0.5" min={0} max={25} value={form.inflation_pct} onChange={(e) => setNum("inflation_pct", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>SWR (%)</Label>
              <Input type="number" step="0.25" min={1} max={15} value={form.safe_withdrawal_pct} onChange={(e) => setNum("safe_withdrawal_pct", e.target.value)} />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={saveMut.isPending}
                className="w-full px-4 py-2 rounded-lg text-xs font-medium bg-primary text-inverse hover:opacity-90 disabled:opacity-50"
              >
                {saveMut.isPending ? "Saving…" : "Recalculate"}
              </button>
            </div>
          </div>
        </form>
      </Card>
    </div>
  );
}
