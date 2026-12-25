import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { finosApi } from "@/api/client";
import { filterByPeriod, normalizeNetWorthSeries } from "@/api/adapters";
import { useApp } from "@/context/AppContext";
import { CollapsibleCard } from "@/components/ds/Card";
import { AnimatedNumber } from "@/components/ds/AnimatedNumber";
import { formatCurrency, formatDate, formatPercent, toNumber } from "@/lib/format";
import { cn } from "@/lib/cn";

export function NetWorthWidget({
  netWorth,
  asOf,
}: {
  netWorth: string | number;
  asOf: string | null;
}) {
  const { period } = useApp();

  const { data: history = [], isLoading } = useQuery({
    queryKey: ["investments", "net-worth-history"],
    queryFn: finosApi.netWorthHistory,
    staleTime: 60_000,
  });

  const series = useMemo(() => {
    const normalized = normalizeNetWorthSeries(history);
    return filterByPeriod(normalized, period);
  }, [history, period]);

  const firstVal = series[0]?.netWorth ?? toNumber(netWorth);
  const lastVal = series[series.length - 1]?.netWorth ?? toNumber(netWorth);
  const delta = lastVal - firstVal;
  const deltaPct = firstVal !== 0 ? (delta / Math.abs(firstVal)) * 100 : 0;
  const isPositive = delta >= 0;

  // Theme-aware via the chart ramp token rather than a duplicated hex pair.
  const strokeColor = "var(--chart-1)";

  return (
    <CollapsibleCard
      title="Net Worth"
      spotlight
      action={
        asOf && (
          <span className="text-xs text-subdued">As of {formatDate(asOf)}</span>
        )
      }
    >
      <div className="space-y-4">
        <div>
          <AnimatedNumber
            value={toNumber(netWorth)}
            format={(n) => formatCurrency(n)}
            className="money block text-display leading-tight font-semibold tracking-tight"
            data-privacy
          />
          {series.length > 1 && (
            <div className="mt-1 flex items-center gap-1.5 text-xs">
              <span
                className={cn(
                  "font-medium tabular-nums",
                  isPositive ? "text-success" : "text-destructive"
                )}
                data-privacy
              >
                {formatCurrency(delta, "INR", { showSign: true })} (
                {isPositive ? "▲" : "▼"}
                {formatPercent(Math.abs(deltaPct), false)})
              </span>
              <span className="text-secondary">for {period} period</span>
            </div>
          )}
        </div>

        <div className="h-56 w-full">
          {isLoading ? (
            <div className="h-full w-full rounded-xl bg-container-inset finos-skeleton" />
          ) : series.length < 2 ? (
            <div className="h-full flex items-center justify-center text-xs text-secondary bg-container-inset rounded-xl">
              Not enough historical snapshots for this period
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                <defs>
                  <linearGradient id="nwGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={strokeColor} stopOpacity={0.12} />
                    <stop offset="100%" stopColor={strokeColor} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="date"
                  tickFormatter={(v) => formatDate(v, "medium")}
                  tick={{ fontSize: 11, fill: "var(--color-text-subdued)" }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={60}
                />
                <YAxis hide domain={["auto", "auto"]} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--color-container)",
                    border: "1px solid var(--color-border-secondary)",
                    borderRadius: "10px",
                    boxShadow: "var(--shadow-border-md)",
                    fontSize: "12px",
                  }}
                  labelFormatter={(l) => formatDate(String(l))}
                  formatter={(val: number) => [formatCurrency(val), "Net Worth"]}
                />
                <Area
                  type="monotone"
                  dataKey="netWorth"
                  stroke={strokeColor}
                  strokeWidth={2}
                  fill="url(#nwGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </CollapsibleCard>
  );
}
