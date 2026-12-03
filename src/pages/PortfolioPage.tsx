import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { finosApi } from "@/api/client";
import { formatHoldingType } from "@/api/adapters";
import { Card, InsetWell, InsetCard } from "@/components/ds/Card";
import { Badge } from "@/components/ds/Badge";
import { formatCurrency, formatDate, formatPercent } from "@/lib/format";
import { cn } from "@/lib/cn";

export function PortfolioPage() {
  const [typeFilter, setTypeFilter] = useState<string>("all");

  const { data: portfolio, isLoading } = useQuery({
    queryKey: ["investments", "portfolio"],
    queryFn: finosApi.portfolio,
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-36 rounded-xl bg-container shadow-border-xs animate-pulse finos-skeleton" />
        <div className="h-72 rounded-xl bg-container shadow-border-xs animate-pulse finos-skeleton" />
      </div>
    );
  }

  if (!portfolio) return null;

  const isPositive = portfolio.total_pnl >= 0;
  const holdings = portfolio.holdings.filter(
    (h) => typeFilter === "all" || h.holding_type === typeFilter
  );

  return (
    <div className="space-y-6 finos-page-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-medium tracking-tight">Portfolio</h1>
          <p className="text-sm text-secondary">
            Stocks, mutual funds, ETFs, NPS, EPF, PPF, and gold
          </p>
        </div>
        {portfolio.last_synced_at && (
          <span className="text-xs text-subdued">
            Last synced {formatDate(portfolio.last_synced_at)}
          </span>
        )}
      </div>

      {/* Summary Cards */}
      <InsetWell className="grid grid-cols-1 sm:grid-cols-3 gap-1">
        <InsetCard className="p-4">
          <div className="text-xs text-secondary">Current Value</div>
          <div className="mt-1 text-2xl font-medium tabular-nums" data-privacy>
            {formatCurrency(portfolio.total_current)}
          </div>
        </InsetCard>
        <InsetCard className="p-4">
          <div className="text-xs text-secondary">Total Invested</div>
          <div className="mt-1 text-2xl font-medium tabular-nums" data-privacy>
            {formatCurrency(portfolio.total_invested)}
          </div>
        </InsetCard>
        <InsetCard className="p-4">
          <div className="text-xs text-secondary">Total Return</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              className={cn(
                "text-2xl font-medium tabular-nums",
                isPositive ? "text-success" : "text-destructive"
              )}
              data-privacy
            >
              {formatCurrency(portfolio.total_pnl, "INR", { showSign: true })}
            </span>
            <Badge variant={isPositive ? "success" : "destructive"}>
              {formatPercent(portfolio.total_pnl_pct)}
            </Badge>
          </div>
        </InsetCard>
      </InsetWell>

      {/* Asset Type Filter */}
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

      {/* Holdings Table */}
      <Card className="overflow-hidden">
        <div className="hidden md:grid grid-cols-12 gap-3 px-4 py-2.5 bg-container-inset text-[11px] font-medium uppercase tracking-wider text-secondary">
          <div className="col-span-4">Holding</div>
          <div className="col-span-2">Type / Broker</div>
          <div className="col-span-2 text-right">Qty / Avg</div>
          <div className="col-span-2 text-right">Invested</div>
          <div className="col-span-2 text-right">Current & P&L</div>
        </div>

        <div className="divide-y divide-divider">
          {holdings.length === 0 ? (
            <div className="py-10 text-center text-xs text-secondary">
              No holdings in this category.
            </div>
          ) : (
            holdings.map((h) => {
              const pnl = h.pnl ?? 0;
              const pnlPct = h.pnl_pct ?? 0;
              return (
                <div
                  key={h.id}
                  className="grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-3 px-4 py-3 items-center text-xs hover:bg-container-hover transition-colors"
                >
                  <div className="md:col-span-4 min-w-0">
                    <div className="font-medium text-primary truncate">
                      {h.trading_symbol || h.nickname}
                    </div>
                    {h.trading_symbol && (
                      <div className="text-[11px] text-subdued truncate">{h.nickname}</div>
                    )}
                  </div>
                  <div className="md:col-span-2 text-secondary truncate">
                    {formatHoldingType(h.holding_type)}
                    {h.broker ? ` · ${h.broker}` : ""}
                  </div>
                  <div className="md:col-span-2 md:text-right tabular-nums text-secondary">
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
                        "text-[11px] tabular-nums",
                        pnl >= 0 ? "text-success" : "text-destructive"
                      )}
                    >
                      {formatCurrency(pnl, "INR", { showSign: true, compact: true })} (
                      {formatPercent(pnlPct)})
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Card>
    </div>
  );
}
