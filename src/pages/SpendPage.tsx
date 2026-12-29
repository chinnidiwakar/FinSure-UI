import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { finosApi } from "@/api/client";
import { useApp, useMoney } from "@/context/AppContext";
import { Card } from "@/components/ds/Card";
import { SegmentedTabs } from "@/components/ds/Tabs";
import { PageHeader } from "@/components/ds/PageHeader";
import { MonthStepper } from "@/components/ds/MonthStepper";
import { SpendKpis } from "@/components/spend/SpendKpis";
import { DailyBurnChart } from "@/components/spend/DailyBurnChart";
import { CashflowCard } from "@/components/spend/CashflowCard";
import { CategoryBarList, ReviewChip } from "@/components/spend/CategoryBarList";
import { SpendDrilldown, REVIEW_KEY } from "@/components/spend/SpendDrilldown";
import { SankeyCashflow } from "@/components/charts/SankeyCashflow";
import { BudgetsCard, GoalsCard } from "@/components/PlanningCards";
import { formatCurrency, currentMonthKey, toNumber } from "@/lib/format";

export function SpendPage() {
  const { selectedMonth, setSelectedMonth } = useApp();
  const { money } = useMoney();
  const [tab, setTab] = useState<"expenses" | "income">("expenses");
  const [selected, setSelected] = useState<string | null>(null);

  const isCurrentMonth = selectedMonth === currentMonthKey();

  const {
    data: summary,
    isLoading,
    isError: summaryError,
    refetch: refetchSummary,
  } = useQuery({
    queryKey: ["spend", "summary", selectedMonth],
    queryFn: () => finosApi.spendSummary(selectedMonth),
  });

  const { data: cashflow } = useQuery({
    queryKey: ["spend", "cashflow", selectedMonth],
    queryFn: () => finosApi.spendCashflow(selectedMonth),
  });

  const { data: topMerchants = [] } = useQuery({
    queryKey: ["spend", "merchants", selectedMonth],
    queryFn: () =>
      finosApi.spendBreakdown({
        month: selectedMonth,
        group_by: "merchant",
        limit: 8,
      }),
  });

  const reviewCount = summary?.review_count ?? 0;
  const activeCategories = useMemo(() => {
    if (!summary) return [];
    return tab === "expenses" ? summary.categories : summary.income_categories;
  }, [summary, tab]);

  return (
    <div className="space-y-6 finos-page-enter">
      <PageHeader
        title="Spend Analysis"
        description="Review your spending and verify categorization accuracy."
        actions={
          <MonthStepper
            month={selectedMonth}
            onChange={(next) => {
              setSelectedMonth(next);
              setSelected(null);
            }}
          />
        }
      />

      {summaryError ? (
        <Card className="p-6 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium">Couldn&apos;t load spend analysis</p>
            <p className="text-xs text-secondary mt-0.5">
              Check your connection or server, then try again.
            </p>
          </div>
          <button
            type="button"
            onClick={() => refetchSummary()}
            className="shrink-0 rounded-lg bg-container border border-border-secondary px-3 py-1.5 text-xs font-medium text-primary hover:bg-container-hover"
          >
            Try again
          </button>
        </Card>
      ) : isLoading || !summary ? (
        <div className="space-y-4">
          <div className="h-24 rounded-2xl bg-container shadow-border-xs finos-skeleton" />
          <div className="h-48 rounded-2xl bg-container shadow-border-xs finos-skeleton" />
        </div>
      ) : (
        <>
          <SpendKpis
            summary={summary}
            month={selectedMonth}
            isCurrentMonth={isCurrentMonth}
            reviewCount={reviewCount}
          />

          {reviewCount > 0 && (() => {
            const uncertain = reviewCount - summary.uncategorized_count;
            const parts = [
              summary.uncategorized_count > 0 && `${summary.uncategorized_count} uncategorized`,
              uncertain > 0 && `${uncertain} uncertain`,
            ].filter(Boolean);
            return (
              <p className="text-xs text-warning -mt-2">
                ⚠ {parts.join(" · ")} — open the Review tab to fix.
              </p>
            );
          })()}

          {/* Cumulative daily burn */}
          {(summary.daily_spend?.length ?? 0) > 0 && (
            <Card className="p-5 sm:p-6">
              <div className="flex items-baseline justify-between gap-2 mb-1">
                <h2 className="text-sm font-medium">Cumulative Spend</h2>
                {(summary.prev_daily_spend?.length ?? 0) > 0 && (
                  <span className="text-mini text-secondary">dashed = last month</span>
                )}
              </div>
              <DailyBurnChart
                daily={summary.daily_spend}
                prevDaily={summary.prev_daily_spend ?? []}
                month={selectedMonth}
              />
            </Card>
          )}

          {/* Where the money went */}
          {cashflow && <CashflowCard key={`cf-${selectedMonth}`} cashflow={cashflow} month={selectedMonth} />}

          {/* Category drill-down */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.35fr]">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <SegmentedTabs
                  value={tab}
                  onChange={(v) => {
                    setTab(v);
                    setSelected(null);
                  }}
                  fullWidth
                  items={[
                    {
                      id: "expenses",
                      label: `Expenses (${money(toNumber(summary.total_spend), "INR", { compact: true })})`,
                    },
                    {
                      id: "income",
                      label: `Income (${money(toNumber(summary.total_income), "INR", { compact: true })})`,
                    },
                  ]}
                />
                <ReviewChip
                  count={reviewCount}
                  active={selected === REVIEW_KEY}
                  onClick={() =>
                    setSelected((s) => (s === REVIEW_KEY ? null : REVIEW_KEY))
                  }
                />
              </div>
              <Card className="p-2">
                <CategoryBarList
                  categories={activeCategories}
                  selected={selected}
                  onSelect={(cat) => setSelected((s) => (s === cat ? null : cat))}
                  emptyLabel={`No ${tab} data for this month.`}
                />
              </Card>
            </div>

            <SpendDrilldown
              key={`${selectedMonth}-${selected ?? "none"}`}
              month={selectedMonth}
              selected={selected}
              reviewCount={reviewCount}
              onClose={() => setSelected(null)}
            />
          </div>

          {/* Top merchants */}
          {topMerchants.length > 0 && (
            <Card className="p-5 sm:p-6 space-y-3">
              <h2 className="text-sm font-medium">Top Merchants</h2>
              <p className="text-xs text-secondary -mt-2">
                Highest-spend merchants this month
              </p>
              <div className="divide-y divide-divider">
                {topMerchants.map((m) => (
                  <div
                    key={m.label}
                    className="flex items-center justify-between gap-3 py-2 text-sm"
                  >
                    <span className="font-medium truncate">{m.label}</span>
                    <span className="text-xs text-secondary shrink-0">
                      {m.txn_count} txn{m.txn_count !== 1 ? "s" : ""}
                    </span>
                    <span
                      className="font-semibold tabular-nums text-destructive shrink-0"
                      data-privacy
                    >
                      {formatCurrency(m.total)}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          <SankeyCashflow
            incomeCategories={summary.income_categories}
            expenseCategories={summary.categories}
            totalIncome={toNumber(summary.total_income)}
            totalSpend={toNumber(summary.total_spend)}
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <BudgetsCard month={selectedMonth} />
            <GoalsCard />
          </div>
        </>
      )}
    </div>
  );
}
