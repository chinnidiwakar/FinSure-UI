import { useState } from "react";
import { ArrowUpDown, ArrowDownUp, CheckCircle2, X } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { finosApi } from "@/api/client";
import type { TransactionRead } from "@/api/types";
import { Card, SureWellTable } from "@/components/ds/Card";
import { CategorySelect } from "@/components/ds/CategorySelect";
import { ConfidenceIcon } from "@/components/ds/ConfidenceIcon";
import { TxnAmount } from "@/components/ds/TxnAmount";
import { ScrollHint } from "@/components/ds/EmptyState";
import { useToast } from "@/components/ds/Toast";
import { displayMerchant, effectiveCategory } from "@/api/adapters";
import { formatCurrency, formatDate, toNumber } from "@/lib/format";
import { cn } from "@/lib/cn";

type SortMode = "date" | "amount";

const REVIEW_KEY = "__review__";

export function SpendDrilldown({
  month,
  selected,
  reviewCount,
  onClose,
}: {
  month: string;
  selected: string | null;
  reviewCount: number;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [sort, setSort] = useState<SortMode>("date");
  const isReview = selected === REVIEW_KEY;

  const { data: categories = [] } = useQuery({
    queryKey: ["categories", "standard"],
    queryFn: finosApi.standardCategories,
  });

  const { data, isLoading } = useQuery({
    queryKey: ["spend", "txns", month, selected, sort],
    queryFn: () =>
      finosApi.spendTransactions({
        month,
        category: isReview ? undefined : selected ?? undefined,
        review: isReview || undefined,
        sort,
        page_size: 100,
      }),
    enabled: selected !== null,
  });

  const { data: subcats = [] } = useQuery({
    queryKey: ["spend", "subcats", month, selected],
    queryFn: () =>
      finosApi.spendBreakdown({
        month,
        group_by: "subcategory",
        category: selected!,
        limit: 10,
      }),
    enabled: selected !== null && !isReview,
  });

  const catMut = useMutation({
    mutationFn: ({ id, category }: { id: string; category: string }) =>
      finosApi.updateTransactionCategory(id, category),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["spend"] });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
    },
  });

  const confirmMut = useMutation({
    mutationFn: () => finosApi.spendConfirmAll(month),
    onSuccess: (res) => {
      toast(`Confirmed ${res.confirmed} transaction${res.confirmed === 1 ? "" : "s"}`, "success");
      queryClient.invalidateQueries({ queryKey: ["spend"] });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
    },
    onError: (err: Error) => toast(err.message || "Could not confirm", "error"),
  });

  const items = data?.items ?? [];
  const totalCount = data?.total ?? 0;
  const meaningfulSubcats = subcats.filter(
    (s) => s.label !== "Other" && toNumber(s.total) > 0
  );
  const canConfirm = items.some((t) => t.category && !t.user_category);

  const title = isReview
    ? `Needs Review (${reviewCount})`
    : selected
      ? totalCount > items.length
        ? `${selected} — showing ${items.length} of ${totalCount}`
        : `${selected} — ${items.length} transactions`
      : "Select a category to drill down";

  return (
    <Card className="min-h-[400px] p-0 flex flex-col">
      <div className="flex items-center justify-between gap-2 px-5 py-3 border-b border-divider">
        <h2 className="text-sm font-medium truncate">{title}</h2>
        <div className="flex items-center gap-2 shrink-0">
          {selected && !isReview && items.length > 0 && (
            <button
              type="button"
              onClick={() => setSort((s) => (s === "date" ? "amount" : "date"))}
              className="inline-flex items-center gap-1 text-mini px-2 py-1 rounded-lg border border-border-secondary text-secondary hover:text-primary"
              title={sort === "date" ? "Sort by amount" : "Sort by date"}
            >
              {sort === "date" ? (
                <>
                  <ArrowUpDown className="w-3 h-3" /> By amount
                </>
              ) : (
                <>
                  <ArrowDownUp className="w-3 h-3" /> By date
                </>
              )}
            </button>
          )}
          {isReview && canConfirm && (
            <button
              type="button"
              onClick={() => confirmMut.mutate()}
              disabled={confirmMut.isPending}
              className="inline-flex items-center gap-1 text-mini px-2.5 py-1 rounded-lg border border-success/30 bg-success/10 text-success font-medium hover:bg-success/15 disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {confirmMut.isPending ? "Confirming…" : "Confirm All"}
            </button>
          )}
          {selected && (
            <button
              type="button"
              onClick={onClose}
              className="text-secondary hover:text-primary"
              aria-label="Close drill-down"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1">
        {!selected ? (
          <div className="flex flex-col items-center justify-center h-64 gap-1 text-center px-6">
            <p className="text-sm text-secondary">
              Click a category to see its transactions.
            </p>
            {reviewCount > 0 && (
              <p className="text-xs text-warning">
                Or open the Review tab to fix {reviewCount} unchecked transactions.
              </p>
            )}
          </div>
        ) : isLoading ? (
          <div className="space-y-2 p-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-9 rounded-lg bg-container-inset finos-skeleton" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="py-12 text-center text-xs text-secondary">
            No transactions found.
          </div>
        ) : (
          <>
            {meaningfulSubcats.length > 1 && (
              <div className="flex flex-wrap gap-1.5 px-4 py-2 border-b border-divider bg-container-inset">
                {meaningfulSubcats.map((s) => (
                  <span
                    key={s.label}
                    className="inline-flex items-center gap-1 text-mini bg-container border border-border-subdued rounded-md px-2 py-0.5"
                  >
                    <span className="font-medium">{s.label}</span>
                    <span className="text-secondary" data-privacy>
                      {formatCurrency(s.total)}
                    </span>
                  </span>
                ))}
              </div>
            )}
            <ScrollHint className="pt-2 px-3" />
            <div className="max-h-[520px] overflow-y-auto">
              <SureWellTable>
                {items.map((t: TransactionRead) => {
                  const amt = toNumber(t.amount);
                  const cat = effectiveCategory(t);
                  return (
                    <div
                      key={t.id}
                      className="grid grid-cols-12 gap-2 px-3 py-2 items-center text-xs"
                    >
                      <span className="col-span-2 text-subdued whitespace-nowrap">
                        {formatDate(t.txn_date, "short")}
                      </span>
                      <span className="col-span-5 min-w-0 truncate" title={t.description_raw}>
                        {displayMerchant(t)}
                      </span>
                      <span className="col-span-3">
                        <div className="flex items-center gap-1.5">
                          <ConfidenceIcon
                            userSet={!!t.user_category}
                            autoSet={!!t.category && !t.user_category}
                          />
                          <CategorySelect
                            variant="pill"
                            value={cat}
                            options={categories}
                            onChange={(next) =>
                              catMut.mutate({ id: t.id, category: next })
                            }
                          />
                        </div>
                      </span>
                      <span
                        className={cn(
                          "col-span-2 text-right font-medium tabular-nums",
                          amt < 0 ? "text-destructive" : "text-success"
                        )}
                        data-privacy
                      >
                        <TxnAmount
                          amount={amt}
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
            </div>
          </>
        )}
      </div>
    </Card>
  );
}

export { REVIEW_KEY };
