import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { RefreshCw, Upload, Plus } from "lucide-react";
import { finosApi } from "@/api/client";
import { formatHoldingType } from "@/api/adapters";
import { Card, InsetWell, InsetCard, PastelAvatar, SureWellTable } from "@/components/ds/Card";
import { SegmentedTabs } from "@/components/ds/Tabs";
import { PageHeader } from "@/components/ds/PageHeader";
import { Button, buttonClassName } from "@/components/ds/Button";
import { EmptyState, ScrollHint } from "@/components/ds/EmptyState";
import { Drawer } from "@/components/ds/Modal";
import { AddHoldingButton, EditHoldingButton, DeleteHoldingButton } from "@/components/holdings/HoldingActions";
import { HoldingDetailBody, HoldingDetailPanel } from "@/components/holdings/HoldingDetailPanel";
import { MasterDetail } from "@/components/layout/MasterDetail";
import { buildGoldLedger } from "@/components/holdings/goldLedger";
import { formatCurrency, formatDate, formatPercent, toNumber } from "@/lib/format";
import { resolvePortfolioSection, type PortfolioSection } from "@/lib/urlTabs";
import { PortfolioAnalyticsPanel } from "@/components/holdings/PortfolioAnalyticsPanel";
import { useIsWideLayout } from "@/lib/wideLayout";
import { cn } from "@/lib/cn";
import type { InvestmentHolding } from "@/api/types";

const ASSET_CLASS_LABEL: Record<string, string> = {
  E: "Equity (E)",
  C: "Corporate Bonds (C)",
  G: "Govt Securities (G)",
  A: "Alternative (A)",
};

const MF_SUBTYPE_ORDER = ["Equity", "Liquid / Debt", "Gold", "Hybrid", "International", "Index", "Other"];

/** Small uppercase section rule used across the portfolio. */
function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-mini font-medium text-secondary px-0.5">
      {children}
    </p>
  );
}

export function PortfolioPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const section = resolvePortfolioSection(searchParams.get("tab"));
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const isWide = useIsWideLayout();
  const [selectedHoldingId, setSelectedHoldingId] = useState<string | null>(null);

  const changeSection = (next: PortfolioSection) => {
    setStatusMsg(null);
    setErrorMsg(null);
    setSelectedHoldingId(null);
    const params = new URLSearchParams(searchParams);
    params.set("tab", next);
    setSearchParams(params, { replace: true });
  };

  // NPS state
  const [npsPassword, setNpsPassword] = useState("");
  // PPF state
  const [ppfPassword, setPpfPassword] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Gold add-purchase state
  const [buyForId, setBuyForId] = useState<string | null>(null);
  const [buyGrams, setBuyGrams] = useState("");
  const [buyCost, setBuyCost] = useState("");
  const [buyDate, setBuyDate] = useState("");
  const [bulkRefreshingGold, setBulkRefreshingGold] = useState(false);

  const {
    data: portfolio,
    isLoading,
    isError: portfolioError,
    refetch: refetchPortfolio,
  } = useQuery({
    queryKey: ["investments", "portfolio"],
    queryFn: finosApi.portfolio,
  });

  const { data: allHoldings = [] } = useQuery({
    queryKey: ["holdings", "all"],
    queryFn: () => finosApi.holdings(false),
  });

  const {
    data: rates,
    isError: ratesError,
    error: ratesQueryError,
  } = useQuery({
    queryKey: ["holdings", "metals", "rates"],
    queryFn: finosApi.metalsRates,
    enabled: section === "gold",
    staleTime: 60_000,
  });

  const invalidatePortfolio = () => {
    queryClient.invalidateQueries({ queryKey: ["investments"] });
    queryClient.invalidateQueries({ queryKey: ["holdings"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const npsRefreshMut = useMutation({
    mutationFn: finosApi.npsRefreshAll,
    onSuccess: (res) => {
      setErrorMsg(null);
      setStatusMsg(`Refreshed live NAVs from npsnav.in for ${res.updated} scheme(s).`);
      invalidatePortfolio();
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const npsUploadMut = useMutation({
    mutationFn: (file: File) => finosApi.npsUploadStatement(file, npsPassword || undefined),
    onSuccess: (res) => {
      setErrorMsg(null);
      setNpsPassword("");
      setStatusMsg(
        `Synced ${res.schemes_count} scheme(s) for PRAN ••••${res.pran_last4} (${res.tier}) as of ${res.as_of}.`
      );
      invalidatePortfolio();
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const ppfUploadMut = useMutation({
    mutationFn: (file: File) => finosApi.syncPpfStatement(file, ppfPassword || undefined),
    onSuccess: (res) => {
      setErrorMsg(null);
      setPpfPassword("");
      setStatusMsg(
        `Synced ${res.rows_synced} statement row(s) into your PPF holding (${res.created ? "created new" : "updated existing"}). Closing balance ${formatCurrency(res.closing_balance)} as of ${res.as_of}.`
      );
      invalidatePortfolio();
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const goldUploadMut = useMutation({
    mutationFn: (file: File) => finosApi.goldUploadInvoice(file),
    onSuccess: (res) => {
      setErrorMsg(null);
      if (res.status === "duplicate") {
        setStatusMsg(`Invoice ${res.invoice_no} already imported.`);
      } else {
        setStatusMsg(
          `Imported ${res.grams}g ${res.metal ?? "gold"} (${formatCurrency(res.invested ?? 0)}) from invoice ${res.invoice_no}.`
        );
      }
      invalidatePortfolio();
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const autoValMut = useMutation({
    mutationFn: (id: string) => finosApi.autoValuation(id),
    onSuccess: () => {
      setErrorMsg(null);
      setStatusMsg("Updated to latest live market rate.");
      invalidatePortfolio();
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const addPurchaseMut = useMutation({
    mutationFn: ({
      id,
      grams,
      cost,
      purchase_date,
    }: {
      id: string;
      grams: number;
      cost: number;
      purchase_date?: string;
    }) =>
      finosApi.goldAddPurchase(id, {
        grams,
        total_cost_inr: cost,
        ...(purchase_date ? { purchase_date } : {}),
      }),
    onSuccess: () => {
      setErrorMsg(null);
      setBuyForId(null);
      setBuyGrams("");
      setBuyCost("");
      setBuyDate("");
      setStatusMsg("Added purchase lot and updated valuation.");
      invalidatePortfolio();
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-36 rounded-2xl bg-container shadow-border-xs finos-skeleton" />
        <div className="h-72 rounded-2xl bg-container shadow-border-xs finos-skeleton" />
      </div>
    );
  }

  if (portfolioError) {
    return (
      <Card className="p-8 text-center space-y-3">
        <p className="text-sm font-medium">Couldn&apos;t load portfolio</p>
        <p className="text-xs text-secondary">
          Check your connection or server, then try again.
        </p>
        <Button variant="outline" onClick={() => refetchPortfolio()}>
          Try again
        </Button>
      </Card>
    );
  }

  if (!portfolio) return null;

  const isPositive = portfolio.total_pnl >= 0;
  const holdings = portfolio.holdings.filter(
    (h) => typeFilter === "all" || h.holding_type === typeFilter
  );

  const selectedHolding = selectedHoldingId
    ? portfolio.holdings.find((h) => h.id === selectedHoldingId) ?? null
    : null;
  const selectedFullHolding = selectedHolding
    ? allHoldings.find((h) => h.id === selectedHolding.id) ?? null
    : null;

  const toggleHolding = (id: string) => {
    setSelectedHoldingId((current) => (current === id ? null : id));
  };

  const rowSelectProps = (h: InvestmentHolding) => ({
    role: "button" as const,
    tabIndex: 0,
    "aria-pressed": selectedHoldingId === h.id,
    "aria-label": `View details for ${h.trading_symbol || h.nickname}`,
    onClick: () => toggleHolding(h.id),
    onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      if ((e.target as HTMLElement).closest("button, a, input, select")) return;
      e.preventDefault();
      toggleHolding(h.id);
    },
  });

  const npsHoldings = allHoldings.filter((h) => h.holding_type === "nps" && h.is_active);
  const goldHoldings = allHoldings.filter((h) => h.holding_type === "gold" && h.is_active);
  const ppfHoldings = allHoldings.filter((h) => h.holding_type === "ppf" && h.is_active);

  const ppfCurrent = ppfHoldings.reduce((s, h) => s + toNumber(h.current_balance), 0);

  const npsCurrent = npsHoldings.reduce((s, h) => s + toNumber(h.current_balance), 0);
  const npsInvested = npsHoldings.reduce(
    (s, h) => s + toNumber((h.metadata?.invested_value as number | string) ?? 0),
    0
  );
  const npsPnl = npsCurrent - npsInvested;

  const byAssetClass: Record<string, number> = {};
  for (const h of npsHoldings) {
    const ac = String(h.metadata?.asset_class ?? "").toUpperCase();
    const val = toNumber(h.current_balance);
    if (ac && val > 0) byAssetClass[ac] = (byAssetClass[ac] ?? 0) + val;
  }

  const goldCurrent = goldHoldings.reduce((s, h) => s + toNumber(h.current_balance), 0);
  const goldInvested = goldHoldings.reduce(
    (s, h) => s + toNumber((h.metadata?.invested_value as number | string) ?? 0),
    0
  );
  const goldPnl = goldCurrent - goldInvested;

  const handleFile = (
    e: React.ChangeEvent<HTMLInputElement>,
    cb: (file: File) => void
  ) => {
    const f = e.target.files?.[0];
    if (f) cb(f);
    e.target.value = "";
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Portfolio"
        description="Stocks, mutual funds, ETFs, crypto, NPS, EPF, PPF, and precious metals."
        actions={
          <SegmentedTabs
            value={section}
            onChange={changeSection}
            items={[
              { id: "all", label: "All Holdings" },
              { id: "analytics", label: "Analytics" },
              { id: "ppf", label: "PPF" },
              { id: "nps", label: "NPS" },
              { id: "gold", label: "Gold & Silver" },
            ]}
          />
        }
      />

      {statusMsg && (
        <Card className="p-3.5 text-xs text-success bg-success/5 border border-success/20" data-privacy>
          {statusMsg}
        </Card>
      )}
      {errorMsg && (
        <Card className="p-3.5 text-xs text-destructive bg-destructive/5 border border-destructive/20" data-privacy>
          {errorMsg}
        </Card>
      )}

      {section === "analytics" && <PortfolioAnalyticsPanel />}

      {section === "all" && (
        <>
          <div className="flex flex-wrap gap-2">
            <AddHoldingButton lockedType="stock" label="Add Stock" />
            <AddHoldingButton lockedType="mutual_fund" label="Add Mutual Fund" />
            <AddHoldingButton lockedType="crypto" label="Add Crypto" />
          </div>
          <InsetWell className="grid grid-cols-2 sm:grid-cols-4 gap-1">
            <InsetCard className="p-4">
              <div className="text-xs text-secondary">Invested</div>
              <div className="mt-1 text-xl font-semibold tabular-nums" data-privacy>
                {formatCurrency(portfolio.total_invested)}
              </div>
              <div className="text-micro text-subdued mt-0.5">Cost basis on file</div>
            </InsetCard>
            <InsetCard className="p-4">
              <div className="text-xs text-secondary">Current Value</div>
              <div className="mt-1 text-xl font-semibold tabular-nums" data-privacy>
                {formatCurrency(portfolio.total_current)}
              </div>
              <div className="text-micro text-subdued mt-0.5">All holdings</div>
            </InsetCard>
            <InsetCard className="p-4">
              <div className="text-xs text-secondary">Total P&amp;L</div>
              <div
                className={cn(
                  "mt-1 text-xl font-semibold tabular-nums",
                  isPositive ? "text-success" : "text-destructive"
                )}
                data-privacy
              >
                {formatCurrency(portfolio.total_pnl, "INR", { showSign: true })}
              </div>
              <div className="text-micro text-subdued mt-0.5">Tracked investments</div>
            </InsetCard>
            <InsetCard className="p-4">
              <div className="text-xs text-secondary">Returns</div>
              <div
                className={cn(
                  "mt-1 text-xl font-semibold tabular-nums",
                  isPositive ? "text-success" : "text-destructive"
                )}
                data-privacy
              >
                {formatPercent(portfolio.total_pnl_pct)}
              </div>
              <div className="text-micro text-subdued mt-0.5">Tracked investments</div>
            </InsetCard>
          </InsetWell>

          {(() => {
            const tracked = portfolio.by_type.filter((t) => t.tracks_returns);
            const balanceOnly = portfolio.by_type.filter((t) => !t.tracks_returns);
            const activeSummary = portfolio.by_type.find((t) => t.holding_type === typeFilter);
            return (
              <>
                {tracked.length > 0 && (
                  <div className="space-y-2">
                    <SectionLabel>Tracked returns</SectionLabel>
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                      {tracked.map((t) => {
                        const pos = (t.pnl ?? 0) >= 0;
                        return (
                          <button
                            key={t.holding_type}
                            type="button"
                            onClick={() => setTypeFilter(t.holding_type)}
                            className={cn(
                              "group text-left rounded-xl bg-container p-4 finos-card finos-lift",
                              typeFilter === t.holding_type &&
                                "border-accent/50 bg-container-hover"
                            )}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-mini font-medium text-secondary">{t.label}</span>
                              <span className="text-micro text-subdued tabular-nums">{t.count}</span>
                            </div>
                            <p className="mt-1.5 text-sm font-semibold tabular-nums" data-privacy>
                              {formatCurrency(t.current)}
                            </p>
                            <p
                              className={cn(
                                "text-mini tabular-nums mt-0.5",
                                pos ? "text-success" : "text-destructive"
                              )}
                            >
                              {formatCurrency(t.pnl ?? 0, "INR", { showSign: true })}{" "}
                              <span className="text-subdued">
                                ({(t.pnl_pct ?? 0).toFixed(1)}%)
                              </span>
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                {balanceOnly.length > 0 && (
                  <div className="space-y-2">
                    <SectionLabel>Balance only · no cost basis</SectionLabel>
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                      {balanceOnly.map((t) => (
                        <button
                          key={t.holding_type}
                          type="button"
                          onClick={() => setTypeFilter(t.holding_type)}
                          className={cn(
                            "group text-left rounded-xl bg-container p-4 finos-card finos-lift",
                            typeFilter === t.holding_type &&
                              "border-accent/50 bg-container-hover"
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-mini font-medium text-secondary">{t.label}</span>
                            <span className="text-micro text-subdued tabular-nums">{t.count}</span>
                          </div>
                          <p className="mt-1.5 text-sm font-semibold tabular-nums" data-privacy>
                            {formatCurrency(t.current)}
                          </p>
                          <p className="text-mini text-subdued mt-0.5">Balance only</p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {activeSummary && typeFilter !== "all" && (
                  <p className="text-xs text-secondary" data-privacy>
                    Showing <span className="font-medium text-primary">{activeSummary.label}</span>
                    {" · "}Current {formatCurrency(activeSummary.current)}
                    {activeSummary.tracks_returns ? (
                      <>
                        {" "}
                        · Invested {formatCurrency(activeSummary.invested)} ·{" "}
                        <span
                          className={
                            (activeSummary.pnl ?? 0) >= 0 ? "text-success" : "text-destructive"
                          }
                        >
                          {formatCurrency(activeSummary.pnl ?? 0, "INR", { showSign: true })} (
                          {(activeSummary.pnl_pct ?? 0).toFixed(2)}%)
                        </span>
                      </>
                    ) : (
                      <span className="ml-1">· balance only</span>
                    )}
                  </p>
                )}
              </>
            );
          })()}

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setTypeFilter("all")}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
                typeFilter === "all"
                  ? "bg-primary text-inverse"
                  : "bg-container shadow-border-xs text-secondary hover:text-primary"
              )}
            >
              All ({portfolio.holdings.length})
            </button>
            {portfolio.by_type.map((t) => (
              <button
                key={t.holding_type}
                type="button"
                onClick={() => setTypeFilter(t.holding_type)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
                  typeFilter === t.holding_type
                    ? "bg-primary text-inverse"
                    : "bg-container shadow-border-xs text-secondary hover:text-primary"
                )}
              >
                {formatHoldingType(t.holding_type)} ({t.count})
              </button>
            ))}
          </div>

          {holdings.length === 0 ? (
            <Card className="p-6">
              <EmptyState
                title="No holdings in this category"
                description="Connect a broker or add a holding from Accounts."
              />
            </Card>
          ) : (
            <MasterDetail
              hasSelection={isWide && !!selectedHolding}
              detail={
                selectedHolding ? (
                  <HoldingDetailPanel
                    holding={selectedHolding}
                    fullHolding={selectedFullHolding}
                    totalCurrent={portfolio.total_current}
                    onClose={() => setSelectedHoldingId(null)}
                  />
                ) : undefined
              }
              master={
                typeFilter === "mutual_fund" ? (
            <div className="space-y-4">
              {(() => {
                const groups: Record<string, typeof holdings> = {};
                for (const h of holdings) {
                  const key = h.subtype || "Other";
                  (groups[key] ??= []).push(h);
                }
                const order = MF_SUBTYPE_ORDER.filter((k) => groups[k]).concat(
                  Object.keys(groups).filter((k) => !MF_SUBTYPE_ORDER.includes(k))
                );
                return order.map((subtype) => (
                  <div key={subtype} className="space-y-1.5">
                    <SectionLabel>{subtype}</SectionLabel>
                    <SureWellTable>
                      {groups[subtype].map((h) => {
                        const curVal = h.current_value ?? h.invested_value;
                        const pnl = curVal - h.invested_value;
                        const pnlPct = h.invested_value > 0 ? (pnl / h.invested_value) * 100 : 0;
                        return (
                        <div
                          key={h.id}
                          id={`holding-${h.id}`}
                          {...rowSelectProps(h)}
                          className={cn(
                            "grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-3 px-4 py-3 items-center text-bodySm cursor-pointer",
                            selectedHoldingId === h.id ? "bg-container-hover" : "hover:bg-container-hover"
                          )}
                        >
                          <div className="md:col-span-4 flex items-center gap-2.5 min-w-0">
                            <PastelAvatar label={h.trading_symbol || h.nickname} holdingType={h.holding_type} size="sm" />
                            <div className="min-w-0">
                              <div className="font-medium truncate">{h.trading_symbol || h.nickname}</div>
                              <div className="text-mini text-subdued truncate">{h.nickname}</div>
                            </div>
                          </div>
                          <div className="md:col-span-2 md:text-right text-xs tabular-nums text-secondary">
                            {h.quantity > 0 ? h.quantity.toFixed(3) : "—"}
                          </div>
                          <div className="md:col-span-2 md:text-right tabular-nums" data-privacy>
                            {formatCurrency(h.invested_value)}
                          </div>
                          <div className="md:col-span-2 md:text-right tabular-nums font-medium" data-privacy>
                            {formatCurrency(curVal)}
                          </div>
                          <div
                            className={cn(
                              "md:col-span-2 md:text-right tabular-nums text-xs font-medium",
                              pnl >= 0 ? "text-success" : "text-destructive"
                            )}
                            data-privacy
                          >
                            <div>{formatCurrency(pnl, "INR", { showSign: true })}</div>
                            {h.invested_value > 0 && (
                              <div className="text-micro opacity-80">
                                {pnl >= 0 ? "+" : ""}
                                {pnlPct.toFixed(1)}%
                              </div>
                            )}
                          </div>
                        </div>
                        );
                      })}
                    </SureWellTable>
                  </div>
                ));
              })()}
            </div>
          ) : (
            <SureWellTable
              header={
                <div className="hidden md:grid grid-cols-12 items-center">
                  <span className="col-span-4">Holding</span>
                  <span className="col-span-2">Type / Broker</span>
                  <span className="col-span-2 text-right">Qty / Avg</span>
                  <span className="col-span-2 text-right">Invested</span>
                  <span className="col-span-2 text-right">Current &amp; P&amp;L</span>
                </div>
              }
            >
              {holdings.map((h) => {
                const pnl = h.pnl ?? 0;
                const pnlPct = h.pnl_pct ?? 0;
                const label = h.trading_symbol || h.nickname;
                return (
                  <div
                    key={h.id}
                    id={`holding-${h.id}`}
                    {...rowSelectProps(h)}
                    className={cn(
                      "grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-3 px-4 py-3 items-center text-bodySm cursor-pointer transition-colors scroll-mt-24",
                      selectedHoldingId === h.id ? "bg-container-hover" : "hover:bg-container-hover"
                    )}
                  >
                    <div className="md:col-span-4 flex items-center gap-2.5 min-w-0">
                      <PastelAvatar label={label} holdingType={h.holding_type} size="sm" />
                      <div className="min-w-0">
                        <div className="font-medium text-primary truncate">{label}</div>
                        {h.trading_symbol && (
                          <div className="text-mini text-subdued truncate">{h.nickname}</div>
                        )}
                      </div>
                    </div>
                    <div className="md:col-span-2 text-xs text-secondary truncate">
                      {formatHoldingType(h.holding_type)}
                      {h.broker ? ` · ${h.broker}` : ""}
                    </div>
                    <div className="md:col-span-2 md:text-right text-xs tabular-nums text-secondary">
                      {h.quantity.toFixed(2)} @ {formatCurrency(h.average_price)}
                    </div>
                    <div className="md:col-span-2 md:text-right tabular-nums" data-privacy>
                      {formatCurrency(h.invested_value)}
                    </div>
                    <div className="md:col-span-2 md:text-right">
                      <div className="font-medium tabular-nums" data-privacy>
                        {formatCurrency(h.current_value ?? h.invested_value)}
                      </div>
                      <div
                        className={cn(
                          "text-mini tabular-nums",
                          pnl >= 0 ? "text-success" : "text-destructive"
                        )}
                      >
                        {formatCurrency(pnl, "INR", { showSign: true, compact: true })} (
                        {formatPercent(pnlPct)})
                      </div>
                    </div>
                  </div>
                );
              })}
            </SureWellTable>
                )
              }
            />
          )}

          {section === "all" && !isWide && selectedHolding && (
            <Drawer
              open
              onClose={() => setSelectedHoldingId(null)}
              title={selectedHolding.trading_symbol || selectedHolding.nickname}
              subtitle={formatHoldingType(selectedHolding.holding_type)}
              leading={
                <PastelAvatar
                  label={selectedHolding.trading_symbol || selectedHolding.nickname}
                  holdingType={selectedHolding.holding_type}
                  size="md"
                />
              }
            >
              <HoldingDetailBody
                holding={selectedHolding}
                fullHolding={selectedFullHolding}
                totalCurrent={portfolio.total_current}
              />
            </Drawer>
          )}
        </>
      )}

      {section === "ppf" && (
        <div className="space-y-6">
          <InsetWell className="grid grid-cols-1 sm:grid-cols-2 gap-1">
            <InsetCard className="p-4">
              <div className="text-xs text-secondary">Total PPF Balance</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums" data-privacy>
                {formatCurrency(ppfCurrent)}
              </div>
            </InsetCard>
            <InsetCard className="p-4">
              <div className="text-xs text-secondary">Accounts</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums">
                {ppfHoldings.length}
              </div>
            </InsetCard>
          </InsetWell>

          <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-medium">PPF Statement Sync</div>
              <p className="text-xs text-secondary">
                Upload an HDFC PPF statement PDF (Net Banking → PPF → Statement). Matched
                to your PPF holding by account number, created automatically if none exists.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="password"
                value={ppfPassword}
                onChange={(e) => setPpfPassword(e.target.value)}
                placeholder="PDF password (if any)"
                className="rounded-lg bg-surface border border-border-secondary px-3 py-1.5 text-xs w-40"
              />
              <label className={buttonClassName({ className: "cursor-pointer" })}>
                <Upload className="w-3.5 h-3.5" />
                {ppfUploadMut.isPending ? "Syncing..." : "Sync PPF Statement"}
                <input
                  type="file"
                  accept=".pdf"
                  onChange={(e) => handleFile(e, (f) => ppfUploadMut.mutate(f))}
                  className="hidden"
                />
              </label>
              <AddHoldingButton lockedType="ppf" label="Add PPF" />
            </div>
          </Card>

          {ppfHoldings.length === 0 ? (
            <Card className="p-6">
              <EmptyState
                title="No PPF holdings yet"
                description="Upload a PPF statement to backfill balance history, or add one manually."
              />
            </Card>
          ) : (
            <SureWellTable>
              {ppfHoldings.map((h) => (
                <div
                  key={h.id}
                  id={`holding-${h.id}`}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PastelAvatar label={h.institution || h.nickname} holdingType="ppf" size="sm" />
                    <div className="min-w-0">
                      <div className="font-medium truncate">{h.nickname}</div>
                      <div className="text-mini text-subdued truncate">
                        {h.institution || "PPF"}
                        {h.balance_as_of ? ` · as of ${formatDate(h.balance_as_of, "short")}` : ""}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-semibold tabular-nums" data-privacy>
                      {formatCurrency(h.current_balance, h.currency)}
                    </span>
                    <EditHoldingButton holding={h} />
                    <DeleteHoldingButton holding={h} />
                  </div>
                </div>
              ))}
            </SureWellTable>
          )}
        </div>
      )}

      {section === "nps" && (
        <div className="space-y-6">
          <InsetWell className="grid grid-cols-1 sm:grid-cols-3 gap-1">
            <InsetCard className="p-4">
              <div className="text-xs text-secondary">Total Contribution</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums" data-privacy>
                {npsInvested > 0 ? formatCurrency(npsInvested) : "—"}
              </div>
            </InsetCard>
            <InsetCard className="p-4">
              <div className="text-xs text-secondary">Current Corpus</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums" data-privacy>
                {formatCurrency(npsCurrent)}
              </div>
            </InsetCard>
            <InsetCard className="p-4">
              <div className="text-xs text-secondary">Notional Gain / P&L</div>
              <div
                className={cn(
                  "mt-1 text-2xl font-semibold tabular-nums",
                  npsPnl >= 0 ? "text-success" : "text-destructive"
                )}
                data-privacy
              >
                {npsInvested > 0
                  ? formatCurrency(npsPnl, "INR", { showSign: true })
                  : "—"}
              </div>
            </InsetCard>
          </InsetWell>

          {/* Asset Class Allocation */}
          {Object.keys(byAssetClass).length > 0 && (
            <div className="flex flex-wrap gap-2">
              {Object.entries(byAssetClass).map(([ac, val]) => {
                const pct = npsCurrent > 0 ? (val / npsCurrent) * 100 : 0;
                return (
                  <div
                    key={ac}
                    className="px-3 py-1.5 rounded-lg bg-container shadow-border-xs text-xs flex items-center gap-2"
                  >
                    <span className="font-medium">{ASSET_CLASS_LABEL[ac] ?? ac}</span>
                    <span className="text-secondary tabular-nums" data-privacy>
                      {formatCurrency(val)}
                    </span>
                    <span className="text-micro text-subdued tabular-nums">({pct.toFixed(1)}%)</span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Protean NPS PDF Upload & Live NAV Refresh */}
          <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-medium">Protean NPS Statement & Live NAV</div>
              <p className="text-xs text-secondary">
                Upload your Protean/CRA transaction statement PDF or refresh live NAVs via
                npsnav.in.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="password"
                value={npsPassword}
                onChange={(e) => setNpsPassword(e.target.value)}
                placeholder="PDF password (optional)"
                className="rounded-lg bg-surface border border-border-secondary px-3 py-1.5 text-xs w-40"
              />
              <label className={buttonClassName({ variant: "outline", className: "cursor-pointer" })}>
                <Upload className="w-3.5 h-3.5" />
                {npsUploadMut.isPending ? "Uploading..." : "Upload PDF"}
                <input
                  type="file"
                  accept=".pdf"
                  onChange={(e) => handleFile(e, (f) => npsUploadMut.mutate(f))}
                  className="hidden"
                />
              </label>
              <Button
                disabled={npsRefreshMut.isPending}
                onClick={() => npsRefreshMut.mutate()}
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${npsRefreshMut.isPending ? "animate-spin" : ""}`}
                />
                Refresh NAVs
              </Button>
              <AddHoldingButton lockedType="nps" label="Add NPS Scheme" />
            </div>
          </Card>

          <SureWellTable
            header={
              <div className="grid grid-cols-12 items-center">
                <span className="col-span-4">Scheme ({npsHoldings.length})</span>
                <span className="col-span-2 text-right">Units</span>
                <span className="col-span-3 text-right">Current Value</span>
                <span className="col-span-3 text-right">Action</span>
              </div>
            }
          >
            {npsHoldings.length === 0 ? (
              <div className="py-10 text-center text-xs text-secondary">
                No NPS schemes found. Upload a Protean statement PDF above to import.
              </div>
            ) : (
              npsHoldings.map((h) => {
                const units = toNumber((h.metadata?.units ?? h.metadata?.quantity) as number);
                const invested = toNumber((h.metadata?.invested_value as number | string) ?? 0);
                const nav = toNumber((h.metadata?.nav as number | string) ?? 0);
                const pnl = invested > 0 ? toNumber(h.current_balance) - invested : null;
                return (
                  <div
                    key={h.id}
                    className="grid grid-cols-12 items-center px-4 py-3 text-xs gap-2"
                  >
                    <div className="col-span-4 min-w-0 flex items-center gap-2.5">
                      <PastelAvatar label={h.nickname} holdingType="nps" size="sm" />
                      <div className="min-w-0">
                      <div className="font-medium text-primary truncate">{h.nickname}</div>
                      <div className="text-mini text-subdued">
                        {h.metadata?.scheme_code ? `Code: ${String(h.metadata.scheme_code)}` : "NPS"}
                        {nav > 0 ? (
                          <>
                            {" · "}
                            <span data-privacy>NAV ₹{nav.toFixed(2)}</span>
                          </>
                        ) : null}
                        {h.balance_as_of ? ` · ${formatDate(h.balance_as_of, "short")}` : ""}
                      </div>
                      </div>
                    </div>
                    <div className="col-span-2 text-right tabular-nums text-secondary">
                      {units > 0 ? units.toFixed(4) : "—"}
                    </div>
                    <div className="col-span-3 text-right font-medium tabular-nums" data-privacy>
                      <div>{formatCurrency(h.current_balance)}</div>
                      {pnl !== null && (
                        <div className={cn("text-micro", pnl >= 0 ? "text-success" : "text-destructive")}>
                          {formatCurrency(pnl, "INR", { showSign: true })}
                        </div>
                      )}
                    </div>
                    <div className="col-span-3 flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        disabled={autoValMut.isPending}
                        onClick={() => autoValMut.mutate(h.id)}
                        className="px-2 py-1 rounded-md bg-container-inset hover:bg-container-inset-hover text-mini font-medium"
                      >
                        Refresh
                      </button>
                      <EditHoldingButton holding={h} />
                      <DeleteHoldingButton holding={h} />
                    </div>
                  </div>
                );
              })
            )}
          </SureWellTable>
        </div>
      )}

      {section === "gold" && (
        <div className="space-y-6">
          {/* Live Metal Rates */}
          {ratesError && (
            <div className="text-xs text-destructive">
              {(ratesQueryError as Error)?.message || "Couldn't load live metal rates."}
            </div>
          )}
          {rates && (
            <InsetWell className="grid grid-cols-2 sm:grid-cols-4 gap-1">
              <InsetCard className="p-3.5">
                <div className="text-mini text-secondary">Gold 24K / g</div>
                <div className="mt-0.5 text-base font-semibold tabular-nums">
                  {formatCurrency(rates.gold_24k)}
                </div>
              </InsetCard>
              <InsetCard className="p-3.5">
                <div className="text-mini text-secondary">Gold 22K / g</div>
                <div className="mt-0.5 text-base font-semibold tabular-nums">
                  {formatCurrency(rates.gold_22k)}
                </div>
              </InsetCard>
              <InsetCard className="p-3.5">
                <div className="text-mini text-secondary">Gold 18K / g</div>
                <div className="mt-0.5 text-base font-semibold tabular-nums">
                  {formatCurrency(rates.gold_18k)}
                </div>
              </InsetCard>
              <InsetCard className="p-3.5">
                <div className="text-mini text-secondary">Silver 999 / g</div>
                <div className="mt-0.5 text-base font-semibold tabular-nums">
                  {rates.silver_999 ? formatCurrency(rates.silver_999) : "—"}
                </div>
              </InsetCard>
            </InsetWell>
          )}

          {/* Summary + MMTC-PAMP Upload */}
          <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-6">
              <div>
                <div className="text-xs text-secondary">Current Value</div>
                <div className="text-xl font-semibold tabular-nums" data-privacy>
                  {formatCurrency(goldCurrent)}
                </div>
              </div>
              <div>
                <div className="text-xs text-secondary">Invested</div>
                <div className="text-xl font-semibold tabular-nums" data-privacy>
                  {goldInvested > 0 ? formatCurrency(goldInvested) : "—"}
                </div>
              </div>
              {goldInvested > 0 && (
                <div>
                  <div className="text-xs text-secondary">P&L</div>
                  <div
                    className={cn(
                      "text-xl font-semibold tabular-nums",
                      goldPnl >= 0 ? "text-success" : "text-destructive"
                    )}
                    data-privacy
                  >
                    {formatCurrency(goldPnl, "INR", { showSign: true })}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <Button
                variant="secondary"
                disabled={bulkRefreshingGold || goldHoldings.length === 0}
                onClick={async () => {
                  setBulkRefreshingGold(true);
                  setErrorMsg(null);
                  try {
                    await Promise.all(goldHoldings.map((h) => finosApi.autoValuation(h.id)));
                    setStatusMsg(`Refreshed live rates for ${goldHoldings.length} holding(s).`);
                    invalidatePortfolio();
                  } catch (err) {
                    setErrorMsg((err as Error).message || "Failed to refresh rates");
                  } finally {
                    setBulkRefreshingGold(false);
                  }
                }}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${bulkRefreshingGold ? "animate-spin" : ""}`} />
                Refresh Live Rates
              </Button>
              <label className={buttonClassName({ className: "cursor-pointer" })}>
                <Upload className="w-3.5 h-3.5" />
                {goldUploadMut.isPending ? "Uploading..." : "Upload MMTC-PAMP PDF(s)"}
                <input
                  type="file"
                  accept=".pdf"
                  multiple
                  onChange={async (e) => {
                    const files = Array.from(e.target.files ?? []);
                    e.target.value = "";
                    if (files.length === 0) return;
                    if (files.length === 1) {
                      goldUploadMut.mutate(files[0]);
                      return;
                    }
                    setErrorMsg(null);
                    let ok = 0;
                    let fail = 0;
                    for (const f of files) {
                      try {
                        await finosApi.goldUploadInvoice(f);
                        ok++;
                      } catch {
                        fail++;
                      }
                    }
                    setStatusMsg(`Uploaded ${ok} invoice(s)${fail > 0 ? `, ${fail} failed` : ""}.`);
                    invalidatePortfolio();
                  }}
                  className="hidden"
                />
              </label>
              <AddHoldingButton lockedType="gold" label="Add Gold / Silver" />
            </div>
          </Card>

          <SureWellTable
            header={
              <div className="grid grid-cols-12 items-center">
                <span className="col-span-3">Holding ({goldHoldings.length})</span>
                <span className="col-span-2 text-right">Weight</span>
                <span className="col-span-3 text-right">Value &amp; P&amp;L</span>
                <span className="col-span-4 text-right">Actions</span>
              </div>
            }
          >
            {goldHoldings.length === 0 ? (
              <div className="py-10 text-center text-xs text-secondary">
                No gold or silver holdings yet. Upload an MMTC-PAMP invoice PDF or create one in
                Accounts.
              </div>
            ) : (
              goldHoldings.map((h) => {
                const grams = toNumber((h.metadata?.quantity_grams ?? h.metadata?.quantity) as number);
                const invested = toNumber((h.metadata?.invested_value as number | string) ?? 0);
                const pnl = invested > 0 ? toNumber(h.current_balance) - invested : null;
                return (
                  <div key={h.id} id={`holding-${h.id}`} className="px-4 py-3 space-y-2 text-xs scroll-mt-24">
                    <div className="grid grid-cols-12 items-center gap-2">
                      <div className="col-span-3 min-w-0 flex items-center gap-2.5">
                        <PastelAvatar
                          label={h.nickname}
                          holdingType="gold"
                          metal={String(h.metadata?.metal ?? "gold")}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="font-medium text-primary truncate">{h.nickname}</div>
                          <div className="text-mini text-subdued">
                            {h.institution || "Precious Metal"}
                          </div>
                        </div>
                      </div>
                      <div className="col-span-2 text-right tabular-nums text-secondary">
                        {grams > 0 ? `${grams.toFixed(3)} g` : "—"}
                      </div>
                      <div className="col-span-3 text-right font-medium tabular-nums" data-privacy>
                        <div>{formatCurrency(h.current_balance)}</div>
                        {pnl !== null && (
                          <div className={cn("text-micro", pnl >= 0 ? "text-success" : "text-destructive")}>
                            {formatCurrency(pnl, "INR", { showSign: true })}
                          </div>
                        )}
                      </div>
                      <div className="col-span-4 flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setBuyForId(buyForId === h.id ? null : h.id)
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-container-inset hover:bg-container-inset-hover text-mini font-medium"
                        >
                          <Plus className="w-3 h-3" />
                          Lot
                        </button>
                        <button
                          type="button"
                          disabled={autoValMut.isPending}
                          onClick={() => autoValMut.mutate(h.id)}
                          className="px-2 py-1 rounded-md bg-container-inset hover:bg-container-inset-hover text-mini font-medium"
                        >
                          Re-price
                        </button>
                        <EditHoldingButton holding={h} />
                        <DeleteHoldingButton holding={h} />
                      </div>
                    </div>

                    {buyForId === h.id && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const g = parseFloat(buyGrams);
                          const c = parseFloat(buyCost);
                          if (g > 0 && c > 0) {
                            addPurchaseMut.mutate({
                              id: h.id,
                              grams: g,
                              cost: c,
                              purchase_date: buyDate || undefined,
                            });
                          }
                        }}
                        className="flex flex-wrap items-center gap-2 pt-2 border-t border-divider"
                      >
                        <input
                          type="number"
                          step="0.001"
                          required
                          value={buyGrams}
                          onChange={(e) => setBuyGrams(e.target.value)}
                          placeholder="Grams (e.g. 2.5)"
                          className="rounded-lg bg-surface border border-border-secondary px-2.5 py-1 w-32"
                        />
                        <input
                          type="number"
                          step="0.01"
                          required
                          value={buyCost}
                          onChange={(e) => setBuyCost(e.target.value)}
                          placeholder="Total cost (₹)"
                          className="rounded-lg bg-surface border border-border-secondary px-2.5 py-1 w-36"
                        />
                        <input
                          type="date"
                          value={buyDate}
                          onChange={(e) => setBuyDate(e.target.value)}
                          aria-label="Purchase date"
                          className="rounded-lg bg-surface border border-border-secondary px-2.5 py-1 w-36"
                        />
                        <Button type="submit" size="sm" disabled={addPurchaseMut.isPending}>
                          Add purchase
                        </Button>
                      </form>
                    )}
                  </div>
                );
              })
            )}
          </SureWellTable>

          {(() => {
            const ledger = buildGoldLedger(goldHoldings, rates);
            if (ledger.length === 0) return null;
            return (
              <Card className="p-0 overflow-hidden">
                <div className="px-5 py-3 border-b border-divider">
                  <h2 className="text-sm font-medium">Investment History &amp; Accumulation</h2>
                  <p className="text-mini text-secondary">
                    Every recorded buy lot: grams added, cumulative balance, buy price vs
                    today&apos;s live value.
                  </p>
                </div>
                <ScrollHint className="pt-2 px-4" />
                <div className="overflow-x-auto">
                  <table className="w-full text-xs min-w-[760px]">
                    <thead>
                      <tr className="border-b border-divider text-secondary">
                        <th className="px-4 py-2 text-left font-medium">Date</th>
                        <th className="px-4 py-2 text-left font-medium">Holding</th>
                        <th className="px-4 py-2 text-right font-medium">Added</th>
                        <th className="px-4 py-2 text-right font-medium">Cumulative</th>
                        <th className="px-4 py-2 text-right font-medium">Buy / g</th>
                        <th className="px-4 py-2 text-right font-medium">Paid</th>
                        <th className="px-4 py-2 text-right font-medium">Value Today</th>
                        <th className="px-4 py-2 text-right font-medium">Gain</th>
                        <th className="px-4 py-2 text-left font-medium">Source</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ledger.map((r, idx) => (
                        <tr
                          key={`${r.holdingName}-${r.date}-${r.invoice_no ?? idx}`}
                          className="border-b border-divider last:border-0 hover:bg-container-hover"
                        >
                          <td className="px-4 py-2 whitespace-nowrap">{formatDate(r.date, "short")}</td>
                          <td className="px-4 py-2">
                            <span className="font-medium">{r.holdingName}</span>{" "}
                            <span className="text-micro px-1 py-0.5 rounded-md bg-container-inset text-secondary">
                              {r.metal}
                            </span>
                          </td>
                          <td className="px-4 py-2 text-right tabular-nums font-medium">
                            +{r.grams.toFixed(4)} g
                          </td>
                          <td className="px-4 py-2 text-right tabular-nums text-secondary">
                            {r.cumulativeGrams.toFixed(4)} g
                          </td>
                          <td className="px-4 py-2 text-right tabular-nums">
                            {r.rate_per_gram > 0 ? formatCurrency(r.rate_per_gram) : "—"}
                          </td>
                          <td className="px-4 py-2 text-right tabular-nums">
                            {r.total_cost_inr > 0 ? formatCurrency(r.total_cost_inr) : "—"}
                          </td>
                          <td className="px-4 py-2 text-right tabular-nums font-medium" data-privacy>
                            {r.valueToday !== null ? formatCurrency(r.valueToday) : "—"}
                          </td>
                          <td
                            className={cn(
                              "px-4 py-2 text-right tabular-nums font-medium",
                              r.gain === null
                                ? ""
                                : r.gain >= 0
                                  ? "text-success"
                                  : "text-destructive"
                            )}
                            data-privacy
                          >
                            {r.gain !== null && r.gainPct !== null
                              ? `${formatCurrency(r.gain, "INR", { showSign: true })} (${r.gainPct.toFixed(1)}%)`
                              : "—"}
                          </td>
                          <td className="px-4 py-2 text-secondary whitespace-nowrap">
                            {r.invoice_no ? `Invoice ${r.invoice_no}` : "Manual"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            );
          })()}
        </div>
      )}
    </div>
  );
}
