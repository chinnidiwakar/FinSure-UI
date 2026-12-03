import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, AlertTriangle, CheckCircle2, Clock, HelpCircle } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { finosApi } from "@/api/client";
import type { DataQuality } from "@/api/types";
import { useApp } from "@/context/AppContext";
import { OutflowsDonutWidget } from "@/components/dashboard/OutflowsDonutWidget";
import { TopMerchantsWidget } from "@/components/dashboard/TopMerchantsWidget";
import { Card, InsetWell, InsetCard, SureWellTable } from "@/components/ds/Card";
import { SegmentedTabs } from "@/components/ds/Tabs";
import { Badge } from "@/components/ds/Badge";
import { formatCurrency, formatDate, formatMonthKey, shiftMonthKey, toNumber } from "@/lib/format";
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
  ];
}

function QualityBadge({ quality }: { quality: DataQuality }) {
  if (quality === "verified") {
    return (
      <Badge variant="success" className="text-[10px]">
        <CheckCircle2 className="w-2.5 h-2.5" /> verified
      </Badge>
    );
  }
  if (quality === "stale") {
    return (
      <Badge variant="warning" className="text-[10px]">
        <Clock className="w-2.5 h-2.5" /> stale
      </Badge>
    );
  }
  return (
    <Badge variant="neutral" className="text-[10px]">
      <HelpCircle className="w-2.5 h-2.5" /> missing
    </Badge>
  );
}

export function ReportsPage() {
  const { selectedMonth, setSelectedMonth } = useApp();
  const [tab, setTab] = useState<"cashflow" | "reconciliation">("cashflow");
  const [range, setRange] = useState(defaultRange);

  const { data: cashflow } = useQuery({
    queryKey: ["spend", "cashflow", selectedMonth],
    queryFn: () => finosApi.spendCashflow(selectedMonth),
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

  const residualNum = recon?.residual ? toNumber(recon.residual) : null;

  return (
    <div className="space-y-6 finos-page-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Reports & Reconciliation</h1>
          <p className="text-sm text-secondary">
            Monthly cash flow, merchant breakdown, and balance reconciliation
          </p>
        </div>

        <SegmentedTabs
          value={tab}
          onChange={setTab}
          items={[
            { id: "cashflow", label: "Cash Flow" },
            { id: "reconciliation", label: "Reconciliation" },
          ]}
        />
      </div>

      {tab === "cashflow" ? (
        <>
          <div className="flex justify-end">
            <div className="inline-flex items-center gap-1 bg-container rounded-lg shadow-border-xs px-1.5 py-1">
              <button
                type="button"
                onClick={() => setSelectedMonth(shiftMonthKey(selectedMonth, -1))}
                className="p-1 rounded hover:bg-surface-hover text-secondary hover:text-primary"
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
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <InsetWell className="grid grid-cols-1 sm:grid-cols-3 gap-1">
            <InsetCard className="p-4">
              <div className="text-xs text-secondary">Inflows</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-success" data-privacy>
                {formatCurrency(inflows)}
              </div>
            </InsetCard>
            <InsetCard className="p-4">
              <div className="text-xs text-secondary">Outflows</div>
              <div
                className="mt-1 text-2xl font-semibold tabular-nums text-destructive"
                data-privacy
              >
                {formatCurrency(outflows)}
              </div>
            </InsetCard>
            <InsetCard className="p-4">
              <div className="text-xs text-secondary">Net Cash Flow</div>
              <div
                className={cn(
                  "mt-1 text-2xl font-semibold tabular-nums",
                  net >= 0 ? "text-success" : "text-destructive"
                )}
                data-privacy
              >
                {formatCurrency(net, "INR", { showSign: true })}
              </div>
            </InsetCard>
          </InsetWell>

          <div className="space-y-6">
            <OutflowsDonutWidget month={selectedMonth} />
            <TopMerchantsWidget month={selectedMonth} />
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
            <div className="h-64 rounded-2xl bg-container-inset animate-pulse finos-skeleton" />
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
                        Residual is {formatCurrency(Math.abs(residualNum))} — within rounding
                        tolerance.
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <div className="font-medium text-warning">
                        Residual:{" "}
                        {residualNum !== null
                          ? formatCurrency(residualNum, "INR", { showSign: true })
                          : "—"}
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
                  ].map((row) => (
                    <div
                      key={row.label}
                      className={cn(
                        "flex items-center justify-between px-4 py-2.5 text-[13px]",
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
                          className="font-medium text-primary hover:underline truncate block"
                        >
                          {acc.nickname}
                        </Link>
                        {acc.institution && (
                          <div className="text-[11px] text-subdued truncate">{acc.institution}</div>
                        )}
                      </div>
                      <div className="col-span-3 text-right space-y-0.5">
                        <div className="font-medium tabular-nums" data-privacy>
                          {acc.opening_balance ? formatCurrency(acc.opening_balance) : "—"}
                        </div>
                        <QualityBadge quality={acc.opening_quality} />
                      </div>
                      <div className="col-span-3 text-right space-y-0.5">
                        <div className="font-medium tabular-nums" data-privacy>
                          {acc.closing_balance ? formatCurrency(acc.closing_balance) : "—"}
                        </div>
                        <QualityBadge quality={acc.closing_quality} />
                      </div>
                      <div className="col-span-2 text-right font-medium tabular-nums" data-privacy>
                        {acc.delta
                          ? formatCurrency(acc.delta, "INR", { showSign: toNumber(acc.delta) > 0 })
                          : "—"}
                      </div>
                    </div>
                  ))}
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
                          <div className="text-[11px] text-subdued">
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
