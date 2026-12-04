import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DailySpend } from "@/api/types";
import { toNumber } from "@/lib/format";

function fmtAxis(v: number) {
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

  if (daily.length === 0) return null;

  return (
    <div className="w-full">
      <ResponsiveContainer width="100%" height={150}>
        <AreaChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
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
            tick={{ fontSize: 10, fill: "var(--color-text-subdued)" }}
            axisLine={false}
            tickLine={false}
            interval={4}
          />
          <YAxis
            tickFormatter={fmtAxis}
            tick={{ fontSize: 10, fill: "var(--color-text-subdued)" }}
            axisLine={false}
            tickLine={false}
            width={44}
          />
          <Tooltip
            formatter={(value: number, name: string) => [
              `₹${Number(value).toLocaleString("en-IN")}`,
              name === "current" ? "This month" : "Last month",
            ]}
            labelFormatter={(d) => `Day ${d}`}
            cursor={{ stroke: "var(--color-divider)", strokeWidth: 1 }}
            contentStyle={{
              backgroundColor: "var(--color-container)",
              border: "1px solid var(--color-border-subdued)",
              borderRadius: 10,
              fontSize: 12,
              color: "var(--color-text-primary)",
            }}
          />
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
    </div>
  );
}
