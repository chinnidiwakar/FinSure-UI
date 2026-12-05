import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { finosApi } from "@/api/client";
import { CollapsibleCard, PastelAvatar, SureWellTable } from "@/components/ds/Card";
import { formatCurrency, formatMonthKey, formatPercent, toNumber } from "@/lib/format";
import { cn } from "@/lib/cn";

export function TopMerchantsWidget({ month }: { month: string }) {
  const { data: summary } = useQuery({
    queryKey: ["spend", "summary", month],
    queryFn: () => finosApi.spendSummary(month),
    staleTime: 30_000,
  });

  const { data: merchants = [], isLoading } = useQuery({
    queryKey: ["spend", "breakdown", month, "merchant"],
    queryFn: () => finosApi.spendBreakdown({ month, group_by: "merchant", limit: 7 }),
    staleTime: 30_000,
  });

  const totalSpend = Math.abs(toNumber(summary?.total_spend ?? 0));
  const prevSpend = Math.abs(toNumber(summary?.prev_total_spend ?? 0));
  const deltaPct =
    prevSpend > 0 ? ((totalSpend - prevSpend) / prevSpend) * 100 : null;

  return (
    <CollapsibleCard
      title="Spending & Top Merchants"
      action={
        <Link
          to="/reports"
          className="text-xs font-medium text-secondary hover:text-primary transition-colors"
        >
          {formatMonthKey(month)}
        </Link>
      }
    >
      <div className="space-y-4">
        <div>
          <div
            className="text-[28px] leading-tight font-semibold tracking-tight tabular-nums"
            data-privacy
          >
            {formatCurrency(totalSpend)}
          </div>
          {deltaPct !== null && (
            <div className="mt-1 text-xs">
              <span
                className={cn(
                  "font-medium tabular-nums",
                  deltaPct <= 0 ? "text-success" : "text-destructive"
                )}
              >
                {formatPercent(deltaPct)}
              </span>{" "}
              <span className="text-secondary">vs last month</span>
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="h-48 rounded-xl bg-container-inset animate-pulse" />
        ) : merchants.length === 0 ? (
          <div className="h-40 rounded-xl bg-container-inset flex items-center justify-center text-xs text-secondary">
            No merchant breakdown for {formatMonthKey(month)}
          </div>
        ) : (
          <SureWellTable
            header={
              <div className="grid grid-cols-12 items-center">
                <span className="col-span-7">Merchant · {merchants.length}</span>
                <span className="col-span-2 text-right">Txns</span>
                <span className="col-span-3 text-right">Spent</span>
              </div>
            }
          >
            {merchants.map((m) => {
              const label = m.label || "Unknown";
              const amt = Math.abs(toNumber(m.total));
              return (
                <Link
                  key={label}
                  to={`/transactions?search=${encodeURIComponent(label)}`}
                  className="grid grid-cols-12 items-center px-3.5 py-2.5 text-[13px] hover:bg-container-hover transition-colors"
                >
                  <div className="col-span-7 flex items-center gap-2.5 min-w-0">
                    <PastelAvatar label={label} size="sm" />
                    <span className="font-medium text-primary truncate">{label}</span>
                  </div>
                  <div className="col-span-2 text-right text-xs text-subdued tabular-nums">
                    {m.txn_count ?? "—"}
                  </div>
                  <div className="col-span-3 text-right font-medium tabular-nums text-destructive" data-privacy>
                    {formatCurrency(amt)}
                  </div>
                </Link>
              );
            })}
          </SureWellTable>
        )}
      </div>
    </CollapsibleCard>
  );
}
