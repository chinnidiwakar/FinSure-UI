import { useEffect, useMemo, useState } from "react";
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
import { useApp, useMoney, type PeriodOption } from "@/context/AppContext";
import { CollapsibleCard } from "@/components/ds/Card";
import { AnimatedNumber } from "@/components/ds/AnimatedNumber";
import { ChartDataTable } from "@/components/charts/ChartDataTable";
import { ChartRangeBrush } from "@/components/charts/ChartRangeBrush";
import {
  chartTooltipItemStyle,
  chartTooltipLabelStyle,
  chartTooltipStyle,
} from "@/components/charts/ChartTooltip";
import { useDashboardWidgetChrome } from "@/components/dashboard/DashboardWidgetContext";
import { chartHeightClass } from "@/lib/dashboardLayout";
import { normalizeRange, sliceByRange, type IndexRange } from "@/lib/chartUtils";
import { formatDate, toNumber } from "@/lib/format";
import { cn } from "@/lib/cn";

export function NetWorthWidget({
  netWorth,
  asOf,
  period: periodProp,
}: {
  netWorth: string | number;
  asOf: string | null;
  period?: PeriodOption;
}) {
  const { period: appPeriod } = useApp();
  const period = periodProp ?? appPeriod;
  const { money, percent } = useMoney();
  const chrome = useDashboardWidgetChrome();
  const [range, setRange] = useState<IndexRange | null>(null);

  const { data: history = [], isLoading } = useQuery({
    queryKey: ["investments", "net-worth-history"],
    queryFn: finosApi.netWorthHistory,
    staleTime: 60_000,
  });

  const series = useMemo(() => {
    const normalized = normalizeNetWorthSeries(history);
    return filterByPeriod(normalized, period);
  }, [history, period]);

  useEffect(() => {
    setRange(null);
  }, [period, series.length]);

  const normalizedRange = normalizeRange(range, series.length);
  const visibleSeries = useMemo(() => sliceByRange(series, normalizedRange), [series, normalizedRange]);

  const firstVal = visibleSeries[0]?.netWorth ?? toNumber(netWorth);
  const lastVal = visibleSeries[visibleSeries.length - 1]?.netWorth ?? toNumber(netWorth);
  const headlineValue = normalizedRange ? lastVal : toNumber(netWorth);
  const delta = lastVal - firstVal;
  const deltaPct = firstVal !== 0 ? (delta / Math.abs(firstVal)) * 100 : 0;
  const isPositive = delta >= 0;

  // Theme-aware via the chart ramp token rather than a duplicated hex pair.
  const strokeColor = "var(--chart-1)";

  const tableRows = visibleSeries.map((point) => ({
    date: point.date,
    netWorth: point.netWorth,
  }));

  return (
    <CollapsibleCard
      title="Net Worth"
      spotlight
      open={chrome.open}
      onOpenChange={chrome.onOpenChange}
      controls={chrome.controls}
      action={
        asOf && (
          <span className="text-xs text-subdued">As of {formatDate(asOf)}</span>
        )
      }
    >
      <div className="space-y-4">
        <div>
          <AnimatedNumber
            value={headlineValue}
            format={(n) => money(n)}
            className="money block text-display leading-tight font-semibold tracking-tight"
          />
          {visibleSeries.length > 1 && (
            <div className="mt-1 flex items-center gap-1.5 text-xs">
              <span
                className={cn(
                  "font-medium tabular-nums",
                  isPositive ? "text-success" : "text-destructive"
                )}
              >
                {money(delta, "INR", { showSign: true })} (
                {isPositive ? "▲" : "▼"}
                {percent(Math.abs(deltaPct), false)})
              </span>
              <span className="text-secondary">
                for {normalizedRange ? "selected range" : `${period} period`}
              </span>
            </div>
          )}
        </div>

        <div className={cn("w-full", chartHeightClass("net_worth", chrome.height))}>
          {isLoading ? (
            <div className="h-full w-full rounded-xl bg-container-inset finos-skeleton" />
          ) : visibleSeries.length < 2 ? (
            <div className="h-full flex items-center justify-center text-xs text-secondary bg-container-inset rounded-xl">
              Not enough historical snapshots for this period
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={visibleSeries}
                margin={{ top: 8, right: 8, left: 8, bottom: 0 }}
                accessibilityLayer
              >
                <defs>
                  <linearGradient id="nwGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={strokeColor} stopOpacity={0.12} />
                    <stop offset="100%" stopColor={strokeColor} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="date"
                  tickFormatter={(v) => formatDate(v, "medium")}
                  tick={{ fontSize: 12, fill: "var(--color-text-subdued)" }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={60}
                />
                <YAxis hide domain={["auto", "auto"]} />
                <Tooltip
                  contentStyle={chartTooltipStyle}
                  labelStyle={chartTooltipLabelStyle}
                  itemStyle={chartTooltipItemStyle}
                  labelFormatter={(l) => formatDate(String(l))}
                  formatter={(val: number) => [money(val), "Net Worth"]}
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

        {series.length > 1 && (
          <ChartRangeBrush
            length={series.length}
            range={normalizedRange}
            onChange={setRange}
            labels={(idx) => formatDate(series[idx]?.date, "medium")}
            ariaLabel="Select net worth date range"
          />
        )}

        <ChartDataTable
          title={normalizedRange ? "Data table · selected range" : "Data table"}
          rows={tableRows}
          columns={[
            { key: "date", label: "Date", render: (row) => formatDate(row.date) },
            {
              key: "netWorth",
              label: "Net worth",
              align: "right",
              render: (row) => <span>{money(row.netWorth)}</span>,
            },
          ]}
        />
      </div>
    </CollapsibleCard>
  );
}
