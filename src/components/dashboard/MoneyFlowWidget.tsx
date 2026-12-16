import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { MonthlySpendPoint } from "@/api/types";
import { normalizeMonthlySpend } from "@/api/adapters";
import { useApp, type PeriodOption } from "@/context/AppContext";
import { CollapsibleCard, SureWellTable } from "@/components/ds/Card";
import { formatCurrency, formatDate, formatMonthKey } from "@/lib/format";
import { cn } from "@/lib/cn";

const PERIOD_MONTHS: Record<PeriodOption, number> = {
  "1M": 1,
  "3M": 3,
  "6M": 6,
  YTD: new Date().getMonth() + 1,
  "1Y": 12,
  ALL: 0,
};

export function MoneyFlowWidget({
  monthlySpend,
  selectedMonth,
}: {
  monthlySpend: MonthlySpendPoint[];
  selectedMonth: string;
}) {
  const { period } = useApp();

  const chartData = useMemo(() => {
    return normalizeMonthlySpend(monthlySpend, PERIOD_MONTHS[period]).map((m) => ({
      ...m,
      label: formatDate(`${m.month}-01`, "month"),
    }));
  }, [monthlySpend, period]);

  const current =
    chartData.find((c) => c.month === selectedMonth) ?? chartData[chartData.length - 1];
  const income = current?.income ?? 0;
  const expenses = current?.expenses ?? 0;
  const net = income - expenses;

  return (
    <CollapsibleCard title="Money In / Out">
      <div className="space-y-5">
        <div className="h-44 w-full">
          {chartData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-secondary bg-container-inset rounded-xl">
              No monthly cashflow data yet
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} barGap={6}>
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "var(--color-text-subdued)" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis hide />
                <Tooltip
                  cursor={{ fill: "var(--color-surface-hover)", opacity: 0.4 }}
                  contentStyle={{
                    backgroundColor: "var(--color-container)",
                    border: "1px solid var(--color-border-secondary)",
                    borderRadius: "10px",
                    boxShadow: "var(--shadow-border-md)",
                    fontSize: "12px",
                  }}
                  formatter={(val: number, name: string) => [
                    formatCurrency(val),
                    name === "income" ? "Income" : "Expenses",
                  ]}
                />
                <Bar dataKey="income" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Bar dataKey="expenses" fill="var(--color-text-subdued)" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <div>
              <div className="text-bodySm font-medium text-primary">
                {formatMonthKey(current?.month ?? selectedMonth)}
              </div>
              <div className="text-xs text-secondary">Transaction balance</div>
            </div>
            <div
              className={cn(
                "text-sm font-medium tabular-nums",
                net >= 0 ? "text-success" : "text-destructive"
              )}
              data-privacy
            >
              {formatCurrency(net, "INR", { showSign: true })}
            </div>
          </div>

          <SureWellTable>
            <Link
              to="/transactions"
              className="flex items-center justify-between px-4 py-3 text-bodySm hover:bg-container-hover transition-colors"
            >
              <span className="flex items-center gap-2.5 font-medium text-primary">
                <span className="w-2 h-2 rounded-full bg-success" />
                Income
              </span>
              <span className="flex items-center gap-1.5 font-medium tabular-nums text-success" data-privacy>
                {formatCurrency(income, "INR", { showSign: true })}
                <ChevronRight className="w-3.5 h-3.5 text-subdued" />
              </span>
            </Link>
            <Link
              to="/transactions"
              className="flex items-center justify-between px-4 py-3 text-bodySm hover:bg-container-hover transition-colors"
            >
              <span className="flex items-center gap-2.5 font-medium text-primary">
                <span className="w-2 h-2 rounded-full bg-subdued" />
                Expenses
              </span>
              <span className="flex items-center gap-1.5 font-medium tabular-nums text-destructive" data-privacy>
                {formatCurrency(-expenses)}
                <ChevronRight className="w-3.5 h-3.5 text-subdued" />
              </span>
            </Link>
          </SureWellTable>
        </div>
      </div>
    </CollapsibleCard>
  );
}
