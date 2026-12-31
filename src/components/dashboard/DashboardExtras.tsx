import { Link } from "react-router-dom";
import { AlertTriangle, Sparkles, CheckCircle2, ArrowRight, CalendarClock } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { finosApi } from "@/api/client";
import { Card } from "@/components/ds/Card";
import { formatCurrency, formatDate, formatMonthKey, currentMonthKey } from "@/lib/format";
import { cn } from "@/lib/cn";

export function ConnectionBanner() {
  const { data } = useQuery({
    queryKey: ["connections"],
    queryFn: finosApi.connections,
  });
  const { data: mfcentral } = useQuery({
    queryKey: ["connectors", "mfcentral"],
    queryFn: finosApi.mfcentralStatus,
  });

  const issues: { label: string; message: string }[] = [];
  for (const p of data?.providers ?? []) {
    for (const c of p.connections) {
      if (c.status === "error") {
        issues.push({
          label: p.display_name || p.key,
          message: c.last_error ?? "Needs to be reconnected.",
        });
      }
    }
  }
  if (mfcentral?.configured && !mfcentral.token_connected) {
    issues.push({ label: "MFCentral", message: "Session expired — reconnect." });
  }

  if (issues.length === 0) return null;

  return (
    <Link
      to="/settings?tab=connections"
      className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning/[0.07] px-3.5 py-2.5 text-sm text-warning hover:bg-warning/10 transition-colors"
    >
      <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
      <div>
        <p className="font-medium">
          {issues.length === 1
            ? "A connection needs attention"
            : `${issues.length} connections need attention`}
        </p>
        <p className="text-mini mt-0.5 text-warning/90">
          {issues.map((i) => `${i.label}: ${i.message}`).join(" · ")}
        </p>
      </div>
    </Link>
  );
}

export function OnboardingChecklist({ isNewUser }: { isNewUser: boolean }) {
  const { data: connections } = useQuery({
    queryKey: ["connections"],
    queryFn: finosApi.connections,
    enabled: isNewUser,
  });

  if (!isNewUser) return null;

  const gmailConnected = (connections?.providers ?? []).some(
    (p) => p.key === "google" && p.connections.length > 0
  );

  const steps = [
    {
      href: "/settings?tab=connections",
      title: "Connect Gmail",
      blurb: "Auto-import bank alerts and statement emails — the fastest path to a synced ledger.",
      cta: "Connect",
      done: gmailConnected,
    },
    {
      href: "/settings?tab=ingest",
      title: "Set up the SMS webhook",
      blurb: "Point your SMS forwarder at FinSure for instant transaction capture.",
      cta: "Get key",
      done: false,
    },
    {
      href: "/settings?tab=ingest",
      title: "Upload a statement",
      blurb: "Backfill history from a bank or card statement (PDF/CSV/XLSX).",
      cta: "Upload",
      done: false,
    },
  ];

  return (
    <Card className="p-5 space-y-3">
      <div className="flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-primary" />
        <h2 className="text-sm font-medium">Welcome — let&apos;s get your data in</h2>
      </div>
      <p className="text-xs text-secondary -mt-2">
        Pick any one to start. Your dashboard fills in automatically once data flows.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        {steps.map((s) => (
          <Link
            key={s.title}
            to={s.href}
            className="group flex flex-col gap-1.5 rounded-xl border border-border-subdued p-4 hover:border-primary/40 hover:bg-container-hover transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">{s.title}</span>
              {s.done && <CheckCircle2 className="w-4 h-4 text-success" />}
            </div>
            <p className="text-mini text-secondary flex-1">{s.blurb}</p>
            <span className="text-mini font-medium text-info inline-flex items-center gap-1 mt-1">
              {s.done ? "Manage" : s.cta}
              <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
            </span>
          </Link>
        ))}
      </div>
    </Card>
  );
}

export function UpcomingBillsCard() {
  const { data: bills = [] } = useQuery({
    queryKey: ["bills"],
    queryFn: () => finosApi.bills(),
  });

  const open = bills
    .filter((b) => b.display_status !== "paid" && b.display_status !== "dismissed")
    .sort((a, b) => a.days_until_due - b.days_until_due)
    .slice(0, 6);

  if (open.length === 0) return null;

  return (
    <Card className="p-0 overflow-hidden">
      <div className="flex items-center justify-between px-5 py-3 border-b border-divider">
        <span className="text-sm font-medium flex items-center gap-2">
          <CalendarClock className="w-4 h-4" /> Upcoming &amp; Overdue
        </span>
        <Link to="/bills" className="text-mini text-info finos-link">
          View all →
        </Link>
      </div>
      <div className="divide-y divide-divider">
        {open.map((b) => {
          const overdue = b.display_status === "overdue";
          const dueSoon = b.display_status === "due_soon";
          const when =
            b.days_until_due < 0
              ? `${Math.abs(b.days_until_due)}d overdue`
              : b.days_until_due === 0
                ? "due today"
                : b.days_until_due === 1
                  ? "due tomorrow"
                  : `in ${b.days_until_due}d`;
          return (
            <Link
              key={b.id}
              to={`/bills?bill_id=${b.id}`}
              className="flex items-center justify-between gap-3 px-5 py-2.5 hover:bg-container-hover transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0">
                {overdue && <AlertTriangle className="w-3.5 h-3.5 text-destructive shrink-0" />}
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{b.biller}</p>
                  <p
                    className={cn(
                      "text-mini",
                      overdue
                        ? "text-destructive"
                        : dueSoon
                          ? "text-warning"
                          : "text-secondary"
                    )}
                  >
                    {formatDate(b.due_date, "short")} · {when}
                  </p>
                </div>
              </div>
              <span className="money text-sm font-semibold shrink-0" data-privacy>
                {formatCurrency(b.amount_due)}
              </span>
            </Link>
          );
        })}
      </div>
    </Card>
  );
}

export function DashboardKpis({
  summary,
  month,
}: {
  summary: {
    total_transactions: number;
    accounts: Array<{ is_asset: boolean }>;
    net_worth: string | number;
  };
  month: string;
}) {
  const { data: spend } = useQuery({
    queryKey: ["spend", "summary", month],
    queryFn: () => finosApi.spendSummary(month),
  });

  const assets = summary.accounts.filter((a) => a.is_asset).length;
  const liabilities = summary.accounts.length - assets;
  const spendTotal = spend ? Number(spend.total_spend) : null;
  const prev = spend ? Number(spend.prev_total_spend) : 0;
  const change = spendTotal !== null && prev > 0 ? ((spendTotal - prev) / prev) * 100 : null;
  const monthLabel = formatMonthKey(month);
  const isCurrent = month === currentMonthKey();

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <Card className="finos-kpi-card p-4">
        <p className="text-mini font-medium text-secondary">
          {isCurrent ? "Spent this month" : `Spent in ${monthLabel}`}
        </p>
        <p className="money finos-kpi-amount leading-tight font-semibold mt-1 text-destructive" data-privacy>
          {spendTotal !== null ? formatCurrency(spendTotal) : "—"}
        </p>
        {change !== null && (
          <p className={cn("text-micro mt-0.5", change > 0 ? "text-destructive" : "text-success")}>
            {change > 0 ? "▲" : "▼"} {Math.abs(change).toFixed(1)}% vs prior month
          </p>
        )}
      </Card>
      <Card className="finos-kpi-card p-4">
        <p className="text-mini font-medium text-secondary">Net worth</p>
        <p className="money finos-kpi-amount leading-tight font-semibold mt-1" data-privacy>
          {formatCurrency(summary.net_worth)}
        </p>
        <p className="text-micro text-subdued mt-0.5">Assets − liabilities</p>
      </Card>
      <Card className="finos-kpi-card p-4">
        <p className="text-mini font-medium text-secondary">Accounts</p>
        <p className="money finos-kpi-amount leading-tight font-semibold mt-1">
          {summary.accounts.length}
        </p>
        <p className="text-micro text-subdued mt-0.5">
          {assets} assets · {liabilities} liabilities
        </p>
      </Card>
      <Card className="finos-kpi-card p-4">
        <p className="text-mini font-medium text-secondary">Transactions</p>
        <p className="money finos-kpi-amount leading-tight font-semibold mt-1">
          {summary.total_transactions.toLocaleString("en-IN")}
        </p>
        <p className="text-micro text-subdued mt-0.5">Imported all time</p>
      </Card>
    </div>
  );
}
