import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, Receipt, Check } from "lucide-react";
import { finosApi } from "@/api/client";
import { CollapsibleCard, SureWellTable } from "@/components/ds/Card";
import { Badge } from "@/components/ds/Badge";
import { useDashboardWidgetChrome } from "@/components/dashboard/DashboardWidgetContext";
import { formatCurrency, formatDate, formatMonthKey } from "@/lib/format";

export function InsightsFeedWidget({ month }: { month: string }) {
  const queryClient = useQueryClient();
  const chrome = useDashboardWidgetChrome();

  const { data: spend } = useQuery({
    queryKey: ["spend", "summary", month],
    queryFn: () => finosApi.spendSummary(month),
    staleTime: 30_000,
  });

  const { data: bills = [] } = useQuery({
    queryKey: ["bills"],
    queryFn: () => finosApi.bills(),
    staleTime: 30_000,
  });

  const { data: unknownAccounts = [] } = useQuery({
    queryKey: ["ingest", "unknown-accounts"],
    queryFn: finosApi.unknownAccounts,
    staleTime: 60_000,
  });

  const confirmAllMut = useMutation({
    mutationFn: () => finosApi.spendConfirmAll(month),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["spend"] });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const dueBills = bills.filter(
    (b) => b.display_status === "overdue" || b.display_status === "due_soon"
  );
  const needsReviewCount = spend?.review_count ?? 0;

  const insightsCount =
    (needsReviewCount > 0 ? 1 : 0) +
    (dueBills.length > 0 ? 1 : 0) +
    (unknownAccounts.length > 0 ? 1 : 0);

  return (
    <CollapsibleCard
      title="Insights & Pulse"
      open={chrome.open}
      onOpenChange={chrome.onOpenChange}
      controls={chrome.controls}
      action={
        <Link
          to="/bills"
          className="text-xs font-medium text-secondary hover:text-primary transition-colors finos-link"
        >
          View all
        </Link>
      }
    >
      {insightsCount === 0 ? (
        <p className="rounded-xl border border-border-subdued bg-container-inset px-4 py-5 text-xs text-secondary">
          All clear for {formatMonthKey(month)} — no bills due, reviews pending, or unmapped accounts.
        </p>
      ) : (
      <SureWellTable
        header={
          <div className="flex items-center gap-2">
            <span>New · {insightsCount}</span>
          </div>
        }
      >
        {needsReviewCount > 0 && (
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-7 h-7 rounded-full bg-warning/10 text-warning flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-bodySm font-medium text-primary truncate">
                  {needsReviewCount} transaction{needsReviewCount === 1 ? " needs" : "s need"} category review
                </div>
                <div className="text-xs text-secondary truncate">
                  For {formatMonthKey(month)}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                to="/transactions?needs_review=true"
                className="text-xs font-medium text-secondary hover:text-primary px-2.5 py-1.5 rounded-lg hover:bg-surface-hover"
              >
                Review
              </Link>
              <button
                type="button"
                disabled={confirmAllMut.isPending}
                onClick={() => confirmAllMut.mutate()}
                className="inline-flex items-center gap-1 text-xs font-medium bg-primary text-inverse px-3 py-1.5 rounded-lg hover:opacity-90 disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5" />
                {confirmAllMut.isPending ? "Confirming..." : "Confirm all"}
              </button>
            </div>
          </div>
        )}

        {dueBills.length > 0 && (
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-7 h-7 rounded-full bg-destructive/10 text-destructive flex items-center justify-center shrink-0">
                <Receipt className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-bodySm font-medium text-primary truncate">
                  {dueBills.length} bill{dueBills.length > 1 ? "s" : ""} due soon or overdue
                </div>
                <div className="text-xs text-secondary truncate">
                  Next: {dueBills[0].biller} · Due {formatDate(dueBills[0].due_date, "short")}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <span className="text-bodySm font-medium tabular-nums text-destructive" data-privacy>
                {formatCurrency(dueBills[0].amount_due)}
              </span>
              <Link
                to="/bills"
                className="text-xs font-medium text-secondary hover:text-primary px-2.5 py-1.5 rounded-lg hover:bg-surface-hover"
              >
                Manage
              </Link>
            </div>
          </div>
        )}

        {unknownAccounts.length > 0 && (
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-7 h-7 rounded-full bg-info/10 text-info flex items-center justify-center shrink-0">
                <AlertCircle className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-bodySm font-medium text-primary truncate">
                  {unknownAccounts.length} unmapped SMS/statement account
                  {unknownAccounts.length > 1 ? "s" : ""} detected
                </div>
                <div className="text-xs text-secondary truncate">
                  Link them in Settings to include all transactions
                </div>
              </div>
            </div>
            <Badge variant="info">Action</Badge>
          </div>
        )}
      </SureWellTable>
      )}
    </CollapsibleCard>
  );
}
