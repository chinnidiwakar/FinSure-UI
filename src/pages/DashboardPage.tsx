import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  LayoutGrid,
  Plus,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  GripVertical,
  RotateCcw,
} from "lucide-react";
import { finosApi } from "@/api/client";
import { useApp, type PeriodOption } from "@/context/AppContext";
import { SegmentedTabs } from "@/components/ds/Tabs";
import { Card } from "@/components/ds/Card";
import { Button } from "@/components/ds/Button";
import { Badge } from "@/components/ds/Badge";
import { EmptyState } from "@/components/ds/EmptyState";
import { PageHeader } from "@/components/ds/PageHeader";
import { MonthStepper } from "@/components/ds/MonthStepper";
import { InsightsFeedWidget } from "@/components/dashboard/InsightsFeedWidget";
import { NetWorthWidget } from "@/components/dashboard/NetWorthWidget";
import { BalanceSheetWidget } from "@/components/dashboard/BalanceSheetWidget";
import { MoneyFlowWidget } from "@/components/dashboard/MoneyFlowWidget";
import { OutflowsDonutWidget } from "@/components/dashboard/OutflowsDonutWidget";
import { InvestmentSummaryWidget } from "@/components/dashboard/InvestmentSummaryWidget";
import { TopMerchantsWidget } from "@/components/dashboard/TopMerchantsWidget";
import { RecentTransactionsWidget } from "@/components/dashboard/RecentTransactionsWidget";
import { DashboardWidgetChromeProvider } from "@/components/dashboard/DashboardWidgetContext";
import { DashboardWidgetControls } from "@/components/dashboard/DashboardWidgetControls";
import {
  ConnectionBanner,
  OnboardingChecklist,
  UpcomingBillsCard,
  DashboardKpis,
} from "@/components/dashboard/DashboardExtras";
import {
  defaultWidgets,
  loadWidgets,
  moveWidget,
  moveWidgetTo,
  saveWidgets,
  setWidgetHeight,
  setWidgetWidth,
  toggleWidgetVisibility,
  type WidgetConfig,
  type WidgetHeight,
  type WidgetWidth,
} from "@/lib/dashboardLayout";
import { useMasonryLayout } from "@/lib/useMasonry";
import { cn } from "@/lib/cn";

export function DashboardLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="rounded-2xl border border-border-subdued bg-container p-8 text-center">
      <p className="text-sm text-secondary">Dashboard data could not be loaded. Check your connection and try again.</p>
      <Button className="mt-4" onClick={onRetry} aria-label="Try again">Try again</Button>
    </div>
  );
}

export function DashboardPage() {
  const { user, period, setPeriod, selectedMonth, setSelectedMonth } = useApp();
  const [customize, setCustomize] = useState(false);
  const [widgets, setWidgets] = useState<WidgetConfig[]>(() => loadWidgets());
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const applyLayout = (updater: (items: WidgetConfig[]) => WidgetConfig[]) => {
    setWidgets((prev) => {
      const next = updater(prev);
      saveWidgets(next);
      return next;
    });
  };

  const toggleWidget = (id: WidgetConfig["id"]) => {
    applyLayout((items) => toggleWidgetVisibility(items, id));
  };

  const { data: summary, isLoading, isError, refetch } = useQuery({
    queryKey: ["dashboard", "summary"],
    queryFn: finosApi.dashboardSummary,
    staleTime: 30_000,
  });

  const visibleWidgets = useMemo(() => widgets.filter((w) => w.visible), [widgets]);
  const hiddenWidgets = useMemo(() => widgets.filter((w) => !w.visible), [widgets]);
  const itemsKey = `${summary ? "ready" : "loading"}|${visibleWidgets
    .map((w) => `${w.id}:${w.collapsed ? 1 : 0}:${w.width}:${w.height}`)
    .join("|")}`;
  const { containerRef, registerItem, isMasonry, getItemStyle } = useMasonryLayout(itemsKey);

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
      <PageHeader
        title={`Welcome back${user?.name ? `, ${user.name.split(" ")[0]}` : ""}`}
        description="Here's your money at a glance."
        actions={
          <>
            <Button
              variant={customize ? "primary" : "outline"}
              size="sm"
              onClick={() => setCustomize((c) => !c)}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              {customize ? "Done" : "Customize"}
            </Button>
            <Link
              to="/accounts?new=1"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-primary text-inverse hover:opacity-90 transition-opacity"
            >
              <Plus className="w-3.5 h-3.5" />
              New account
            </Link>
          </>
        }
      />

      {/* Connection issues banner */}
      <ConnectionBanner />

      <OnboardingChecklist
        isNewUser={!!summary && summary.accounts.length === 0 && summary.total_transactions === 0}
      />

      {summary && <DashboardKpis summary={summary} month={selectedMonth} />}

      {summary && <UpcomingBillsCard />}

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

        <MonthStepper month={selectedMonth} onChange={setSelectedMonth} />
      </div>

      {/* Customize Panel */}
      {customize && (
        <Card className="p-4 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-medium">Customize dashboard</h2>
              <p className="text-xs text-secondary mt-0.5">
                Drag a card or focus it and use the arrow keys to reorder. Use the sliders
                on each card for width/height; the eye hides a card.
              </p>
            </div>
            <button
              type="button"
              onClick={() => applyLayout(() => defaultWidgets())}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary hover:text-primary transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset default
            </button>
          </div>

          <div className="space-y-1.5">
            <p className="text-mini font-semibold uppercase tracking-[0.08em] text-secondary">
              Hidden cards
            </p>
            {hiddenWidgets.length === 0 ? (
              <p className="text-xs text-secondary">All cards are visible.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {hiddenWidgets.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => toggleWidget(w.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border-secondary bg-container px-2.5 py-1.5 text-xs font-medium text-primary hover:bg-surface-hover transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {w.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <p className="text-mini font-semibold uppercase tracking-[0.08em] text-secondary">
              Card order
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {widgets.map((w, idx) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-container-inset text-xs"
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <GripVertical className="w-3.5 h-3.5 text-subdued shrink-0" aria-hidden="true" />
                    <span className="truncate font-medium">{w.label}</span>
                    {!w.visible && <Badge variant="neutral">Hidden</Badge>}
                  </span>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      aria-label={`Move ${w.label} up`}
                      disabled={idx === 0}
                      onClick={() => applyLayout((items) => moveWidget(items, w.id, -1))}
                      className="p-1 rounded-md hover:bg-container disabled:opacity-30"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${w.label} down`}
                      disabled={idx === widgets.length - 1}
                      onClick={() => applyLayout((items) => moveWidget(items, w.id, 1))}
                      className="p-1 rounded-md hover:bg-container disabled:opacity-30"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={w.visible ? `Hide ${w.label}` : `Show ${w.label}`}
                      onClick={() => toggleWidget(w.id)}
                      className="p-1 rounded-md hover:bg-container"
                    >
                      {w.visible ? (
                        <Eye className="w-3 h-3" />
                      ) : (
                        <EyeOff className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}

      {/* Dashboard grid */}
      {isLoading ? (
        <div className="space-y-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-72 rounded-2xl bg-container shadow-border-xs finos-skeleton" />
          ))}
        </div>
      ) : isError ? (
        <DashboardLoadError onRetry={() => void refetch()} />
      ) : !summary ? null : visibleWidgets.length === 0 ? (
        <EmptyState
          icon={<LayoutGrid className="w-5 h-5" />}
          title="All dashboard cards are hidden"
          description="Restore a card from Customize or reset the default layout."
          action={
            <Button size="sm" variant="outline" onClick={() => setCustomize(true)}>
              Customize dashboard
            </Button>
          }
        />
      ) : (
        <div
          ref={containerRef}
          className={cn(
            "grid items-start",
            isMasonry
              ? "grid-cols-2 gap-x-6 [grid-auto-rows:1px]"
              : "grid-cols-1 gap-6"
          )}
          style={isMasonry ? { rowGap: 0 } : undefined}
        >
          {visibleWidgets.map((w) => (
            <div
              key={w.id}
              ref={registerItem(w.id)}
              style={getItemStyle(w.id)}
              draggable={customize}
              tabIndex={customize ? 0 : undefined}
              aria-label={
                customize
                  ? `${w.label}. Focus a card and use arrow keys to reorder.`
                  : undefined
              }
              onKeyDown={(e) => {
                if (!customize || e.target !== e.currentTarget) return;
                if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
                  e.preventDefault();
                  applyLayout((items) => moveWidget(items, w.id, -1));
                } else if (e.key === "ArrowDown" || e.key === "ArrowRight") {
                  e.preventDefault();
                  applyLayout((items) => moveWidget(items, w.id, 1));
                }
              }}
              onDragStart={(e) => {
                if (!customize) return;
                if ((e.target as HTMLElement).closest("button, a, input, select, textarea")) {
                  e.preventDefault();
                  return;
                }
                setDraggingId(w.id);
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", w.id);
              }}
              onDragOver={(e) => {
                if (!customize || !draggingId || draggingId === w.id) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                if (dragOverId !== w.id) setDragOverId(w.id);
              }}
              onDrop={(e) => {
                if (!customize) return;
                e.preventDefault();
                const source = (draggingId ?? e.dataTransfer.getData("text/plain")) as WidgetConfig["id"];
                if (source && source !== w.id) {
                  applyLayout((items) => moveWidgetTo(items, source, w.id));
                }
                setDraggingId(null);
                setDragOverId(null);
              }}
              onDragEnd={() => {
                setDraggingId(null);
                setDragOverId(null);
              }}
              className={cn(
                "min-w-0",
                isMasonry && w.width === "full" && "col-span-2",
                customize &&
                  "rounded-xl cursor-grab active:cursor-grabbing focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--color-focus-ring)]",
                draggingId === w.id && "opacity-40",
                dragOverId === w.id && draggingId !== w.id && "ring-2 ring-info/40 rounded-xl"
              )}
            >
              <DashboardWidgetChromeProvider
                value={{
                  open: !w.collapsed,
                  onOpenChange: (open) =>
                    applyLayout((items) =>
                      items.map((item) =>
                        item.id === w.id ? { ...item, collapsed: !open } : item
                      )
                    ),
                  controls: (
                    <DashboardWidgetControls
                      widget={w}
                      customize={customize}
                      onWidthChange={(width: WidgetWidth) =>
                        applyLayout((items) => setWidgetWidth(items, w.id, width))
                      }
                      onHeightChange={(height: WidgetHeight) =>
                        applyLayout((items) => setWidgetHeight(items, w.id, height))
                      }
                      onHide={() => toggleWidget(w.id)}
                    />
                  ),
                  width: w.width,
                  height: w.height,
                  customize,
                }}
              >
                {renderWidget(w)}
              </DashboardWidgetChromeProvider>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
