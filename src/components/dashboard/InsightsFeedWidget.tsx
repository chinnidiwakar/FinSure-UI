import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, Receipt, Check } from "lucide-react";
import { finosApi } from "@/api/client";
import type { InsightRead } from "@/api/types";
import { CollapsibleCard, SureWellTable } from "@/components/ds/Card";
import { Badge } from "@/components/ds/Badge";
import { Button, buttonClassName } from "@/components/ds/Button";
import { useDashboardWidgetChrome } from "@/components/dashboard/DashboardWidgetContext";
import { useApp } from "@/context/AppContext";
import { formatMonthKey } from "@/lib/format";
import { maskInsightCopy } from "@/lib/privacy";

function insightHref(insight: InsightRead): string {
  if (insight.insight_type === "needs_review") return "/transactions?needs_review=true";
  if (insight.insight_type === "bills_due" || insight.insight_type === "bill_not_covered") return "/bills";
  if (insight.insight_type === "unmapped_accounts") return "/settings";
  if (insight.insight_type === "budget_at_risk") return "/spend";
  return "/reports";
}

export function InsightsFeedWidget({ month }: { month: string }) {
  const queryClient = useQueryClient();
  const chrome = useDashboardWidgetChrome();
  const { privacyMode } = useApp();

  const { data: insights = [] } = useQuery({
    queryKey: ["insights"],
    queryFn: finosApi.insights,
    staleTime: 30_000,
  });

  const confirmAllMut = useMutation({
    mutationFn: () => finosApi.spendConfirmAll(month),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["spend"] });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["insights"] });
    },
  });

  const ackMut = useMutation({
    mutationFn: (id: string) => finosApi.ackInsight(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["insights"] }),
  });

  const insightsCount = insights.length;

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
          All clear for {formatMonthKey(month)} — no tracking insights right now.
        </p>
      ) : (
        <SureWellTable
          header={
            <div className="flex items-center gap-2">
              <span>New · {insightsCount}</span>
            </div>
          }
        >
          {insights.map((insight) => (
            <div key={insight.id} className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-7 h-7 rounded-full bg-warning/10 text-warning flex items-center justify-center shrink-0">
                  {insight.insight_type === "bills_due" || insight.insight_type === "bill_not_covered" ? (
                    <Receipt className="w-4 h-4" />
                  ) : insight.insight_type === "unmapped_accounts" ? (
                    <AlertCircle className="w-4 h-4" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-bodySm font-medium text-primary" data-privacy>
                    {maskInsightCopy(insight.title, privacyMode)}
                  </div>
                  <div className="text-xs text-secondary line-clamp-2" data-privacy>
                    {maskInsightCopy(insight.body, privacyMode)}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Link
                  to={insightHref(insight)}
                  className={buttonClassName({ variant: "ghost", size: "sm" })}
                >
                  Open
                </Link>
                {insight.insight_type === "needs_review" && (
                  <Button
                    size="sm"
                    disabled={confirmAllMut.isPending}
                    onClick={() => confirmAllMut.mutate()}
                  >
                    <Check className="w-3.5 h-3.5" />
                    {confirmAllMut.isPending ? "Confirming..." : "Confirm all"}
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={ackMut.isPending}
                  onClick={() => ackMut.mutate(insight.id)}
                >
                  Ack
                </Button>
                {insight.priority === "high" ? (
                  <Badge variant="warning">High</Badge>
                ) : (
                  <Badge variant="warning" className="invisible" aria-hidden>High</Badge>
                )}
              </div>
            </div>
          ))}
        </SureWellTable>
      )}
    </CollapsibleCard>
  );
}
