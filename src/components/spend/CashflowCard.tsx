import { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  CreditCard,
  Info,
  Loader2,
  Receipt,
  TrendingUp,
  ArrowLeftRight,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { finosApi } from "@/api/client";
import type { CashflowSummary } from "@/api/types";
import { Card, SureWellTable } from "@/components/ds/Card";
import { EmptyState } from "@/components/ds/EmptyState";
import { displayMerchant } from "@/api/adapters";
import { categoryColorAt } from "@/lib/categories";
import { TxnAmount } from "@/components/ds/TxnAmount";
import { cn } from "@/lib/cn";
import { formatCurrency, formatDate, toNumber } from "@/lib/format";

const ALLOCATION_META: Record<string, { color: string; icon: LucideIcon }> = {
  expense: { color: "var(--color-destructive)", icon: Receipt },
  investment: { color: "#0e9384", icon: TrendingUp },
  transfer: { color: "#0ea5e9", icon: ArrowLeftRight },
  cc_payment: { color: "#94a3b8", icon: CreditCard },
};

// Category buckets carry an index (`cat-0`, `cat-1`, …). Resolve them through
// the shared category ramp so the composition bar matches the category lists.
function allocationColor(type: string, fallbackIndex = 0): string {
  if (ALLOCATION_META[type]) return ALLOCATION_META[type].color;
  const m = /^cat-(\d+)$/.exec(type);
  return categoryColorAt(m ? Number(m[1]) : fallbackIndex);
}

// The API filters by raw txn_type; "expense" is a bucket, not a raw type.
const TYPE_TO_TXN_TYPE: Record<string, string> = {
  expense: "expense",
  investment: "investment",
  transfer: "transfer",
  cc_payment: "cc_payment",
};

export function CashflowCard({
  cashflow,
  month,
}: {
  cashflow: CashflowSummary;
  month: string;
}) {
  const totalOut = toNumber(cashflow.total_out);
  const totalIn = toNumber(cashflow.total_in);
  const [openType, setOpenType] = useState<string | null>(null);

  const drillQuery = useQuery({
    queryKey: ["spend", "drill", month, openType],
    queryFn: () =>
      finosApi.spendTransactions({
        month,
        txn_type_filter: TYPE_TO_TXN_TYPE[openType!] ?? openType!,
        sort: "amount",
        page_size: 50,
      }),
    enabled: openType !== null,
  });

  if (totalOut === 0) return null;

  const mergeByType = (items: CashflowSummary["items"]) => {
    const seen = new Map<string, CashflowSummary["items"][number]>();
    for (const item of items) {
      const existing = seen.get(item.type);
      if (existing) {
        existing.total = toNumber(existing.total) + toNumber(item.total);
        existing.txn_count = (existing.txn_count ?? 0) + (item.txn_count ?? 0);
        existing.pct = (existing.pct ?? 0) + (item.pct ?? 0);
      } else {
        seen.set(item.type, { ...item });
      }
    }
    return [...seen.values()];
  };

  const included = mergeByType(cashflow.items.filter((i) => !i.excluded_from_total));
  const excluded = mergeByType(cashflow.items.filter((i) => i.excluded_from_total));

  // Backend pct can be relative to a wider base; normalize so the stacked bar
  // always reads as a complete composition instead of a partial sliver.
  const includedSum = included.reduce((s, i) => s + (i.pct ?? 0), 0);
  const scale = includedSum > 0 ? 100 / includedSum : 0;
  const share = (item: CashflowSummary["items"][number]) => (item.pct ?? 0) * scale;

  return (
    <Card className="p-5 sm:p-6 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-medium">Where did the money go?</h2>
          <p className="text-xs text-secondary mt-0.5">
            All outflows · Income <span data-privacy><TxnAmount amount={totalIn} /></span>
          </p>
        </div>
        <span className="text-lg font-semibold tabular-nums shrink-0" data-privacy>
          <TxnAmount amount={totalOut} />
        </span>
      </div>

      {/* Stacked allocation bar */}
      <div className="flex h-3 rounded-full overflow-hidden gap-px">
        {included.map((item, idx) => (
          <div
            key={item.type}
            style={{
              width: `${share(item)}%`,
              backgroundColor: allocationColor(item.type, idx),
            }}
            title={`${item.label}: ${share(item).toFixed(0)}%`}
          />
        ))}
      </div>

      {/* Clickable rows with inline drill-down */}
      <div className="space-y-0.5">
        {included.map((item) => {
          const isOpen = openType === item.type;
          const rows = isOpen ? drillQuery.data?.items ?? [] : [];
          return (
            <div key={item.type}>
              <button
                type="button"
                onClick={() => setOpenType(isOpen ? null : item.type)}
                className={cn(
                  "w-full flex items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors",
                  isOpen ? "bg-container-inset" : "hover:bg-container-hover"
                )}
              >
                {(() => {
                  const meta = ALLOCATION_META[item.type];
                  const Icon: LucideIcon = meta?.icon ?? Receipt;
                  const color = allocationColor(item.type);
                  return (
                    <span
                      className="w-6 h-6 rounded-md flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${color}1f`, color }}
                    >
                      <Icon className="w-3.5 h-3.5" strokeWidth={2} />
                    </span>
                  );
                })()}
                <span className="text-sm flex-1">{item.label}</span>
                <span className="text-xs text-subdued tabular-nums">
                  {share(item).toFixed(0)}%
                </span>
                <span className="text-sm font-medium tabular-nums w-24 text-right" data-privacy>
                  {formatCurrency(item.total)}
                </span>
                {isOpen ? (
                  <ChevronDown className="w-3.5 h-3.5 text-subdued shrink-0" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-subdued/50 shrink-0" />
                )}
              </button>

              {isOpen && (
                <div className="ml-4 mt-1 mb-2">
                  {drillQuery.isLoading ? (
                    <div className="flex items-center justify-center gap-2 py-4 text-xs text-secondary">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading…
                    </div>
                  ) : rows.length === 0 ? (
                    <EmptyState title="No transactions" className="py-4" />
                  ) : (
                    <SureWellTable>
                      {rows.map((t) => {
                        const amt = toNumber(t.amount);
                        return (
                          <div
                            key={t.id}
                            className="flex items-center gap-3 px-3 py-1.5 text-xs"
                          >
                            <span className="text-subdued w-16 shrink-0">
                              {formatDate(t.txn_date, "short")}
                            </span>
                            <span className="truncate flex-1 text-primary">
                              {displayMerchant(t)}
                            </span>
                            <span
                              className={cn(
                                "tabular-nums font-medium shrink-0",
                                amt < 0 ? "text-destructive" : "text-success"
                              )}
                              data-privacy
                            >
                              <TxnAmount
                                amount={t.amount}
                                fxCurrency={t.fx_currency}
                                fxAmount={t.fx_amount}
                                fxInrAmount={t.fx_inr_amount}
                                showSign={amt > 0}
                              />
                            </span>
                          </div>
                        );
                      })}
                    </SureWellTable>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Net line */}
      <div className="flex items-center justify-between pt-2 border-t border-divider text-sm">
        <span className="text-secondary">Net (income − outflows)</span>
        <span
          className={cn(
            "font-semibold tabular-nums",
            totalIn - totalOut >= 0 ? "text-success" : "text-destructive"
          )}
          data-privacy
        >
          {formatCurrency(totalIn - totalOut, "INR", { showSign: true })}
        </span>
      </div>

      {/* CC settlement — settles card balance, not additive */}
      {excluded.map((item) => (
        <div key={item.type} className="flex items-center gap-2 text-secondary">
          <span className="w-6 h-6 rounded-md flex items-center justify-center shrink-0 border border-dashed border-border-primary text-subdued">
            <CreditCard className="w-3.5 h-3.5" strokeWidth={1.8} />
          </span>
          <span className="text-mini flex-1">
            {item.label} <span className="italic">(settles card balance, not additive)</span>
          </span>
          <span className="text-mini tabular-nums w-24 text-right" data-privacy>
            {formatCurrency(item.total)}
          </span>
        </div>
      ))}

      {cashflow.note && (
        <div className="flex items-start gap-1.5 text-mini text-secondary bg-container-inset rounded-lg px-2.5 py-1.5">
          <Info className="w-3 h-3 mt-0.5 shrink-0" />
          {cashflow.note}
        </div>
      )}
    </Card>
  );
}
