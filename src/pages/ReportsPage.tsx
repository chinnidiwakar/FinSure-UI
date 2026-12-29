import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertTriangle, CheckCircle2, Clock, HelpCircle, Pencil, Trash2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { finosApi } from "@/api/client";
import type { DataQuality } from "@/api/types";
import { useApp } from "@/context/AppContext";
import { OutflowsDonutWidget } from "@/components/dashboard/OutflowsDonutWidget";
import { TopMerchantsWidget } from "@/components/dashboard/TopMerchantsWidget";
import { Card, InsetWell, InsetCard, SureWellTable } from "@/components/ds/Card";
import { SegmentedTabs } from "@/components/ds/Tabs";
import { Badge } from "@/components/ds/Badge";
import { PageHeader } from "@/components/ds/PageHeader";
import { MonthStepper } from "@/components/ds/MonthStepper";
import { NetWorthPanel } from "./reports/NetWorthPanel";
import { RetirementCard } from "@/components/planning/RetirementCard";
import { formatCurrency, formatDate, toNumber } from "@/lib/format";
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

export function ReportsPage() {
  const { selectedMonth, setSelectedMonth } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get("tab");
  const [tab, setTab] = useState<"cashflow" | "networth" | "retirement" | "reconciliation" | "counterparties">(
    initialTab === "networth"
      ? "networth"
      : initialTab === "retirement"
        ? "retirement"
        : initialTab === "reconciliation"
          ? "reconciliation"
          : initialTab === "counterparties"
            ? "counterparties"
            : "cashflow"
  );
  const [range, setRange] = useState(defaultRange);

  const changeTab = (next: "cashflow" | "networth" | "retirement" | "reconciliation" | "counterparties") => {
    setTab(next);
    const params = new URLSearchParams(searchParams);
    params.set("tab", next);
    setSearchParams(params, { replace: true });
  };

  // Keep the tab in sync with the URL so external links (e.g. the
  // /net-worth → /reports?tab=networth redirect) switch tabs even when the
  // page is already mounted.
  useEffect(() => {
    const urlTab = searchParams.get("tab");
    if (
      (urlTab === "networth" ||
        urlTab === "retirement" ||
        urlTab === "reconciliation" ||
        urlTab === "cashflow" ||
        urlTab === "counterparties") &&
      urlTab !== tab
    ) {
      setTab(urlTab);
    }
  }, [searchParams]);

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
      <PageHeader
        title="Reports"
        description="Monthly cash flow, merchant breakdown, and balance reconciliation."
        actions={
          <SegmentedTabs
            value={tab}
            onChange={changeTab}
            items={[
              { id: "cashflow", label: "Cash Flow" },
              { id: "networth", label: "Net Worth" },
              { id: "retirement", label: "Retirement" },
              { id: "reconciliation", label: "Reconciliation" },
              { id: "counterparties", label: "Counterparties" },
            ]}
          />
        }
      />

      {tab === "networth" ? (
        <NetWorthPanel />
      ) : tab === "retirement" ? (
        <RetirementCard />
      ) : tab === "counterparties" ? (
        <CounterpartiesPanel />
      ) : tab === "cashflow" ? (
        <>
          <div className="flex items-center justify-between">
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
            </InsetCard>
            <InsetCard className="p-4">
              <div className="text-mini font-medium text-secondary">Outflows</div>
              <div
                className="mt-1 text-lg leading-tight font-semibold tabular-nums text-destructive"
                data-privacy
              >
                {formatCurrency(outflows)}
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
                          className="font-medium text-primary hover:underline truncate block"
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
                          <div className="text-[10px] text-subdued">{formatDate(acc.opening_as_of)}</div>
                        )}
                        <QualityBadge quality={acc.opening_quality} />
                      </div>
                      <div className="col-span-3 text-right space-y-0.5">
                        <div className="font-medium tabular-nums" data-privacy>
                          {acc.closing_balance ? formatCurrency(acc.closing_balance) : "—"}
                        </div>
                        {acc.closing_as_of && (
                          <div className="text-[10px] text-subdued">{formatDate(acc.closing_as_of)}</div>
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
                        <Link to="/accounts" className="text-info hover:underline">Add account →</Link>
                        <Link to="/settings?tab=ingest" className="text-info hover:underline">Upload statement →</Link>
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
          <button
            type="submit"
            disabled={createMut.isPending}
            className="px-4 py-2 rounded-lg bg-primary text-inverse text-xs font-medium hover:opacity-90 disabled:opacity-50"
          >
            {createMut.isPending ? "Adding…" : "Add"}
          </button>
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
                      <button
                        type="button"
                        onClick={() =>
                          editName.trim() &&
                          updateMut.mutate({
                            id: c.id,
                            name: editName.trim(),
                            relationship: editRel.trim() || null,
                          })
                        }
                        className="px-2 py-1 rounded-md bg-primary text-inverse text-micro font-medium"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-2 py-1 rounded-md bg-container-inset text-secondary text-micro"
                      >
                        Cancel
                      </button>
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
