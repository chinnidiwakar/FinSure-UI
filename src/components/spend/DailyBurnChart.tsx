import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DailySpend } from "@/api/types";
import { ChartDataTable } from "@/components/charts/ChartDataTable";
import { ChartRangeBrush } from "@/components/charts/ChartRangeBrush";
import {
  chartTooltipItemStyle,
  chartTooltipLabelStyle,
  chartTooltipStyle,
} from "@/components/charts/ChartTooltip";
import { normalizeRange, type IndexRange } from "@/lib/chartUtils";
import { useMoney } from "@/context/AppContext";
import { toNumber } from "@/lib/format";
import { PRIVACY_MASK } from "@/lib/privacy";

export function fmtAxis(v: number) {
  if (v >= 100000) return `₹${(v / 100000).toFixed(1)}L`;
  if (v >= 1000) return `₹${(v / 1000).toFixed(0)}K`;
  return `₹${v}`;
}

function dayOfMonth(iso: string) {
  return new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).getDate();
}

function toCumulative(daily: DailySpend[]) {
  let cumulative = 0;
  return daily.map((d) => {
    cumulative += toNumber(d.total);
    return { day: dayOfMonth(d.day), amount: cumulative };
  });
}

function buildSeries(
  curr: { day: number; amount: number }[],
  prev: { day: number; amount: number }[],
  totalDays: number
) {
  const currByDay = new Map(curr.map((c) => [c.day, c.amount]));
  const prevByDay = new Map(prev.map((p) => [p.day, p.amount]));
  return Array.from({ length: totalDays }, (_, i) => {
    const day = i + 1;
    return {
      day,
      current: currByDay.get(day) ?? null,
      prev: prevByDay.get(day) ?? null,
    };
  });
}

export function DailyBurnChart({
  daily,
  prevDaily,
  month,
}: {
  daily: DailySpend[];
  prevDaily: DailySpend[];
  month: string;
}) {
  const [y, m] = month.split("-").map(Number);
  const totalDays = new Date(y, m, 0).getDate();
  const data = buildSeries(toCumulative(daily), toCumulative(prevDaily), totalDays);
  const [range, setRange] = useState<IndexRange | null>(null);
  const { masked, money } = useMoney();

  useEffect(() => {
    setRange(null);
  }, [month]);

  const normalizedRange = normalizeRange(range, data.length);

  if (daily.length === 0) return null;

  const rangeSummary = (() => {
    if (!normalizedRange) return null;
    const startPoint = data[normalizedRange.start];
    const endPoint = data[normalizedRange.end];
    if (!startPoint || !endPoint) return null;
    const before = normalizedRange.start > 0 ? data[normalizedRange.start - 1] : null;
    const currentDelta =
      endPoint.current != null ? endPoint.current - (before?.current ?? 0) : null;
    const prevDelta = endPoint.prev != null ? endPoint.prev - (before?.prev ?? 0) : null;
    return { startDay: startPoint.day, endDay: endPoint.day, currentDelta, prevDelta };
  })();

  return (
    <div className="w-full space-y-2">
      <ResponsiveContainer width="100%" height={150}>
        <AreaChart
          data={data}
          margin={{ top: 4, right: 4, left: 0, bottom: 0 }}
          accessibilityLayer
        >
          <defs>
            <linearGradient id="burnGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--color-success)" stopOpacity={0.22} />
              <stop offset="95%" stopColor="var(--color-success)" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="prevBurnGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--color-text-subdued)" stopOpacity={0.12} />
              <stop offset="95%" stopColor="var(--color-text-subdued)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="day"
            tick={{ fontSize: 12, fill: "var(--color-text-subdued)" }}
            axisLine={false}
            tickLine={false}
            interval={4}
          />
          <YAxis
            tickFormatter={(v) => (masked ? PRIVACY_MASK : fmtAxis(v))}
            tick={{ fontSize: 12, fill: "var(--color-text-subdued)" }}
            axisLine={false}
            tickLine={false}
            width={44}
          />
          <Tooltip
            formatter={(value: number, name: string) => [
              money(value),
              name === "current" ? "This month" : "Last month",
            ]}
            labelFormatter={(d) => `Day ${d}`}
            cursor={{ stroke: "var(--color-divider)", strokeWidth: 1 }}
            contentStyle={chartTooltipStyle}
            labelStyle={chartTooltipLabelStyle}
            itemStyle={chartTooltipItemStyle}
          />
          {normalizedRange && data[normalizedRange.start] && data[normalizedRange.end] && (
            <ReferenceArea
              x1={data[normalizedRange.start].day}
              x2={data[normalizedRange.end].day}
              fill="var(--color-text-primary)"
              fillOpacity={0.06}
            />
          )}
          <Area
            type="monotone"
            dataKey="prev"
            stroke="var(--color-text-subdued)"
            strokeWidth={1}
            strokeDasharray="3 3"
            fill="url(#prevBurnGrad)"
            dot={false}
            connectNulls
          />
          <Area
            type="monotone"
            dataKey="current"
            stroke="var(--color-success)"
            strokeWidth={1.5}
            fill="url(#burnGrad)"
            dot={false}
            connectNulls
          />
        </AreaChart>
      </ResponsiveContainer>

      {rangeSummary && (
        <p className="text-mini text-secondary">
          Day {rangeSummary.startDay}–{rangeSummary.endDay}: this month{" "}
          <span className="font-medium text-primary">
            {rangeSummary.currentDelta != null
              ? money(rangeSummary.currentDelta)
              : "—"}
          </span>{" "}
          · last month{" "}
          <span className="font-medium text-primary">
            {rangeSummary.prevDelta != null ? money(rangeSummary.prevDelta) : "—"}
          </span>
        </p>
      )}

      <ChartRangeBrush
        length={data.length}
        range={normalizedRange}
        onChange={setRange}
        labels={(idx) => `Day ${data[idx]?.day ?? idx + 1}`}
        ariaLabel="Select spending day range"
      />

      <ChartDataTable
        rows={data}
        columns={[
          { key: "day", label: "Day", render: (row) => `Day ${row.day}` },
          {
            key: "current",
            label: "This month",
            align: "right",
            render: (row) => (
              <span>{row.current == null ? "—" : money(row.current)}</span>
            ),
          },
          {
            key: "prev",
            label: "Last month",
            align: "right",
            render: (row) => (
              <span>{row.prev == null ? "—" : money(row.prev)}</span>
            ),
          },
        ]}
      />
    </div>
  );
}
