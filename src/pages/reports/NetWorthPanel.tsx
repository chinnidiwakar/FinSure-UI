import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Wallet, CreditCard, Landmark, Boxes } from "lucide-react";
import { finosApi } from "@/api/client";
import type { HoldingRead } from "@/api/types";
import { type PeriodOption } from "@/context/AppContext";
import { Card } from "@/components/ds/Card";
import { BankBadge } from "@/components/ds/BankBadge";
import { EmptyState } from "@/components/ds/EmptyState";
import { Button, buttonClassName } from "@/components/ds/Button";
import { NetWorthWidget } from "@/components/dashboard/NetWorthWidget";
import { BalanceSheetWidget } from "@/components/dashboard/BalanceSheetWidget";
import { ReportWidgetHost } from "@/components/reports/ReportWidgetHost";
import { ReportPeriodPicker } from "@/components/reports/ReportPeriodPicker";
import { maskedAccount } from "@/components/holdings/holdingModel";
import { formatCurrency, formatDate, toNumber } from "@/lib/format";
import { cn } from "@/lib/cn";

function Group({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1.5 px-1">
        <span className="text-secondary">{icon}</span>
        <p className="text-mini font-medium text-secondary">
          {label}
        </p>
      </div>
      <div className="divide-y divide-divider">{children}</div>
    </div>
  );
}

function AccountRow({
  account,
  owed,
  lastPaid,
}: {
  account: HoldingRead;
  owed: boolean;
  lastPaid?: { amount: string; paid_at: string } | null;
}) {
  const masked = maskedAccount(account.metadata);
  const balance = account.current_balance;

  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <div className="flex items-center gap-2.5 min-w-0">
        <BankBadge
          institution={account.institution}
          fallbackLabel={account.nickname}
          holdingType={account.holding_type}
          metal={typeof account.metadata?.metal === "string" ? account.metadata.metal : null}
        />
        <div className="min-w-0">
          <p className="text-sm font-medium truncate">{account.nickname}</p>
          {masked && <p className="text-mini text-secondary font-mono">{masked}</p>}
        </div>
      </div>
      <div className="text-right shrink-0">
        {balance !== null ? (
          <>
            <p
              className={cn(
                "text-sm font-semibold tabular-nums",
                owed && "text-destructive"
              )}
              data-privacy
            >
              {formatCurrency(balance, account.currency)}
            </p>
            {account.balance_as_of && (
              <p className="text-micro text-secondary">
                {formatDate(account.balance_as_of, "short")}
              </p>
            )}
            {lastPaid && (
              <p className="text-micro text-success" data-privacy>
                Paid {formatCurrency(lastPaid.amount)} · {formatDate(lastPaid.paid_at, "short")}
              </p>
            )}
          </>
        ) : (
          <Link to="/settings?tab=ingest" className="text-mini text-info finos-link">
            Upload →
          </Link>
        )}
      </div>
    </div>
  );
}

export function NetWorthPanel({
  period = "6M",
  onPeriodChange,
}: {
  period?: PeriodOption;
  onPeriodChange?: (p: PeriodOption) => void;
} = {}) {
  const {
    data: summary,
    isError: summaryError,
    refetch: refetchSummary,
  } = useQuery({
    queryKey: ["dashboard", "summary"],
    queryFn: finosApi.dashboardSummary,
  });
  const { data: bills = [] } = useQuery({
    queryKey: ["bills"],
    queryFn: () => finosApi.bills(),
  });

  if (summaryError) {
    return (
      <Card className="p-8 text-center space-y-3">
        <p className="text-sm font-medium">Couldn&apos;t load net worth</p>
        <p className="text-xs text-secondary">
          Check your connection or server, then try again.
        </p>
        <Button variant="outline" onClick={() => refetchSummary()}>
          Try again
        </Button>
      </Card>
    );
  }

  if (!summary) {
    return (
      <Card className="p-8 text-center text-sm text-secondary">
        Loading net worth…
      </Card>
    );
  }

  const accounts = summary.accounts;
  const bank = accounts.filter((a) =>
    ["savings_account", "current_account"].includes(a.holding_type)
  );
  const fds = accounts.filter((a) => a.holding_type === "fd");
  const property = accounts.filter((a) => a.holding_type === "property");
  const vehicles = accounts.filter((a) => a.holding_type === "vehicle");
  const crypto = accounts.filter((a) => a.holding_type === "crypto");
  const other = accounts.filter((a) =>
    ["other", "other_asset"].includes(a.holding_type)
  );
  const cards = accounts.filter((a) => a.holding_type === "credit_card");
  const otherDebts = accounts.filter((a) => a.holding_type === "other_liability");

  const sum = (list: HoldingRead[]) =>
    list.reduce((s, a) => {
      const inr = a.current_balance_inr ?? a.current_balance;
      return s + (inr ? toNumber(inr) : 0);
    }, 0);

  const totalBank = sum(bank);
  const totalFD = sum(fds);
  const totalOther = sum(property) + sum(vehicles) + sum(crypto) + sum(other);
  const totalOutstanding = sum(cards) + sum(otherDebts) + toNumber(summary.unlinked_loan_liabilities ?? 0);
  const totalInvestments = toNumber(summary.total_investments);
  const netWorth = toNumber(summary.net_worth);

  // A card's statement balance stays until the next statement; only flag red
  // while that statement's bill is actually open.
  const accountsWithOpenBill = new Set(
    bills
      .filter(
        (b) =>
          b.display_status !== "paid" &&
          b.display_status !== "dismissed" &&
          b.account_id
      )
      .map((b) => b.account_id)
  );
  const lastPaidByAccount = new Map<string, { amount: string; paid_at: string }>();
  for (const b of bills) {
    if (b.display_status !== "paid" || !b.account_id || !b.paid_at) continue;
    const existing = lastPaidByAccount.get(b.account_id);
    if (!existing || b.paid_at > existing.paid_at) {
      lastPaidByAccount.set(b.account_id, { amount: b.amount_due, paid_at: b.paid_at });
    }
  }

  const chips = [
    { label: "Bank Accounts", value: totalBank, show: totalBank > 0 },
    { label: "Fixed Deposits", value: totalFD, show: totalFD > 0 },
    { label: "Investments", value: totalInvestments, show: totalInvestments > 0, link: "/portfolio" },
    { label: "Other assets", value: totalOther, show: totalOther > 0 },
    { label: "Outstanding", value: totalOutstanding, show: totalOutstanding > 0, negative: true },
  ].filter((c) => c.show);

  const hasAccounts = accounts.length > 0;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 no-print">
          <span className="text-mini font-semibold uppercase tracking-[0.08em] text-subdued">
            Net worth history
          </span>
          {onPeriodChange && <ReportPeriodPicker value={period} onChange={onPeriodChange} />}
        </div>
        <div className="finos-print-block">
          <ReportWidgetHost>
            <NetWorthWidget
              netWorth={summary.net_worth}
              asOf={summary.net_worth_as_of}
              period={period}
            />
          </ReportWidgetHost>
        </div>
      </div>

      <Card className="p-5 sm:p-6 space-y-4 finos-print-block">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-divider">
          <div>
            <p className="text-mini font-medium text-secondary">
              Net Worth
            </p>
            <p className="text-3xl font-semibold tabular-nums mt-0.5" data-privacy>
              {formatCurrency(netWorth)}
            </p>
            {summary.net_worth_synced_at && (
              <p className="text-mini text-secondary mt-0.5">
                Updated {formatDate(summary.net_worth_synced_at, "short")}
              </p>
            )}
            {summary.fx_missing && (
              <p className="text-mini text-warning mt-0.5">
                Some holdings could not be converted to INR; native values were kept.
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-right">
            {chips.map((c) =>
              c.link ? (
                <Link key={c.label} to={c.link}>
                  <p className="text-mini text-secondary">{c.label}</p>
                  <p className="text-sm font-semibold text-success" data-privacy>
                    {formatCurrency(c.value)}
                  </p>
                </Link>
              ) : (
                <div key={c.label}>
                  <p className="text-mini text-secondary">{c.label}</p>
                  <p
                    className={cn(
                      "text-sm font-semibold",
                      c.negative ? "text-destructive" : "text-success"
                    )}
                    data-privacy
                  >
                    {formatCurrency(c.value)}
                  </p>
                </div>
              )
            )}
          </div>
        </div>

        {!hasAccounts ? (
          <EmptyState
            title="No accounts yet"
            description="Add bank accounts and investments to compute your net worth."
            action={
              <Link to="/accounts" className={buttonClassName()}>
                Add an account
              </Link>
            }
          />
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {bank.length > 0 && (
              <Group icon={<Wallet className="w-3.5 h-3.5" />} label="Bank Accounts">
                {bank.map((a) => (
                  <AccountRow key={a.id} account={a} owed={false} />
                ))}
              </Group>
            )}
            {fds.length > 0 && (
              <Group icon={<Landmark className="w-3.5 h-3.5" />} label="Fixed Deposits">
                {fds.map((a) => (
                  <AccountRow key={a.id} account={a} owed={false} />
                ))}
              </Group>
            )}
            {cards.length > 0 && (
              <Group icon={<CreditCard className="w-3.5 h-3.5" />} label="Credit Cards">
                {cards.map((a) => (
                  <AccountRow
                    key={a.id}
                    account={a}
                    owed={accountsWithOpenBill.has(a.id)}
                    lastPaid={lastPaidByAccount.get(a.id) ?? null}
                  />
                ))}
              </Group>
            )}
            {property.length > 0 && (
              <Group icon={<Boxes className="w-3.5 h-3.5" />} label="Property">
                {property.map((a) => (
                  <AccountRow key={a.id} account={a} owed={false} />
                ))}
              </Group>
            )}
            {vehicles.length > 0 && (
              <Group icon={<Boxes className="w-3.5 h-3.5" />} label="Vehicles">
                {vehicles.map((a) => (
                  <AccountRow key={a.id} account={a} owed={false} />
                ))}
              </Group>
            )}
            {crypto.length > 0 && (
              <Group icon={<Boxes className="w-3.5 h-3.5" />} label="Crypto">
                {crypto.map((a) => (
                  <AccountRow key={a.id} account={a} owed={false} />
                ))}
              </Group>
            )}
            {other.length > 0 && (
              <Group icon={<Boxes className="w-3.5 h-3.5" />} label="Other assets">
                {other.map((a) => (
                  <AccountRow key={a.id} account={a} owed={false} />
                ))}
              </Group>
            )}
            {otherDebts.length > 0 && (
              <Group icon={<CreditCard className="w-3.5 h-3.5" />} label="Other debts">
                {otherDebts.map((a) => (
                  <AccountRow key={a.id} account={a} owed={false} />
                ))}
              </Group>
            )}
          </div>
        )}
      </Card>

      <div className="finos-print-block">
        <ReportWidgetHost>
          <BalanceSheetWidget accounts={summary.accounts} />
        </ReportWidgetHost>
      </div>
    </div>
  );
}
