import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { Tag } from "lucide-react";
import { finosApi } from "@/api/client";
import { CollapsibleCard, SureWellTable } from "@/components/ds/Card";
import { formatCurrency, formatMonthKey, toNumber } from "@/lib/format";
import { cn } from "@/lib/cn";

const DONUT_COLORS = [
  "#EF4444",
  "#0EA5E9",
  "#10B981",
  "#F59E0B",
  "#3B82F6",
  "#8B5CF6",
  "#EC4899",
  "#6B7280",
];

export function OutflowsDonutWidget({ month }: { month: string }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const { data: summary, isLoading } = useQuery({
    queryKey: ["spend", "summary", month],
    queryFn: () => finosApi.spendSummary(month),
    staleTime: 30_000,
  });

  const items = (summary?.categories ?? []).map((c, i) => ({
    name: c.category || "Uncategorized",
    amount: Math.abs(toNumber(c.total)),
    pct: c.pct,
    color: DONUT_COLORS[i % DONUT_COLORS.length],
  }));

  const total = items.reduce((s, it) => s + it.amount, 0);
  const activeItem = hoveredIdx !== null ? items[hoveredIdx] : null;

  return (
    <CollapsibleCard
      title="Outflows"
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
        <div className="h-64 rounded-xl bg-container-inset animate-pulse" />
      ) : items.length === 0 ? (
        <div className="h-56 rounded-xl bg-container-inset flex items-center justify-center text-xs text-secondary">
          No category spending recorded for {formatMonthKey(month)}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5 relative h-64 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={items}
                  dataKey="amount"
                  nameKey="name"
                  innerRadius={88}
                  outerRadius={98}
                  paddingAngle={2}
                  cornerRadius={4}
                  stroke="none"
                  onMouseEnter={(_, idx) => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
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

          <div className="lg:col-span-7">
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
                      "grid grid-cols-12 items-center px-3.5 py-2.5 text-[13px] transition-colors",
                      hoveredIdx === idx ? "bg-container-hover" : "hover:bg-container-hover"
                    )}
                  >
                    <div className="col-span-7 flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: `${item.color}18`,
                          color: item.color,
                        }}
                      >
                        <Tag className="w-3 h-3" />
                      </span>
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
      )}
    </CollapsibleCard>
  );
}
