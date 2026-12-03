import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, LayoutGrid, Plus, ArrowUp, ArrowDown } from "lucide-react";
import { finosApi } from "@/api/client";
import { useApp, type PeriodOption } from "@/context/AppContext";
import { SegmentedTabs } from "@/components/ds/Tabs";
import { Card } from "@/components/ds/Card";
import { InsightsFeedWidget } from "@/components/dashboard/InsightsFeedWidget";
import { NetWorthWidget } from "@/components/dashboard/NetWorthWidget";
import { BalanceSheetWidget } from "@/components/dashboard/BalanceSheetWidget";
import { MoneyFlowWidget } from "@/components/dashboard/MoneyFlowWidget";
import { OutflowsDonutWidget } from "@/components/dashboard/OutflowsDonutWidget";
import { InvestmentSummaryWidget } from "@/components/dashboard/InvestmentSummaryWidget";
import { TopMerchantsWidget } from "@/components/dashboard/TopMerchantsWidget";
import { RecentTransactionsWidget } from "@/components/dashboard/RecentTransactionsWidget";
import { formatMonthKey, shiftMonthKey } from "@/lib/format";
import { cn } from "@/lib/cn";

type WidgetId =
  | "pulse"
  | "net_worth"
  | "balance_sheet"
  | "money_flow"
  | "outflows_donut"
  | "investments"
  | "top_merchants"
  | "recent_txns";

interface WidgetConfig {
  id: WidgetId;
  label: string;
  fullWidth?: boolean;
  visible: boolean;
}

const DEFAULT_WIDGETS: WidgetConfig[] = [
  { id: "pulse", label: "Pulse & Action Items", fullWidth: true, visible: true },
  { id: "net_worth", label: "Net Worth Chart", visible: true },
  { id: "balance_sheet", label: "Balance Sheet", visible: true },
  { id: "money_flow", label: "Money Flow", visible: true },
  { id: "outflows_donut", label: "Outflows by Category", visible: true },
  { id: "investments", label: "Investments", visible: true },
  { id: "top_merchants", label: "Top Merchants", visible: true },
  { id: "recent_txns", label: "Recent Activity", fullWidth: true, visible: true },
];

export function DashboardPage() {
  const { user, period, setPeriod, selectedMonth, setSelectedMonth } = useApp();
  const [customize, setCustomize] = useState(false);

  const [widgets, setWidgets] = useState<WidgetConfig[]>(() => {
    try {
      const saved = localStorage.getItem("finsure_dashboard_widgets");
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return DEFAULT_WIDGETS;
  });

  const saveWidgets = (next: WidgetConfig[]) => {
    setWidgets(next);
    localStorage.setItem("finsure_dashboard_widgets", JSON.stringify(next));
  };

  const toggleWidget = (id: WidgetId) => {
    saveWidgets(widgets.map((w) => (w.id === id ? { ...w, visible: !w.visible } : w)));
  };

  const moveWidget = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= widgets.length) return;
    const copy = [...widgets];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    saveWidgets(copy);
  };

  const { data: summary, isLoading } = useQuery({
    queryKey: ["dashboard", "summary"],
    queryFn: finosApi.dashboardSummary,
    staleTime: 30_000,
  });

  const renderWidget = (w: WidgetConfig) => {
    if (!summary) return null;
    switch (w.id) {
      case "pulse":
        return <InsightsFeedWidget month={selectedMonth} />;
      case "net_worth":
        return <NetWorthWidget netWorth={summary.net_worth} asOf={summary.net_worth_as_of} />;
      case "balance_sheet":
        return <BalanceSheetWidget accounts={summary.accounts} />;
      case "money_flow":
        return (
          <MoneyFlowWidget
            monthlySpend={summary.monthly_spend}
            selectedMonth={selectedMonth}
          />
        );
      case "outflows_donut":
        return <OutflowsDonutWidget month={selectedMonth} />;
      case "investments":
        return <InvestmentSummaryWidget />;
      case "top_merchants":
        return <TopMerchantsWidget month={selectedMonth} />;
      case "recent_txns":
        return <RecentTransactionsWidget transactions={summary.recent_transactions} />;
    }
  };

  return (
    <div className="space-y-6 finos-page-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl lg:text-3xl font-medium tracking-tight">
            Welcome back{user?.name ? `, ${user.name.split(" ")[0]}` : ""}
          </h1>
          <p className="text-sm text-secondary mt-0.5">
            Your complete financial picture from FinOS
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setCustomize((c) => !c)}
            className={cn(
              "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors",
              customize
                ? "bg-primary text-inverse border-primary"
                : "bg-container border-border-secondary text-secondary hover:text-primary"
            )}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            {customize ? "Done" : "Customize"}
          </button>
          <Link
            to="/accounts?new=1"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-primary text-inverse hover:opacity-90 transition-opacity"
          >
            <Plus className="w-3.5 h-3.5" />
            New account
          </Link>
        </div>
      </div>

      {/* Period & Month Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <SegmentedTabs<PeriodOption>
          value={period}
          onChange={setPeriod}
          items={[
            { id: "1M", label: "1M" },
            { id: "3M", label: "3M" },
            { id: "6M", label: "6M" },
            { id: "YTD", label: "YTD" },
            { id: "1Y", label: "1Y" },
            { id: "ALL", label: "ALL" },
          ]}
        />

        <div className="inline-flex items-center gap-1 bg-container rounded-lg shadow-border-xs px-1.5 py-1 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setSelectedMonth(shiftMonthKey(selectedMonth, -1))}
            className="p-1 rounded hover:bg-surface-hover text-secondary hover:text-primary"
            title="Previous month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-medium px-2 min-w-[120px] text-center">
            {formatMonthKey(selectedMonth)}
          </span>
          <button
            type="button"
            onClick={() => setSelectedMonth(shiftMonthKey(selectedMonth, 1))}
            className="p-1 rounded hover:bg-surface-hover text-secondary hover:text-primary"
            title="Next month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Customize Panel */}
      {customize && (
        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-secondary">
              Dashboard Panels
            </span>
            <button
              type="button"
              onClick={() => saveWidgets(DEFAULT_WIDGETS)}
              className="text-xs text-secondary hover:text-primary"
            >
              Reset default
            </button>
          </div>
          <div className="finos-stagger grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {widgets.map((w, idx) => (
              <div
                key={w.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-container-inset text-xs"
              >
                <label className="flex items-center gap-2 cursor-pointer truncate">
                  <input
                    type="checkbox"
                    checked={w.visible}
                    onChange={() => toggleWidget(w.id)}
                    className="rounded border-border-primary"
                  />
                  <span className="truncate font-medium">{w.label}</span>
                </label>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => moveWidget(idx, -1)}
                    disabled={idx === 0}
                    className="p-1 rounded hover:bg-container disabled:opacity-30"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveWidget(idx, 1)}
                    disabled={idx === widgets.length - 1}
                    className="p-1 rounded hover:bg-container disabled:opacity-30"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Dashboard Stack (Sure-style spacious single-column flow) */}
      {isLoading ? (
        <div className="space-y-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-72 rounded-2xl bg-container shadow-border-xs animate-pulse finos-skeleton" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {widgets
            .filter((w) => w.visible)
            .map((w) => (
              <div key={w.id}>{renderWidget(w)}</div>
            ))}
        </div>
      )}
    </div>
  );
}
