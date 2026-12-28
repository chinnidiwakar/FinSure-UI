import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { finosApi } from "@/api/client";
import { formatHoldingType } from "@/api/adapters";
import { CollapsibleCard, PastelAvatar, SureWellTable } from "@/components/ds/Card";
import { useDashboardWidgetChrome } from "@/components/dashboard/DashboardWidgetContext";
import { formatCurrency, formatPercent } from "@/lib/format";
import { cn } from "@/lib/cn";

export function InvestmentSummaryWidget() {
  const chrome = useDashboardWidgetChrome();
  const { data: portfolio, isLoading } = useQuery({
    queryKey: ["investments", "portfolio"],
    queryFn: finosApi.portfolio,
    staleTime: 60_000,
  });

  if (isLoading) {
    return (
      <CollapsibleCard
        title="Investments"
        open={chrome.open}
        onOpenChange={chrome.onOpenChange}
        controls={chrome.controls}
      >
        <div className="h-64 rounded-xl bg-container-inset finos-skeleton" />
      </CollapsibleCard>
    );
  }

  if (!portfolio) return null;

  const isPositive = portfolio.total_pnl >= 0;
  const topHoldings = [...portfolio.holdings]
    .sort((a, b) => (b.current_value ?? b.invested_value) - (a.current_value ?? a.invested_value))
    .slice(0, 5);

  return (
    <CollapsibleCard
      title="Investments"
      open={chrome.open}
      onOpenChange={chrome.onOpenChange}
      controls={chrome.controls}
      action={
        <Link
          to="/portfolio"
          className="text-xs font-medium text-secondary hover:text-primary transition-colors"
        >
          Full portfolio
        </Link>
      }
    >
      <div className="space-y-5">
        <div>
          <div
            className="text-display leading-tight font-semibold tracking-tight tabular-nums"
            data-privacy
          >
            {formatCurrency(portfolio.total_current)}
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs">
            <span className="text-secondary">Total Return:</span>
            <span
              className={cn(
                "font-medium tabular-nums",
                isPositive ? "text-success" : "text-destructive"
              )}
              data-privacy
            >
              {formatCurrency(portfolio.total_pnl, "INR", { showSign: true })} (
              {formatPercent(portfolio.total_pnl_pct)})
            </span>
          </div>
        </div>

        <SureWellTable
          header={
            <div className="grid grid-cols-12 items-center">
              <span className="col-span-5">Holding</span>
              <span className="col-span-2 text-right">Weight</span>
              <span className="col-span-3 text-right">Value</span>
              <span className="col-span-2 text-right">Return</span>
            </div>
          }
        >
          {topHoldings.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-secondary">
              No investment holdings synced yet
            </div>
          ) : (
            topHoldings.map((h) => {
              const val = h.current_value ?? h.invested_value;
              const weight =
                portfolio.total_current > 0 ? (val / portfolio.total_current) * 100 : 0;
              const pnlPct = h.pnl_pct ?? 0;
              const label = h.trading_symbol || h.nickname;
              return (
                <div
                  key={h.id}
                  className="grid grid-cols-12 items-center px-3.5 py-2.5 text-bodySm hover:bg-container-hover transition-colors"
                >
                  <div className="col-span-5 flex items-center gap-2.5 min-w-0">
                    <PastelAvatar label={label} size="sm" />
                    <div className="min-w-0">
                      <div className="font-medium text-primary truncate">{label}</div>
                      <div className="text-mini text-subdued truncate">
                        {formatHoldingType(h.holding_type)}
                      </div>
                    </div>
                  </div>
                  <div className="col-span-2 text-right text-xs text-secondary tabular-nums">
                    {weight.toFixed(1)}%
                  </div>
                  <div className="col-span-3 text-right font-medium tabular-nums" data-privacy>
                    {formatCurrency(val)}
                  </div>
                  <div
                    className={cn(
                      "col-span-2 text-right text-xs font-medium tabular-nums",
                      pnlPct >= 0 ? "text-success" : "text-destructive"
                    )}
                  >
                    {formatPercent(pnlPct)}
                  </div>
                </div>
              );
            })
          )}
        </SureWellTable>
      </div>
    </CollapsibleCard>
  );
}
