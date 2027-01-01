import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { finosApi } from "@/api/client";
import { Card, InsetCard, InsetWell, SureWellTable } from "@/components/ds/Card";
import { ChartDataTable, type ChartTableColumn } from "@/components/charts/ChartDataTable";
import {
  chartTooltipItemStyle,
  chartTooltipLabelStyle,
  chartTooltipStyle,
} from "@/components/charts/ChartTooltip";
import { KpiDelta } from "@/components/ds/KpiDelta";
import { useApp, useMoney } from "@/context/AppContext";
import { formatMonthKey, toNumber } from "@/lib/format";
import { maskInsightCopy } from "@/lib/privacy";
import { cn } from "@/lib/cn";

interface CompareRow {
  category: string;
  current: number;
  prior: number;
  normal: number;
  deltaNormalPct: number | null;
  direction: string;
}

export function SpendingVsNormalCard({ month }: { month: string }) {
  const { privacyMode } = useApp();
  const { money, masked } = useMoney();
  const { data, isLoading } = useQuery({
    queryKey: ["reports", "spending-vs-normal", month, 3],
    queryFn: () => finosApi.spendingVsNormal(month, 3),
    staleTime: 60_000,
  });

  if (isLoading && !data) {
    return <div className="h-56 rounded-2xl bg-container-inset finos-skeleton" />;
  }
  if (!data) return null;

  const categories: CompareRow[] = data.categories.map((c) => ({
    category: c.category,
    current: toNumber(c.current),
    prior: toNumber(c.prior),
    normal: toNumber(c.normal),
    deltaNormalPct: c.delta_vs_normal_pct,
    direction: c.direction,
  }));
  const chartRows = [...categories]
    .sort((a, b) => Math.max(b.current, b.normal) - Math.max(a.current, a.normal))
    .slice(0, 6)
    .map((c) => ({ category: c.category, current: c.current, normal: c.normal }));

  const columns: ChartTableColumn<CompareRow>[] = [
    { key: "category", label: "Category", render: (r) => r.category },
    {
      key: "current",
      label: "Current",
      align: "right",
      render: (r) => <span data-privacy>{money(r.current)}</span>,
    },
    {
      key: "prior",
      label: "Prior month",
      align: "right",
      render: (r) => <span data-privacy>{money(r.prior)}</span>,
    },
    {
      key: "normal",
      label: `Normal (${data.window}m mean)`,
      align: "right",
      render: (r) => <span data-privacy>{money(r.normal)}</span>,
    },
  ];

  const insightLines = categories
    .filter((c) => c.deltaNormalPct !== null && Math.abs(c.deltaNormalPct) >= 5 && c.normal > 0)
    .sort((a, b) => Math.abs(b.deltaNormalPct ?? 0) - Math.abs(a.deltaNormalPct ?? 0))
    .slice(0, 5)
    .map((c) => {
      const dir = c.direction === "up" ? "above" : "below";
      return `${c.category} is ${Math.abs(c.deltaNormalPct ?? 0).toFixed(0)}% ${dir} its ${data.window}-month normal (${money(c.current)} vs ${money(c.normal)}).`;
    });

  return (
    <Card className="p-5 space-y-4 finos-print-block">
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div>
          <h2 className="text-sm font-medium">Spending vs normal</h2>
          <p className="text-xs text-secondary mt-0.5">
            {formatMonthKey(month)} against the mean of the prior {data.window} months
          </p>
        </div>
        <span className="text-mini text-subdued">{formatMonthKey(month)}</span>
      </div>

      <InsetWell className="grid grid-cols-3 gap-1">
        <InsetCard className="p-3">
          <div className="text-mini text-secondary">Current</div>
          <div className="mt-0.5 text-base font-semibold tabular-nums" data-privacy>
            {money(toNumber(data.current_total))}
          </div>
        </InsetCard>
        <InsetCard className="p-3">
          <div className="text-mini text-secondary">Prior month</div>
          <div className="mt-0.5 text-base font-semibold tabular-nums" data-privacy>
            {money(toNumber(data.prior_total))}
          </div>
        </InsetCard>
        <InsetCard className="p-3">
          <div className="text-mini text-secondary">Normal ({data.window}m avg)</div>
          <div className="mt-0.5 text-base font-semibold tabular-nums" data-privacy>
            {money(toNumber(data.normal_total))}
          </div>
        </InsetCard>
      </InsetWell>

      {chartRows.length > 0 ? (
        <>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartRows}
                layout="vertical"
                margin={{ top: 4, right: 12, bottom: 4, left: 8 }}
                accessibilityLayer
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-divider)" horizontal={false} />
                <XAxis type="number" hide />
                <YAxis
                  type="category"
                  dataKey="category"
                  width={84}
                  tick={{ fontSize: 11, fill: "var(--color-text-secondary)" }}
                />
                <Tooltip
                  contentStyle={chartTooltipStyle}
                  labelStyle={chartTooltipLabelStyle}
                  itemStyle={chartTooltipItemStyle}
                  formatter={(value, name) => [
                    money(Number(value)),
                    name === "current" ? "Current" : "Normal",
                  ]}
                />
                <Bar dataKey="current" name="current" fill="var(--chart-9)" radius={[0, 4, 4, 0]} />
                <Bar dataKey="normal" name="normal" fill="var(--chart-10)" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <ChartDataTable title="Spending vs normal data" rows={categories} columns={columns} />
        </>
      ) : (
        <div className="rounded-xl bg-container-inset px-3 py-6 text-center text-xs text-secondary">
          No spending recorded for {formatMonthKey(month)}.
        </div>
      )}

      {categories.length > 0 && (
        <SureWellTable
          header={
            <div className="grid grid-cols-12 items-center">
              <span className="col-span-6">Category</span>
              <span className="col-span-3 text-right">Current</span>
              <span className="col-span-3 text-right">vs normal</span>
            </div>
          }
        >
          {categories.slice(0, 10).map((c) => (
            <div key={c.category} className="grid grid-cols-12 items-center px-3.5 py-2 text-bodySm">
              <span className="col-span-6 truncate text-primary">{c.category}</span>
              <span className="col-span-3 text-right font-medium tabular-nums text-primary" data-privacy>
                {money(c.current)}
              </span>
              <span className="col-span-3 flex justify-end">
                {c.normal > 0 ? (
                  <KpiDelta current={c.current} prev={c.normal} masked={masked} />
                ) : (
                  <span className="text-micro text-subdued">new</span>
                )}
              </span>
            </div>
          ))}
        </SureWellTable>
      )}

      {insightLines.length > 0 && (
        <div>
          <div className="text-mini font-semibold uppercase tracking-[0.08em] text-subdued">
            Trend insights
          </div>
          <ul className="mt-1.5 space-y-1.5">
            {insightLines.map((line, idx) => (
              <li key={idx} className="text-xs text-secondary" data-privacy>
                {maskInsightCopy(line, privacyMode)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {data.coverage_note && (
        <p className={cn("text-micro text-subdued")}>{data.coverage_note}</p>
      )}
    </Card>
  );
}
