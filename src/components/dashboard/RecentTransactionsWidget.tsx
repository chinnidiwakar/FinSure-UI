import { Link } from "react-router-dom";
import type { TransactionRead } from "@/api/types";
import { displayMerchant, effectiveCategory } from "@/api/adapters";
import { BrandAvatar, CollapsibleCard, SureWellTable } from "@/components/ds/Card";
import { CategoryIcon } from "@/components/ds/CategoryIcon";
import { TxnAmount } from "@/components/ds/TxnAmount";
import { useDashboardWidgetChrome } from "@/components/dashboard/DashboardWidgetContext";
import { formatDate, toNumber } from "@/lib/format";
import { cn } from "@/lib/cn";

export function RecentTransactionsWidget({
  transactions,
}: {
  transactions: TransactionRead[];
}) {
  const chrome = useDashboardWidgetChrome();
  return (
    <CollapsibleCard
      title="Recent Activity"
      open={chrome.open}
      onOpenChange={chrome.onOpenChange}
      controls={chrome.controls}
      action={
        <Link
          to="/transactions"
          className="text-xs font-medium text-secondary hover:text-primary transition-colors finos-link"
        >
          View all
        </Link>
      }
    >
      <SureWellTable
        header={
          <div className="grid grid-cols-12 items-center">
            <span className="col-span-6">Transaction</span>
            <span className="col-span-3">Category</span>
            <span className="col-span-3 text-right">Amount</span>
          </div>
        }
      >
        {transactions.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-secondary">
            No transactions recorded yet
          </div>
        ) : (
          transactions.slice(0, 8).map((txn) => {
            const amt = toNumber(txn.amount);
            const isInflow = amt > 0;
            const cat = effectiveCategory(txn);
            const merchant = displayMerchant(txn);
            return (
              <Link
                key={txn.id}
                to={`/transactions?search=${encodeURIComponent(merchant)}`}
                className="grid grid-cols-12 items-center px-3.5 py-2.5 text-bodySm hover:bg-container-hover transition-colors"
              >
                <div className="col-span-6 flex items-center gap-2.5 min-w-0">
                  <BrandAvatar label={merchant} category={cat} size="sm" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium text-primary truncate">{merchant}</span>
                      {txn.needs_review && (
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-warning shrink-0"
                          title="Needs review"
                        />
                      )}
                    </div>
                    <div className="text-mini text-subdued">
                      {formatDate(txn.txn_date, "short")}
                    </div>
                  </div>
                </div>
                <div className="col-span-3 min-w-0">
                  <span className="inline-flex items-center gap-1.5 max-w-full">
                    <CategoryIcon category={cat} size="sm" />
                    <span className="truncate text-mini font-medium text-secondary">{cat}</span>
                  </span>
                </div>
                <div
                  className={cn(
                    "col-span-3 text-right font-medium tabular-nums",
                    isInflow ? "text-success" : "text-destructive"
                  )}
                  data-privacy
                >
                  <TxnAmount
                    amount={amt}
                    fxCurrency={txn.fx_currency}
                    fxAmount={txn.fx_amount}
                    fxInrAmount={txn.fx_inr_amount}
                    showSign={isInflow}
                  />
                </div>
              </Link>
            );
          })
        )}
      </SureWellTable>
    </CollapsibleCard>
  );
}
