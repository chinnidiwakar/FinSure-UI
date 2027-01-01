import { TrendingDown, TrendingUp, Minus } from "lucide-react";
import type { SpendSummary } from "@/api/types";
import { InsetWell, InsetCard } from "@/components/ds/Card";
import { KpiDelta } from "@/components/ds/KpiDelta";
import { formatCurrency, toNumber } from "@/lib/format";
import { useMoney } from "@/context/AppContext";
import { cn } from "@/lib/cn";

export function paceEstimate(
  summary: SpendSummary,
  month: string,
  today: Date = new Date()
): number | null {
  const [y, m] = month.split("-").map(Number);
  if (today.getFullYear() !== y || today.getMonth() + 1 !== m) return null;
  if (summary.prev_daily_spend.length < 3) return null;

  const dayOfMonth = today.getDate();
  const spendSoFar = toNumber(summary.total_spend);
  const prevRemainder = summary.prev_daily_spend
    .filter((d) => new Date(`${d.day}T00:00:00`).getDate() > dayOfMonth)
    .reduce((s, d) => s + toNumber(d.total), 0);

  return spendSoFar + prevRemainder;
}

export function SpendKpis({
  summary,
  month,
  isCurrentMonth,
  reviewCount,
}: {
  summary: SpendSummary;
  month: string;
  isCurrentMonth: boolean;
  reviewCount: number;
}) {
  const spend = toNumber(summary.total_spend);
  const income = toNumber(summary.total_income);
  const net = income - spend;
  const rate = income > 0 ? Math.round((net / income) * 100) : null;
  const pace = paceEstimate(summary, month);
  const { masked } = useMoney();

  return (
    <InsetWell className="grid grid-cols-2 lg:grid-cols-4 gap-1">
      <InsetCard className="p-4">
        <div className="flex items-center justify-between">
          <span className="text-mini font-medium text-secondary">Total Spend</span>
          <TrendingDown className="w-3.5 h-3.5 text-destructive" />
        </div>
        <div className="money mt-1 text-lg leading-tight font-semibold text-destructive" data-privacy>
          {formatCurrency(spend)}
        </div>
        <div className="mt-0.5 flex items-center gap-1.5 flex-wrap">
          <KpiDelta current={spend} prev={toNumber(summary.prev_total_spend)} masked={masked} />
          {(summary.provisional_count ?? 0) > 0 && (
            <span className="text-micro text-warning">
              {summary.provisional_count} partial
            </span>
          )}
        </div>
      </InsetCard>

      <InsetCard className="p-4">
        <div className="flex items-center justify-between">
          <span className="text-mini font-medium text-secondary">Total Income</span>
          <TrendingUp className="w-3.5 h-3.5 text-success" />
        </div>
        <div className="money mt-1 text-lg leading-tight font-semibold text-success" data-privacy>
          {formatCurrency(income)}
        </div>
        <div className="mt-0.5">
          <KpiDelta
            current={income}
            prev={toNumber(summary.prev_total_income)}
            higherIsBetter
            masked={masked}
          />
        </div>
      </InsetCard>

      <InsetCard className="p-4">
        <div className="flex items-center justify-between">
          <span className="text-mini font-medium text-secondary">Net Saved</span>
          <Minus className="w-3.5 h-3.5 text-subdued" />
        </div>
        <div
          className={cn(
            "money mt-1 text-lg leading-tight font-semibold",
            net >= 0 ? "text-success" : "text-destructive"
          )}
          data-privacy
        >
          {formatCurrency(net, "INR", { showSign: net > 0 })}
        </div>
        {rate !== null ? (
          <p className="mt-0.5 text-mini text-secondary">
            {rate >= 0 ? `${rate}% savings rate` : `${Math.abs(rate)}% overspend`}
          </p>
        ) : (
          <p className="mt-0.5 text-mini text-subdued">No income recorded yet</p>
        )}
      </InsetCard>

      {!isCurrentMonth ? (
        <InsetCard className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-mini font-medium text-secondary">Final Spend</span>
            <TrendingDown className="w-3.5 h-3.5 text-subdued" />
          </div>
          <div className="money mt-1 text-lg leading-tight font-semibold" data-privacy>
            {formatCurrency(spend)}
          </div>
          <p className="mt-0.5 text-mini text-secondary">month closed</p>
        </InsetCard>
      ) : pace === null ? (
        <InsetCard className="p-4">
          <span className="text-mini font-medium text-secondary">To Review</span>
          <div
            className={cn(
              "money mt-1 text-lg leading-tight font-semibold",
              reviewCount > 0 ? "text-warning" : "text-secondary"
            )}
          >
            {reviewCount}
          </div>
          <p className="mt-0.5 text-mini text-secondary">transactions</p>
        </InsetCard>
      ) : (
        <InsetCard className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-mini font-medium text-secondary">Pace Estimate</span>
            <TrendingDown className="w-3.5 h-3.5 text-subdued" />
          </div>
          <div className="money mt-1 text-lg leading-tight font-semibold" data-privacy>
            {formatCurrency(pace)}
          </div>
          <p className="mt-0.5 text-mini text-secondary">projected month-end</p>
        </InsetCard>
      )}
    </InsetWell>
  );
}
