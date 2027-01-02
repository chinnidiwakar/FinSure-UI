import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { finosApi } from "@/api/client";
import type { PortfolioIndexPoint } from "@/api/types";
import { Card, InsetCard, InsetWell, SureWellTable } from "@/components/ds/Card";
import { Badge } from "@/components/ds/Badge";
import { Button } from "@/components/ds/Button";
import { ChartDataTable, type ChartTableColumn } from "@/components/charts/ChartDataTable";
import {
  chartTooltipItemStyle,
  chartTooltipLabelStyle,
  chartTooltipStyle,
} from "@/components/charts/ChartTooltip";
import { useToast } from "@/components/ds/Toast";
import { useMoney } from "@/context/AppContext";
import { formatDate, toNumber } from "@/lib/format";
import { cn } from "@/lib/cn";

const PERIODS = ["1M", "3M", "6M", "1Y", "3Y", "ALL"] as const;
const BUCKET_LABELS: Record<string, string> = {
  equity: "Equity",
  debt: "Debt",
  gold: "Gold",
  crypto: "Crypto",
  cash: "Cash",
  other: "Other",
};

function checkVariant(status: string): "success" | "warning" | "destructive" | "neutral" {
  if (status === "ok") return "success";
  if (status === "warn") return "warning";
  if (status === "risk") return "destructive";
  return "neutral";
}

function fmtNum(value: number | null | undefined, suffix = ""): string {
  if (value == null) return "—";
  return `${value.toFixed(2)}${suffix}`;
}

export function PortfolioAnalyticsPanel() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { money } = useMoney();
  const [period, setPeriod] = useState<string>("1Y");
  const [targets, setTargets] = useState<Record<string, string>>({});

  const { data: perf, isLoading } = useQuery({
    queryKey: ["portfolio", "analytics", "performance", period],
    queryFn: () => finosApi.portfolioAnalyticsPerformance(period),
  });
  const { data: xray } = useQuery({
    queryKey: ["portfolio", "analytics", "xray"],
    queryFn: () => finosApi.portfolioXray(),
  });
  const { data: alloc } = useQuery({
    queryKey: ["portfolio", "analytics", "allocation"],
    queryFn: () => finosApi.portfolioAllocation(),
  });

  useEffect(() => {
    if (!alloc) return;
    setTargets(
      Object.fromEntries(
        alloc.buckets.map((b) => [
          b.bucket,
          b.target_pct != null ? String(b.target_pct) : "",
        ])
      )
    );
  }, [alloc]);

  const saveMut = useMutation({
    mutationFn: () =>
      finosApi.savePortfolioTargets(
        Object.entries(targets)
          .filter(([, v]) => v.trim() !== "")
          .map(([bucket, v]) => ({ bucket, target_pct: Number(v) }))
      ),
    onSuccess: (data) => {
      qc.setQueryData(["portfolio", "analytics", "allocation"], data);
      qc.invalidateQueries({ queryKey: ["portfolio", "analytics", "allocation"] });
      toast("Allocation targets saved", "success");
    },
    onError: (err: Error) => toast(err.message || "Could not save targets", "error"),
  });

  const rows = perf?.index_series ?? [];
  const chartColumns: ChartTableColumn<PortfolioIndexPoint>[] = [
    { key: "date", label: "Date", render: (r) => formatDate(r.date, "short") },
    { key: "index", label: "Index (start=100)", align: "right", render: (r) => r.index.toFixed(1) },
    {
      key: "value",
      label: "Value",
      align: "right",
      render: (r) => <span data-privacy>{money(toNumber(r.value))}</span>,
    },
  ];
  const targetSum = Object.values(targets).reduce((sum, v) => sum + (Number(v) || 0), 0);

  return (
    <div className="space-y-4">
      <Card className="p-5 space-y-4">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div>
            <h2 className="text-sm font-medium">Performance</h2>
            <p className="text-xs text-secondary mt-0.5">
              Snapshot-based returns from valuation history — coverage and caveats below.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PERIODS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={cn(
                  "px-2.5 py-1 rounded-lg text-xs font-medium",
                  period === p
                    ? "bg-primary text-inverse"
                    : "bg-container-inset text-secondary hover:text-primary"
                )}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="h-40 rounded-xl bg-container-inset finos-skeleton" />
        ) : perf ? (
          <>
            <InsetWell className="grid grid-cols-2 lg:grid-cols-4 gap-1">
              <InsetCard className="p-4">
                <div className="text-mini text-secondary">TWR</div>
                <div className="mt-1 text-lg font-semibold tabular-nums">
                  {fmtNum(perf.twr_pct, "%")}
                </div>
              </InsetCard>
              <InsetCard className="p-4">
                <div className="text-mini text-secondary">Volatility (ann.)</div>
                <div className="mt-1 text-lg font-semibold tabular-nums">
                  {fmtNum(perf.risk.volatility_pct, "%")}
                </div>
              </InsetCard>
              <InsetCard className="p-4">
                <div className="text-mini text-secondary">Sharpe / Sortino</div>
                <div className="mt-1 text-lg font-semibold tabular-nums">
                  {fmtNum(perf.risk.sharpe)} / {fmtNum(perf.risk.sortino)}
                </div>
              </InsetCard>
              <InsetCard className="p-4">
                <div className="text-mini text-secondary">Max drawdown</div>
                <div className="mt-1 text-lg font-semibold tabular-nums">
                  {fmtNum(perf.risk.max_drawdown_pct, "%")}
                </div>
              </InsetCard>
            </InsetWell>

            {rows.length > 1 && (
              <>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={rows.map((r) => ({ date: r.date, index: r.index }))}
                      margin={{ top: 6, right: 12, bottom: 4, left: 0 }}
                      accessibilityLayer
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--color-divider)" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: "var(--color-text-subdued)" }} minTickGap={24} />
                      <YAxis tick={{ fontSize: 10, fill: "var(--color-text-subdued)" }} width={42} />
                      <Tooltip
                        contentStyle={chartTooltipStyle}
                        labelStyle={chartTooltipLabelStyle}
                        itemStyle={chartTooltipItemStyle}
                        formatter={(value) => [Number(value).toFixed(1), "Index"]}
                      />
                      <Area
                        type="monotone"
                        dataKey="index"
                        stroke="var(--chart-1)"
                        fill="var(--chart-1)"
                        fillOpacity={0.12}
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                <ChartDataTable title="Performance data" rows={rows} columns={chartColumns} />
              </>
            )}

            {perf.coverage.notes.length > 0 && (
              <ul className="space-y-1">
                {perf.coverage.notes.map((n, i) => (
                  <li key={i} className="text-micro text-subdued">
                    {n}
                  </li>
                ))}
              </ul>
            )}
            <p className="text-micro text-subdued">
              {perf.coverage.snapshot_count} snapshot date(s)
              {perf.coverage.snapshot_from ? ` · ${formatDate(perf.coverage.snapshot_from, "short")} → ${formatDate(perf.coverage.snapshot_to ?? "", "short")}` : ""}
            </p>

            {perf.xirr.length > 0 && (
              <SureWellTable
                header={
                  <div className="grid grid-cols-12 items-center gap-3">
                    <span className="col-span-5">Holding</span>
                    <span className="col-span-3 text-right">XIRR</span>
                    <span className="col-span-4">Basis</span>
                  </div>
                }
              >
                {perf.xirr.map((x) => (
                  <div key={x.holding_id} className="grid grid-cols-12 items-center gap-3 px-4 py-2 text-bodySm">
                    <span className="col-span-5 min-w-0 truncate font-medium">{x.nickname}</span>
                    <span className="col-span-3 whitespace-nowrap text-right tabular-nums">
                      {x.xirr_pct != null ? `${x.xirr_pct.toFixed(2)}%` : "—"}
                    </span>
                    <span className="col-span-4 min-w-0 truncate text-mini text-secondary">
                      {x.basis === "gold_lots"
                        ? "computed from purchase lots"
                        : x.basis === "nps_reported"
                          ? "reported by statement"
                          : x.reason || "—"}
                    </span>
                  </div>
                ))}
              </SureWellTable>
            )}
          </>
        ) : null}
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5 space-y-3">
          <div>
            <h2 className="text-sm font-medium">Allocation targets & drift</h2>
            <p className="text-xs text-secondary mt-0.5">
              Targets must add up to 100%; drift band is ±5pp.
            </p>
          </div>
          {alloc ? (
            <>
              <div className="space-y-2">
                {alloc.buckets.map((b) => (
                  <div key={b.bucket} className="grid grid-cols-12 items-center gap-2 text-xs">
                    <span className="col-span-2 font-medium">{BUCKET_LABELS[b.bucket] || b.label}</span>
                    <span className="col-span-4 tabular-nums text-right" data-privacy>
                      {money(toNumber(b.current_value))} · {b.current_pct.toFixed(1)}%
                    </span>
                    <span className="col-span-2">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.5"
                        aria-label={`${b.label} target percent`}
                        value={targets[b.bucket] ?? ""}
                        onChange={(e) =>
                          setTargets((prev) => ({ ...prev, [b.bucket]: e.target.value }))
                        }
                        placeholder="target %"
                        className="w-16 rounded-lg bg-container-inset border border-border-secondary px-2 py-1 text-mini"
                      />
                    </span>
                    <span className="col-span-4 flex justify-end">
                      {b.drift_pp != null ? (
                        <Badge variant={checkVariant(b.status === "on_track" ? "ok" : b.status === "over" ? "warn" : "risk")}>
                          {b.status.replace("_", " ")} · {b.drift_pp > 0 ? "+" : ""}{b.drift_pp.toFixed(1)}pp
                        </Badge>
                      ) : (
                        <Badge variant="neutral">no target</Badge>
                      )}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className={cn("text-mini", Math.abs(targetSum - 100) > 0.5 && targetSum > 0 ? "text-destructive" : "text-subdued")}>
                  Target sum: {targetSum.toFixed(1)}%
                </span>
                <Button size="sm" disabled={saveMut.isPending} onClick={() => saveMut.mutate()}>
                  {saveMut.isPending ? "Saving…" : "Save targets"}
                </Button>
              </div>
              {alloc.targets_set && alloc.rebalance_plan.length > 0 && (
                <div className="space-y-1">
                  <div className="text-mini font-semibold uppercase tracking-[0.08em] text-subdued">
                    Rebalance plan
                  </div>
                  {alloc.rebalance_plan.map((p) => (
                    <div key={p.bucket} className="flex items-center justify-between text-xs">
                      <span>{BUCKET_LABELS[p.bucket] || p.bucket}</span>
                      <span className="tabular-nums">
                        {p.action === "hold" ? (
                          <span className="text-subdued">hold</span>
                        ) : (
                          <span className={p.action === "buy" ? "text-success" : "text-destructive"}>
                            {p.action} <span data-privacy>{money(toNumber(p.amount_inr))}</span>
                          </span>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="h-32 rounded-xl bg-container-inset finos-skeleton" />
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <div>
            <h2 className="text-sm font-medium">X-Ray</h2>
            <p className="text-xs text-secondary mt-0.5">
              Concentration, currency, asset class, liquidity and emergency-fund checks.
            </p>
          </div>
          {xray ? (
            <div className="space-y-2.5">
              {xray.checks.map((c) => (
                <div key={c.id} className="rounded-xl bg-container-inset p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">{c.title}</span>
                    <Badge variant={checkVariant(c.status)}>{c.status}</Badge>
                  </div>
                  <div className="text-sm tabular-nums">{c.value}</div>
                  <p className="text-mini text-secondary">{c.detail}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="h-32 rounded-xl bg-container-inset finos-skeleton" />
          )}
        </Card>
      </div>
    </div>
  );
}
