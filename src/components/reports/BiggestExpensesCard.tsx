import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { finosApi } from "@/api/client";
import { displayMerchant } from "@/api/adapters";
import { Card, SureWellTable } from "@/components/ds/Card";
import { TxnAmount } from "@/components/ds/TxnAmount";
import { formatDate, formatMonthKey, toNumber } from "@/lib/format";

export function BiggestExpensesCard({ month }: { month: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["spend", "transactions", month, "biggest"],
    queryFn: () =>
      finosApi.spendTransactions({
        month,
        txn_type_filter: "expense",
        sort: "amount",
        page_size: 10,
      }),
    staleTime: 60_000,
  });

  const items = data?.items ?? [];

  return (
    <Card className="p-5 space-y-3 finos-print-block">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-medium">Biggest expenses</h2>
          <p className="text-xs text-secondary mt-0.5">
            Ten largest outflows in {formatMonthKey(month)}
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="h-32 rounded-xl bg-container-inset finos-skeleton" />
      ) : items.length === 0 ? (
        <div className="rounded-xl bg-container-inset px-3 py-6 text-center text-xs text-secondary">
          No expenses recorded for {formatMonthKey(month)}.
        </div>
      ) : (
        <SureWellTable
          header={
            <div className="grid grid-cols-12 items-center">
              <span className="col-span-2">Date</span>
              <span className="col-span-5">Merchant</span>
              <span className="col-span-2">Category</span>
              <span className="col-span-3 text-right">Amount</span>
            </div>
          }
        >
          {items.map((t) => {
            const amount = toNumber(t.amount);
            return (
              <Link
                key={t.id}
                to={`/transactions?txn_id=${encodeURIComponent(t.id)}`}
                className="grid grid-cols-12 items-center px-3.5 py-2 text-bodySm hover:bg-container-hover transition-colors"
              >
                <span className="col-span-2 text-xs text-subdued tabular-nums">
                  {formatDate(t.txn_date, "short")}
                </span>
                <span className="col-span-5 truncate font-medium text-primary">
                  {displayMerchant(t)}
                </span>
                <span className="col-span-2 truncate text-xs text-secondary">
                  {t.user_category || t.category || "Uncategorized"}
                </span>
                <span
                  className="col-span-3 text-right font-medium tabular-nums"
                  style={{ color: amount < 0 ? "var(--color-destructive)" : "var(--color-success)" }}
                  data-privacy
                >
                  <TxnAmount
                    amount={t.amount}
                    fxCurrency={t.fx_currency}
                    fxAmount={t.fx_amount}
                    fxInrAmount={t.fx_inr_amount}
                    showSign={amount > 0}
                  />
                </span>
              </Link>
            );
          })}
        </SureWellTable>
      )}
    </Card>
  );
}
