import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { finosApi } from "@/api/client";
import { CollapsibleCard, SureWellTable } from "@/components/ds/Card";
import { CategoryIcon } from "@/components/ds/CategoryIcon";
import { ChartDataTable } from "@/components/charts/ChartDataTable";
import { useDashboardWidgetChrome } from "@/components/dashboard/DashboardWidgetContext";
import { formatCurrency, formatMonthKey, toNumber } from "@/lib/format";
import { categoryColor } from "@/lib/categories";
import { cn } from "@/lib/cn";

export function OutflowsDonutWidget({ month }: { month: string }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const navigate = useNavigate();
  const chrome = useDashboardWidgetChrome();

  const { data: summary, isLoading } = useQuery({
    queryKey: ["spend", "summary", month],
    queryFn: () => finosApi.spendSummary(month),
    staleTime: 30_000,
  });

  const items = (summary?.categories ?? []).map((c) => ({
    name: c.category || "Uncategorized",
    amount: Math.abs(toNumber(c.total)),
    pct: c.pct,
    color: categoryColor(c.category),
  }));

  const total = items.reduce((s, it) => s + it.amount, 0);
  const activeItem = hoveredIdx !== null ? items[hoveredIdx] : null;
  const stacked = chrome.width === "half";

  const openCategory = (category: string) => {
    navigate(`/transactions?category=${encodeURIComponent(category)}`);
  };

  return (
    <CollapsibleCard
      title="Outflows"
      open={chrome.open}
      onOpenChange={chrome.onOpenChange}
      controls={chrome.controls}
      action={
        <Link
          to="/transactions"
          className="text-xs font-medium text-secondary hover:text-primary transition-colors"
        >
          {formatMonthKey(month)}
        </Link>
      }
    >
      {isLoading ? (
        <div className="h-64 rounded-xl bg-container-inset finos-skeleton" />
      ) : items.length === 0 ? (
        <div className="h-56 rounded-xl bg-container-inset flex items-center justify-center text-xs text-secondary">
          No category spending recorded for {formatMonthKey(month)}
        </div>
      ) : (
        <div className="space-y-4">
          <div
            className={cn(
              "grid gap-6 items-center",
              stacked ? "grid-cols-1" : "grid-cols-1 lg:grid-cols-12"
            )}
          >
            <div
              className={cn(
                "relative flex items-center justify-center",
                stacked ? "h-56" : "lg:col-span-5 h-64"
              )}
            >
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={items}
                    dataKey="amount"
                    nameKey="name"
                    innerRadius={stacked ? 76 : 88}
                    outerRadius={stacked ? 86 : 98}
                    paddingAngle={2}
                    cornerRadius={4}
                    stroke="none"
                    onMouseEnter={(_, idx) => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onClick={(_, idx) => {
                      const entry = items[idx];
                      if (entry) openCategory(entry.name);
                    }}
                  >
                    {items.map((entry, idx) => (
                      <Cell
                        key={entry.name}
                        fill={entry.color}
                        opacity={hoveredIdx === null || hoveredIdx === idx ? 1 : 0.3}
                        className="cursor-pointer transition-opacity"
                      />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>

              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-8">
                <span className="text-xs text-secondary truncate max-w-[140px]">
                  {activeItem ? activeItem.name : "Total Outflows"}
                </span>
                <span
                  className="text-2xl font-semibold tracking-tight tabular-nums mt-0.5"
                  data-privacy
                >
                  {formatCurrency(activeItem ? activeItem.amount : total)}
                </span>
              </div>
            </div>

            <div className={stacked ? "" : "lg:col-span-7"}>
              <SureWellTable
                header={
                  <div className="grid grid-cols-12 items-center">
                    <span className="col-span-7">Categories · {items.length}</span>
                    <span className="col-span-3 text-right">Value</span>
                    <span className="col-span-2 text-right">Weight</span>
                  </div>
                }
              >
                {items.map((item, idx) => {
                  const pct = item.pct ?? (total > 0 ? (item.amount / total) * 100 : 0);
                  return (
                    <Link
                      key={item.name}
                      to={`/transactions?category=${encodeURIComponent(item.name)}`}
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      className={cn(
                        "grid grid-cols-12 items-center px-3.5 py-2.5 text-bodySm transition-colors",
                        hoveredIdx === idx ? "bg-container-hover" : "hover:bg-container-hover"
                      )}
                    >
                      <div className="col-span-7 flex items-center gap-2.5 min-w-0">
                        <CategoryIcon category={item.name} size="md" />
                        <span className="truncate font-medium text-primary">{item.name}</span>
                      </div>
                      <span className="col-span-3 text-right font-medium tabular-nums" data-privacy>
                        {formatCurrency(item.amount)}
                      </span>
                      <span className="col-span-2 text-right text-secondary tabular-nums text-xs">
                        {pct.toFixed(1)}%
                      </span>
                    </Link>
                  );
                })}
              </SureWellTable>
            </div>
          </div>

          <ChartDataTable
            rows={items}
            columns={[
              { key: "category", label: "Category", render: (row) => row.name },
              {
                key: "amount",
                label: "Amount",
                align: "right",
                render: (row) => <span data-privacy>{formatCurrency(row.amount)}</span>,
              },
              {
                key: "weight",
                label: "Weight",
                align: "right",
                render: (row) => `${(row.pct ?? (total > 0 ? (row.amount / total) * 100 : 0)).toFixed(1)}%`,
              },
            ]}
          />
        </div>
      )}
    </CollapsibleCard>
  );
}
