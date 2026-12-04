import { ArrowUpRight, ArrowDownRight, TrendingDown, TrendingUp, Minus } from "lucide-react";
import type { SpendSummary } from "@/api/types";
import { InsetWell, InsetCard } from "@/components/ds/Card";
import { formatCurrency, toNumber } from "@/lib/format";
import { cn } from "@/lib/cn";

function DeltaBadge({
  current,
  prev,
  higherIsBetter = false,
}: {
  current: number;
  prev: number;
  higherIsBetter?: boolean;
}) {
  if (!prev) return null;
  const pct = ((current - prev) / prev) * 100;
  if (Math.abs(pct) < 0.5) return null;
  const up = pct > 0;
  const good = higherIsBetter ? up : !up;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 text-[11px] font-medium",
        good ? "text-success" : "text-destructive"
      )}
    >
      <Icon className="w-3 h-3" />
      {Math.abs(pct).toFixed(0)}%
    </span>
  );
}

export function paceEstimate(summary: SpendSummary, month: string): number | null {
  const today = new Date();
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

  return (
    <InsetWell className="grid grid-cols-2 lg:grid-cols-4 gap-1">
      <InsetCard className="p-4">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-secondary">Total Spend</span>
          <TrendingDown className="w-3.5 h-3.5 text-destructive" />
        </div>
        <div className="mt-1 text-lg leading-tight font-semibold tabular-nums text-destructive" data-privacy>
          {formatCurrency(spend)}
        </div>
        <div className="mt-0.5 flex items-center gap-1.5 flex-wrap">
          <DeltaBadge current={spend} prev={toNumber(summary.prev_total_spend)} />
          {(summary.provisional_count ?? 0) > 0 && (
            <span className="text-[10px] text-warning">
              {summary.provisional_count} provisional
            </span>
          )}
        </div>
      </InsetCard>

      <InsetCard className="p-4">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-secondary">Total Income</span>
          <TrendingUp className="w-3.5 h-3.5 text-success" />
        </div>
        <div className="mt-1 text-lg leading-tight font-semibold tabular-nums text-success" data-privacy>
          {formatCurrency(income)}
        </div>
        <div className="mt-0.5">
          <DeltaBadge
            current={income}
            prev={toNumber(summary.prev_total_income)}
            higherIsBetter
          />
        </div>
      </InsetCard>

      <InsetCard className="p-4">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-secondary">Net Saved</span>
          <Minus className="w-3.5 h-3.5 text-subdued" />
        </div>
        <div
          className={cn(
            "mt-1 text-lg leading-tight font-semibold tabular-nums",
            net >= 0 ? "text-success" : "text-destructive"
          )}
          data-privacy
        >
          {formatCurrency(net, "INR", { showSign: net > 0 })}
        </div>
        {rate !== null ? (
          <p className="mt-0.5 text-[11px] text-secondary">
            {rate >= 0 ? `${rate}% savings rate` : `${Math.abs(rate)}% overspend`}
          </p>
        ) : (
          <p className="mt-0.5 text-[11px] text-subdued">No income recorded yet</p>
        )}
      </InsetCard>

      {!isCurrentMonth ? (
        <InsetCard className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-secondary">Final Spend</span>
            <TrendingDown className="w-3.5 h-3.5 text-subdued" />
          </div>
          <div className="mt-1 text-lg leading-tight font-semibold tabular-nums" data-privacy>
            {formatCurrency(spend)}
          </div>
          <p className="mt-0.5 text-[11px] text-secondary">month closed</p>
        </InsetCard>
      ) : pace === null ? (
        <InsetCard className="p-4">
          <span className="text-[11px] font-medium text-secondary">To Review</span>
          <div
            className={cn(
              "mt-1 text-lg leading-tight font-semibold tabular-nums",
              reviewCount > 0 ? "text-warning" : "text-secondary"
            )}
          >
            {reviewCount}
          </div>
          <p className="mt-0.5 text-[11px] text-secondary">transactions</p>
        </InsetCard>
      ) : (
        <InsetCard className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-secondary">Pace Estimate</span>
            <TrendingDown className="w-3.5 h-3.5 text-subdued" />
          </div>
          <div className="mt-1 text-lg leading-tight font-semibold tabular-nums" data-privacy>
            {formatCurrency(pace)}
          </div>
          <p className="mt-0.5 text-[11px] text-secondary">projected month-end</p>
        </InsetCard>
      )}
    </InsetWell>
  );
}
