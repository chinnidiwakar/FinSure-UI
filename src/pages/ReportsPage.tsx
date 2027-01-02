import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertTriangle, CheckCircle2, Clock, HelpCircle, Pencil, Printer, Trash2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { finosApi } from "@/api/client";
import type { DataQuality } from "@/api/types";
import { useApp, useMoney, type PeriodOption } from "@/context/AppContext";
import { OutflowsDonutWidget } from "@/components/dashboard/OutflowsDonutWidget";
import { TopMerchantsWidget } from "@/components/dashboard/TopMerchantsWidget";
import { MoneyFlowWidget } from "@/components/dashboard/MoneyFlowWidget";
import { SankeyCashflow } from "@/components/charts/SankeyCashflow";
import { ReportWidgetHost } from "@/components/reports/ReportWidgetHost";
import { ReportPeriodPicker } from "@/components/reports/ReportPeriodPicker";
import { Card, InsetWell, InsetCard, SureWellTable } from "@/components/ds/Card";
import { SegmentedTabs } from "@/components/ds/Tabs";
import { Badge } from "@/components/ds/Badge";
import { PageHeader } from "@/components/ds/PageHeader";
import { Button } from "@/components/ds/Button";
import { MonthStepper } from "@/components/ds/MonthStepper";
import { KpiDelta } from "@/components/ds/KpiDelta";
import { SpendingVsNormalCard } from "@/components/reports/SpendingVsNormalCard";
import { useToast } from "@/components/ds/Toast";
import { BiggestExpensesCard } from "@/components/reports/BiggestExpensesCard";
import { ReportPrintHeader } from "@/components/reports/ReportPrintHeader";
import { NetWorthPanel } from "./reports/NetWorthPanel";
import { MonteCarloPanel } from "./reports/MonteCarloPanel";
import { RetirementCard } from "@/components/planning/RetirementCard";
import { currentMonthKey, formatCurrency, formatDate, shiftMonthKey, toNumber } from "@/lib/format";
import { usePeriodHotkeys } from "@/lib/usePeriodHotkeys";
import { resolveReportTab, type ReportTab } from "@/lib/urlTabs";
import { cn } from "@/lib/cn";

function fmtLocalDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function defaultRange(): { from: string; to: string } {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const last = new Date(now.getFullYear(), now.getMonth(), 0);
  return { from: fmtLocalDate(first), to: fmtLocalDate(last) };
}

function presetRanges() {
  const now = new Date();
  const today = fmtLocalDate(now);
  const lastMonthFirst = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonthLast = new Date(now.getFullYear(), now.getMonth(), 0);
  const thisMonthFirst = new Date(now.getFullYear(), now.getMonth(), 1);
  const fyStartYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return [
    { label: "Last month", from: fmtLocalDate(lastMonthFirst), to: fmtLocalDate(lastMonthLast) },
    { label: "This month", from: fmtLocalDate(thisMonthFirst), to: today },
    {
      label: `FY ${fyStartYear}–${String(fyStartYear + 1).slice(2)}`,
      from: `${fyStartYear}-04-01`,
      to: today,
    },
    {
      label: `FY ${fyStartYear - 1}–${String(fyStartYear).slice(2)}`,
      from: `${fyStartYear - 1}-04-01`,
      to: `${fyStartYear}-03-31`,
    },
  ];
}

function QualityBadge({ quality }: { quality: DataQuality }) {
  if (quality === "verified") {
    return (
      <Badge variant="success" className="text-micro">
        <CheckCircle2 className="w-2.5 h-2.5" /> verified
      </Badge>
    );
  }
  if (quality === "stale") {
    return (
      <Badge variant="warning" className="text-micro">
        <Clock className="w-2.5 h-2.5" /> stale
      </Badge>
    );
  }
  return (
    <Badge variant="neutral" className="text-micro">
      <HelpCircle className="w-2.5 h-2.5" /> missing
    </Badge>
  );
}

function ReportToolsCard({
  month,
  setMonth,
  range,
  setRange,
  tab,
  changeTab,
}: {
  month: string;
  setMonth: (month: string) => void;
  range: { from: string; to: string };
  setRange: (range: { from: string; to: string }) => void;
  tab: ReportTab;
  changeTab: (tab: ReportTab) => void;
}) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: cmp } = useQuery({
    queryKey: ["reports", "comparison", month],
    queryFn: () => finosApi.monthlyComparison(month),
    staleTime: 30_000,
  });
  const { data: presets = [] } = useQuery({
    queryKey: ["reports", "presets"],
    queryFn: finosApi.reportPresets,
  });
  const saveMut = useMutation({
    mutationFn: (name: string) =>
      finosApi.saveReportPreset({
        name,
        report_type: tab,
        params: { month, from: range.from, to: range.to },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["reports", "presets"] });
      toast("View saved", "success");
    },
    onError: (err: Error) => toast(err.message || "Could not save view", "error"),
  });
  const delMut = useMutation({
    mutationFn: (id: string) => finosApi.deleteReportPreset(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["reports", "presets"] }),
    onError: (err: Error) => toast(err.message || "Could not delete view", "error"),
  });

  const applyPreset = (preset: (typeof presets)[number]) => {
    const params = preset.params as { month?: string; from?: string; to?: string };
    if (params.month) setMonth(params.month);
    if (params.from && params.to) setRange({ from: params.from, to: params.to });
    changeTab(resolveReportTab(preset.report_type));
  };

  return (
    <div className="space-y-4 no-print">
      <Card className="p-3 flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-secondary">Saved views</span>
        {presets.length === 0 && (
          <span className="text-mini text-subdued">Save any month, range and tab as a view.</span>
        )}
        {presets.map((preset) => (
          <span
            key={preset.id}
            className="inline-flex items-center gap-1 rounded-full border border-divider bg-container-inset pl-2.5 pr-1 py-0.5"
          >
            <button
              type="button"
              onClick={() => applyPreset(preset)}
              className="text-mini font-medium text-primary hover:underline"
            >
              {preset.name}
            </button>
            <button
              type="button"
              aria-label={`Delete saved view ${preset.name}`}
              onClick={() => delMut.mutate(preset.id)}
              className="p-0.5 rounded-full text-secondary hover:text-destructive"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </span>
        ))}
        <button
          type="button"
          disabled={saveMut.isPending}
          onClick={() => {
            const name = window.prompt("Name this saved view")?.trim();
            if (name) saveMut.mutate(name);
          }}
          className="ml-auto text-mini font-medium text-secondary hover:text-primary disabled:opacity-50"
        >
          + Save current view
        </button>
      </Card>

      {cmp && (
        <Card className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-medium">
              Monthly comparison · {cmp.month} vs {cmp.previous_month}
            </h2>
            {cmp.savings_rate !== null && (
              <Badge variant="neutral">Savings rate {cmp.savings_rate}%</Badge>
            )}
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "Income", cur: cmp.income, prev: cmp.previous_income, goodUp: true },
              { label: "Spending", cur: cmp.expense, prev: cmp.previous_expense, goodUp: false },
              { label: "Net", cur: cmp.net, prev: cmp.previous_net, goodUp: true },
            ].map((row) => {
              const cur = toNumber(row.cur);
              const prev = toNumber(row.prev);
              const deltaPct = prev !== 0 ? ((cur - prev) / Math.abs(prev)) * 100 : null;
              const good = deltaPct === null ? null : row.goodUp ? deltaPct >= 0 : deltaPct <= 0;
              return (
                <InsetCard key={row.label} className="p-3 space-y-1">
                  <div className="text-mini text-secondary">{row.label}</div>
                  <div className="text-base font-semibold tabular-nums" data-privacy>
                    {formatCurrency(cur)}
                  </div>
                  <div className="text-micro text-secondary tabular-nums">
                    prior {formatCurrency(prev)}
                    {deltaPct !== null && (
                      <span className={good === null ? "" : good ? " text-success" : " text-destructive"}>
                        {" "}· {deltaPct > 0 ? "+" : ""}{deltaPct.toFixed(1)}%
                      </span>
                    )}
                  </div>
                </InsetCard>
              );
            })}
          </div>
          {cmp.categories.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-mini font-medium text-secondary uppercase tracking-[0.08em]">
                Biggest category changes
              </div>
              <div className="divide-y divide-divider">
                {cmp.categories.slice(0, 5).map((c) => (
                  <div key={c.category} className="flex items-center justify-between gap-3 py-1.5 text-sm">
                    <span className="truncate font-medium">{c.category}</span>
                    <div className="flex items-center gap-3 shrink-0 text-mini">
                      <span className="text-secondary tabular-nums" data-privacy>
                        {formatCurrency(toNumber(c.previous))} → {formatCurrency(toNumber(c.current))}
                      </span>
                      {c.delta_pct !== null && (
                        <span
                          className={cn(
                            "tabular-nums font-medium",
                            toNumber(c.delta) > 0 ? "text-destructive" : "text-success"
                          )}
                        >
                          {c.delta_pct > 0 ? "+" : ""}{c.delta_pct.toFixed(1)}%
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

export function ReportsPage() {
  const { selectedMonth, setSelectedMonth } = useApp();
  const { masked } = useMoney();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = resolveReportTab(searchParams.get("tab"));
  const [range, setRange] = useState(defaultRange);
  const [reportPeriod, setReportPeriod] = useState<PeriodOption>("6M");

  const changeTab = (next: ReportTab) => {
    const params = new URLSearchParams(searchParams);
    params.set("tab", next);
    setSearchParams(params, { replace: true });
  };

  const { data: cashflow } = useQuery({
    queryKey: ["spend", "cashflow", selectedMonth],
    queryFn: () => finosApi.spendCashflow(selectedMonth),
    enabled: tab === "cashflow",
  });

  const { data: spendSummary, isLoading: loadingSummary } = useQuery({
    queryKey: ["spend", "summary", selectedMonth],
    queryFn: () => finosApi.spendSummary(selectedMonth),
    enabled: tab === "cashflow",
    staleTime: 30_000,
  });

  const { data: dashSummary } = useQuery({
    queryKey: ["dashboard", "summary"],
    queryFn: finosApi.dashboardSummary,
    enabled: tab === "cashflow" || tab === "networth",
    staleTime: 60_000,
  });

  const prevMonth = shiftMonthKey(selectedMonth, -1);
  const { data: prevCashflow } = useQuery({
    queryKey: ["spend", "cashflow", prevMonth],
    queryFn: () => finosApi.spendCashflow(prevMonth),
    enabled: tab === "cashflow",
  });

  const { data: recon, isLoading: loadingRecon } = useQuery({
    queryKey: ["reconciliation", range.from, range.to],
    queryFn: () => finosApi.reconciliationSummary(range.from, range.to),
    enabled: tab === "reconciliation",
  });

  const inflows = toNumber(cashflow?.total_in ?? 0);
  const outflows = Math.abs(toNumber(cashflow?.total_out ?? 0));
  const net = inflows - outflows;
  const prevInflows = toNumber(prevCashflow?.total_in ?? 0);
  const prevOutflows = Math.abs(toNumber(prevCashflow?.total_out ?? 0));
  const prevNet = prevInflows - prevOutflows;

  usePeriodHotkeys({
    enabled: tab === "cashflow",
    onPrev: () => setSelectedMonth(shiftMonthKey(selectedMonth, -1)),
    onNext: () => setSelectedMonth(shiftMonthKey(selectedMonth, 1)),
    canNext: selectedMonth < currentMonthKey(),
  });

  const tabLabel =
    tab === "cashflow"
      ? "Cash Flow"
      : tab === "networth"
        ? "Net Worth"
        : tab === "retirement"
          ? "Retirement"
          : tab === "montecarlo"
            ? "Monte Carlo"
            : tab === "reconciliation"
              ? "Reconciliation"
              : "Counterparties";

  const residualNum = recon?.residual ? toNumber(recon.residual) : null;

  return (
    <div className="space-y-6 finos-page-enter">
      <PageHeader
        title="Reports"
        description="Monthly cash flow, merchant breakdown, and balance reconciliation."
        actions={
          <div className="flex items-center gap-2 no-print max-w-full">
            <div className="max-w-full overflow-x-auto">
              <SegmentedTabs
                value={tab}
                onChange={changeTab}
                items={[
                  { id: "cashflow", label: "Cash Flow" },
                  { id: "networth", label: "Net Worth" },
                  { id: "retirement", label: "Retirement" },
                  { id: "montecarlo", label: "Monte Carlo" },
                  { id: "reconciliation", label: "Reconciliation" },
                  { id: "counterparties", label: "Counterparties" },
                ]}
              />
            </div>
            <Button variant="secondary" size="sm" onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5 mr-1" />
              Print / PDF
            </Button>
          </div>
        }
      />

      <ReportPrintHeader
        tabLabel={tabLabel}
        month={selectedMonth}
        rangeLabel={
          tab === "reconciliation"
            ? `${range.from} → ${range.to}`
            : tab === "montecarlo"
              ? "Retirement success projection"
              : undefined
        }
      />

      {tab === "networth" ? (
        <NetWorthPanel period={reportPeriod} onPeriodChange={setReportPeriod} />
      ) : tab === "retirement" ? (
        <RetirementCard />
      ) : tab === "montecarlo" ? (
        <MonteCarloPanel />
      ) : tab === "counterparties" ? (
        <CounterpartiesPanel />
      ) : tab === "cashflow" ? (
        <>
          <div className="flex items-center justify-between no-print">
            <span className="text-mini font-semibold uppercase tracking-[0.08em] text-subdued">
              Overview
            </span>
            <MonthStepper month={selectedMonth} onChange={setSelectedMonth} />
          </div>

          <InsetWell className="grid grid-cols-1 sm:grid-cols-3 gap-1">
            <InsetCard className="p-4">
              <div className="text-mini font-medium text-secondary">Inflows</div>
              <div className="mt-1 text-lg leading-tight font-semibold tabular-nums text-success" data-privacy>
                {formatCurrency(inflows)}
              </div>
              <div className="mt-0.5">
                <KpiDelta current={inflows} prev={prevInflows} higherIsBetter masked={masked} />
              </div>
            </InsetCard>
            <InsetCard className="p-4">
              <div className="text-mini font-medium text-secondary">Outflows</div>
              <div
                className="mt-1 text-lg leading-tight font-semibold tabular-nums text-destructive"
                data-privacy
              >
                {formatCurrency(outflows)}
              </div>
              <div className="mt-0.5">
                <KpiDelta current={outflows} prev={prevOutflows} masked={masked} />
              </div>
            </InsetCard>
            <InsetCard className="p-4">
              <div className="text-mini font-medium text-secondary">Net cash flow</div>
              <div
                className={cn(
                  "mt-1 text-lg leading-tight font-semibold tabular-nums",
                  net >= 0 ? "text-success" : "text-destructive"
                )}
                data-privacy
              >
                {formatCurrency(net, "INR", { showSign: true })}
              </div>
              <div className="mt-0.5">
                <KpiDelta current={net} prev={prevNet} higherIsBetter masked={masked} />
              </div>
            </InsetCard>
          </InsetWell>

          <SankeyCashflow
            incomeCategories={spendSummary?.income_categories ?? []}
            expenseCategories={spendSummary?.categories ?? []}
            totalIncome={toNumber(spendSummary?.total_income ?? 0)}
            totalSpend={toNumber(spendSummary?.total_spend ?? 0)}
            month={selectedMonth}
            loading={loadingSummary && !spendSummary}
          />

          {dashSummary && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 no-print">
                <span className="text-mini font-semibold uppercase tracking-[0.08em] text-subdued">
                  Money in / out
                </span>
                <ReportPeriodPicker value={reportPeriod} onChange={setReportPeriod} />
              </div>
              <div className="finos-print-block">
                <ReportWidgetHost>
                  <MoneyFlowWidget
                    monthlySpend={dashSummary.monthly_spend}
                    selectedMonth={selectedMonth}
                    period={reportPeriod}
                  />
                </ReportWidgetHost>
              </div>
            </div>
          )}

          <ReportToolsCard
            month={selectedMonth}
            setMonth={setSelectedMonth}
            range={range}
            setRange={setRange}
            tab={tab}
            changeTab={changeTab}
          />
          <SpendingVsNormalCard month={selectedMonth} />
          <BiggestExpensesCard month={selectedMonth} />

          <div className="space-y-6">
            <div className="finos-print-block">
              <ReportWidgetHost>
                <OutflowsDonutWidget month={selectedMonth} />
              </ReportWidgetHost>
            </div>
            <div className="finos-print-block">
              <ReportWidgetHost>
                <TopMerchantsWidget month={selectedMonth} />
              </ReportWidgetHost>
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-6">
          {/* Range Presets & Date Pickers */}
          <Card className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {presetRanges().map((p) => {
                const active = range.from === p.from && range.to === p.to;
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => setRange({ from: p.from, to: p.to })}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
                      active
                        ? "bg-primary text-inverse"
                        : "bg-container-inset text-secondary hover:text-primary"
                    )}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2 text-xs">
              <input
                type="date"
                value={range.from}
                onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))}
                className="rounded-lg bg-surface border border-border-secondary px-2.5 py-1.5"
              />
              <span className="text-subdued">to</span>
              <input
                type="date"
                value={range.to}
                onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))}
                className="rounded-lg bg-surface border border-border-secondary px-2.5 py-1.5"
              />
            </div>
          </Card>

          {loadingRecon ? (
            <div className="h-64 rounded-2xl bg-container-inset finos-skeleton" />
          ) : recon ? (
            <>
              {/* Residual Banner */}
              <Card className="p-4 flex items-start gap-3">
                {recon.is_partial ? (
                  <>
                    <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <div className="font-medium text-primary">Partial reconciliation</div>
                      <p className="text-secondary mt-0.5">
                        One or more accounts are missing a verified balance snapshot at the period
                        boundary. Upload statements or update balances in Accounts.
                      </p>
                    </div>
                  </>
                ) : residualNum !== null && Math.abs(residualNum) < 100 ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <div className="font-medium text-success">Fully reconciled</div>
                      <p className="text-secondary mt-0.5">
                        Residual is{" "}
                        <span data-privacy>{formatCurrency(Math.abs(residualNum))}</span> — within
                        rounding tolerance.
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <div className="font-medium text-warning">
                        Residual:{" "}
                        <span data-privacy>
                          {residualNum !== null
                            ? formatCurrency(residualNum, "INR", { showSign: true })
                            : "—"}
                        </span>
                      </div>
                      <p className="text-secondary mt-0.5">
                        Check suspicious transfers below or uncategorized transactions for this
                        period.
                      </p>
                    </div>
                  </>
                )}
              </Card>

              {/* Cashflow Bridge */}
              <Card className="p-6 space-y-3">
                <h2 className="text-sm font-medium">Cash Flow Bridge</h2>
                <SureWellTable>
                  {[
                    { label: "Tracked Income", val: toNumber(recon.income), cls: "text-success" },
                    {
                      label: "Tracked Spend",
                      val: -Math.abs(toNumber(recon.spend)),
                      cls: "text-destructive",
                    },
                    {
                      label: "Net Savings",
                      val: toNumber(recon.net_savings),
                      bold: true,
                    },
                    {
                      label: "Investment Outflow",
                      val: -Math.abs(toNumber(recon.investment_outflow)),
                    },
                    {
                      label: "Credit Card Bill Payments",
                      val: -Math.abs(toNumber(recon.cc_payment_outflow)),
                    },
                    ...(recon.counterparty_net !== undefined && toNumber(recon.counterparty_net) !== 0
                      ? [
                          {
                            label: "Not-my-money flows",
                            val: toNumber(recon.counterparty_net),
                          },
                        ]
                      : []),
                    {
                      label: "Expected Cash Delta",
                      val: toNumber(recon.expected_delta_cash),
                      bold: true,
                    },
                    {
                      label: "Actual Cash Delta (from balances)",
                      val: recon.actual_delta_cash ? toNumber(recon.actual_delta_cash) : null,
                      bold: true,
                    },
                    {
                      label: "Residual (unexplained gap)",
                      val: recon.residual !== null ? toNumber(recon.residual) : null,
                      cls:
                        recon.residual !== null && Math.abs(toNumber(recon.residual)) >= 100
                          ? "text-warning"
                          : "text-success",
                      bold: true,
                    },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className={cn(
                        "flex items-center justify-between px-4 py-2.5 text-bodySm",
                        row.bold && "bg-container-inset/40 font-semibold"
                      )}
                    >
                      <span className={row.bold ? "text-primary" : "text-secondary"}>
                        {row.label}
                      </span>
                      <span className={cn("tabular-nums", row.cls)} data-privacy>
                        {row.val === null
                          ? "—"
                          : formatCurrency(row.val, "INR", { showSign: row.val > 0 })}
                      </span>
                    </div>
                  ))}
                </SureWellTable>
              </Card>

              {/* Account Balance Verification */}
              <Card className="p-6 space-y-3">
                <h2 className="text-sm font-medium">Account Balance Snapshots</h2>
                <SureWellTable
                  header={
                    <div className="grid grid-cols-12 items-center">
                      <span className="col-span-4">Account</span>
                      <span className="col-span-3 text-right">Opening</span>
                      <span className="col-span-3 text-right">Closing</span>
                      <span className="col-span-2 text-right">Delta</span>
                    </div>
                  }
                >
                  {recon.accounts.map((acc) => (
                    <div
                      key={acc.holding_id}
                      className="grid grid-cols-12 items-center px-4 py-3 text-xs gap-2"
                    >
                      <div className="col-span-4 min-w-0">
                        <Link
                          to={`/accounts/${acc.holding_id}`}
                          className="font-medium text-primary finos-link truncate block"
                        >
                          {acc.nickname}
                        </Link>
                        {acc.institution && (
                          <div className="text-mini text-subdued truncate">{acc.institution}</div>
                        )}
                      </div>
                      <div className="col-span-3 text-right space-y-0.5">
                        <div className="font-medium tabular-nums" data-privacy>
                          {acc.opening_balance ? formatCurrency(acc.opening_balance) : "—"}
                        </div>
                        {acc.opening_as_of && (
                          <div className="text-micro text-subdued">{formatDate(acc.opening_as_of)}</div>
                        )}
                        <QualityBadge quality={acc.opening_quality} />
                      </div>
                      <div className="col-span-3 text-right space-y-0.5">
                        <div className="font-medium tabular-nums" data-privacy>
                          {acc.closing_balance ? formatCurrency(acc.closing_balance) : "—"}
                        </div>
                        {acc.closing_as_of && (
                          <div className="text-micro text-subdued">{formatDate(acc.closing_as_of)}</div>
                        )}
                        <QualityBadge quality={acc.closing_quality} />
                      </div>
                      <div className="col-span-2 text-right font-medium tabular-nums" data-privacy>
                        {acc.delta
                          ? formatCurrency(acc.delta, "INR", { showSign: toNumber(acc.delta) > 0 })
                          : "—"}
                      </div>
                    </div>
                  ))}
                  {recon.accounts.length > 0 && (
                    <div className="grid grid-cols-12 items-center px-4 py-2.5 text-xs bg-container-inset/40 font-semibold border-t border-divider">
                      <span className="col-span-10 text-primary">Total Actual Δ Cash</span>
                      <span className="col-span-2 text-right tabular-nums" data-privacy>
                        {recon.actual_delta_cash
                          ? formatCurrency(toNumber(recon.actual_delta_cash), "INR", {
                              showSign: toNumber(recon.actual_delta_cash) > 0,
                            })
                          : "—"}
                      </span>
                    </div>
                  )}
                  {recon.accounts.length === 0 && (
                    <div className="px-4 py-6 text-center text-xs text-secondary space-y-2">
                      <p>No accounts with snapshots yet.</p>
                      <div className="flex items-center justify-center gap-3">
                        <Link to="/accounts" className="text-info finos-link">Add account →</Link>
                        <Link to="/settings?tab=ingest" className="text-info finos-link">Upload statement →</Link>
                      </div>
                    </div>
                  )}
                </SureWellTable>
              </Card>

              {/* Suspicious Transfers */}
              {recon.suspicious_transfers.length > 0 && (
                <Card className="p-6 space-y-3">
                  <h2 className="text-sm font-medium">
                    Unmatched / Suspicious Transfers ({recon.suspicious_transfers.length})
                  </h2>
                  <SureWellTable>
                    {recon.suspicious_transfers.map((st) => (
                      <div
                        key={st.id}
                        className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-primary truncate">
                            {st.description_raw}
                          </div>
                          <div className="text-mini text-subdued">
                            {formatDate(st.txn_date)} · {st.account_nickname}
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span
                            className={cn(
                              "font-medium tabular-nums",
                              toNumber(st.amount) > 0 ? "text-success" : "text-destructive"
                            )}
                            data-privacy
                          >
                            {formatCurrency(st.amount)}
                          </span>
                          <Link
                            to={`/transactions?txn_id=${st.id}`}
                            className="px-2.5 py-1 rounded-md bg-container-inset hover:bg-container-inset-hover font-medium text-primary"
                          >
                            Review →
                          </Link>
                        </div>
                      </div>
                    ))}
                  </SureWellTable>
                </Card>
              )}
            </>
          ) : null}
        </div>
      )}
    </div>
  );
}

function CounterpartiesPanel() {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editRel, setEditRel] = useState("");

  const { data: list = [], isLoading } = useQuery({
    queryKey: ["counterparties"],
    queryFn: finosApi.counterparties,
  });

  const createMut = useMutation({
    mutationFn: () =>
      finosApi.createCounterparty({
        name: name.trim(),
        relationship: relationship.trim() || null,
      }),
    onSuccess: () => {
      setName("");
      setRelationship("");
      qc.invalidateQueries({ queryKey: ["counterparties"] });
    },
  });

  const updateMut = useMutation({
    mutationFn: ({ id, name, relationship }: { id: string; name: string; relationship: string | null }) =>
      finosApi.updateCounterparty(id, { name, relationship }),
    onSuccess: () => {
      setEditingId(null);
      qc.invalidateQueries({ queryKey: ["counterparties"] });
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => finosApi.deleteCounterparty(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["counterparties"] }),
  });

  const totalOwed = list.reduce((s, c) => s + toNumber(c.owed_to_you), 0);
  const totalHeld = list.reduce((s, c) => s + toNumber(c.held_by_you), 0);

  return (
    <div className="space-y-6">
      <InsetWell className="grid grid-cols-1 sm:grid-cols-2 gap-1">
        <InsetCard className="p-4">
          <div className="text-xs text-secondary">Owed to you (Receivable)</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums text-success" data-privacy>
            {formatCurrency(totalOwed)}
          </div>
        </InsetCard>
        <InsetCard className="p-4">
          <div className="text-xs text-secondary">Held by you (Payable)</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums text-destructive" data-privacy>
            {formatCurrency(totalHeld)}
          </div>
        </InsetCard>
      </InsetWell>

      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-medium">Add Counterparty</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) createMut.mutate();
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name (e.g. Arun, Company Reimbursement)..."
            className="flex-1 rounded-lg bg-surface border border-border-secondary px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={relationship}
            onChange={(e) => setRelationship(e.target.value)}
            placeholder="Relationship (optional)"
            className="sm:w-48 rounded-lg bg-surface border border-border-secondary px-3 py-2 text-xs"
          />
          <Button type="submit" disabled={createMut.isPending}>
            {createMut.isPending ? "Adding…" : "Add"}
          </Button>
        </form>
      </Card>

      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-medium">Counterparties ({list.length})</h2>
        {isLoading ? (
          <div className="h-32 rounded-xl bg-container-inset finos-skeleton" />
        ) : list.length === 0 ? (
          <div className="py-8 text-center text-xs text-secondary bg-container-inset rounded-xl">
            No counterparties yet. Tag a transaction as &ldquo;Not my money&rdquo; or add one above.
          </div>
        ) : (
          <SureWellTable
            header={
              <div className="grid grid-cols-12 items-center">
                <span className="col-span-5">Name</span>
                <span className="col-span-3 text-right">Owed to you</span>
                <span className="col-span-3 text-right">Held by you</span>
                <span className="col-span-1 text-right" />
              </div>
            }
          >
            {list.map((c) => (
              <div
                key={c.id}
                className="grid grid-cols-12 items-center px-4 py-3 text-xs gap-2"
              >
                <div className="col-span-5 min-w-0">
                  {editingId === c.id ? (
                    <div className="flex flex-col sm:flex-row gap-1.5">
                      <input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="rounded-md bg-surface border border-border-secondary px-2 py-1 text-xs"
                        placeholder="Name"
                      />
                      <input
                        value={editRel}
                        onChange={(e) => setEditRel(e.target.value)}
                        className="rounded-md bg-surface border border-border-secondary px-2 py-1 text-xs"
                        placeholder="Relationship"
                      />
                      <Button
                        size="sm"
                        onClick={() =>
                          editName.trim() &&
                          updateMut.mutate({
                            id: c.id,
                            name: editName.trim(),
                            relationship: editRel.trim() || null,
                          })
                        }
                      >
                        Save
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <>
                      <div className="font-medium text-primary truncate">{c.name}</div>
                      <div className="text-mini text-subdued">
                        {c.relationship ? `${c.relationship} · ` : ""}
                        {c.txn_count} txn{c.txn_count === 1 ? "" : "s"}
                      </div>
                    </>
                  )}
                </div>
                <div className="col-span-3 text-right font-medium tabular-nums text-success" data-privacy>
                  {formatCurrency(c.owed_to_you)}
                </div>
                <div className="col-span-3 text-right font-medium tabular-nums text-destructive" data-privacy>
                  {formatCurrency(c.held_by_you)}
                </div>
                <div className="col-span-1 flex items-center justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(c.id);
                      setEditName(c.name);
                      setEditRel(c.relationship ?? "");
                    }}
                    className="p-1 text-subdued hover:text-primary"
                    title="Edit counterparty"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteMut.mutate(c.id)}
                    className="p-1 text-subdued hover:text-destructive"
                    title="Delete counterparty"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </SureWellTable>
        )}
      </Card>
    </div>
  );
}
