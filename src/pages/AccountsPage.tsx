import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { Building2 } from "lucide-react";
import { finosApi } from "@/api/client";
import type { HoldingRead } from "@/api/types";
import { Card } from "@/components/ds/Card";
import { Badge } from "@/components/ds/Badge";
import { BankBadge } from "@/components/ds/BankBadge";
import { Progress } from "@/components/ds/Field";
import { EmptyState } from "@/components/ds/EmptyState";
import { PageHeader } from "@/components/ds/PageHeader";
import {
  AddHoldingButton,
  EditHoldingButton,
  DeleteHoldingButton,
  UpdateBalanceButton,
  ReconcileButton,
} from "@/components/holdings/HoldingActions";
import { SuggestedAccountsCard } from "@/components/holdings/SuggestedAccountsCard";
import {
  MANUALLY_VALUED_TYPES,
  creditUtilization,
  maskedAccount,
} from "@/components/holdings/holdingModel";
import { formatHoldingType } from "@/api/adapters";
import { Sparkline } from "@/components/ds/Sparkline";
import { LoansCard } from "@/components/planning/LoansCard";
import type { SparklinePoint } from "@/api/types";
import { formatCurrency, formatDate, toNumber } from "@/lib/format";
import { cn } from "@/lib/cn";

const GROUPS: { label: string; types: string[] }[] = [
  { label: "Bank Accounts", types: ["savings_account", "current_account"] },
  { label: "Credit Cards", types: ["credit_card"] },
  { label: "Wallets", types: ["wallet"] },
  { label: "Fixed Deposits", types: ["fd"] },
  { label: "Other", types: ["other"] },
];

function HoldingCard({ h, sparkline }: { h: HoldingRead; sparkline?: SparklinePoint[] }) {
  const m = (h.metadata ?? {}) as Record<string, unknown>;
  const balance = h.current_balance;
  const isCC = h.holding_type === "credit_card";
  const isBank = ["savings_account", "current_account"].includes(h.holding_type);
  const isFD = h.holding_type === "fd";
  const masked = maskedAccount(m);
  const util = isCC ? creditUtilization(balance, m) : null;

  const ifsc = m.ifsc_code as string | undefined;
  const statementDay = m.statement_day as number | undefined;
  const dueDays = m.due_days_after_statement as number | undefined;
  const principal = m.principal_amount as number | undefined;
  const rate = m.interest_rate as number | undefined;
  const maturity = m.maturity_date as string | undefined;

  return (
    <Card className="group relative p-4 space-y-3">
      <div className="flex items-start gap-2.5">
        <BankBadge institution={h.institution} />
        <div className="min-w-0 flex-1">
          <span className="block text-micro uppercase tracking-[0.08em] text-subdued">
            {formatHoldingType(h.holding_type)}
          </span>
          <p className="text-bodySm font-semibold text-primary truncate mt-0.5">
            {h.nickname}
          </p>
        </div>
        <div className="flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
          {MANUALLY_VALUED_TYPES.has(h.holding_type) && <UpdateBalanceButton holding={h} alwaysVisible />}
          <EditHoldingButton holding={h} alwaysVisible />
          <DeleteHoldingButton holding={h} alwaysVisible />
        </div>
      </div>

      {balance !== null ? (
        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-mini text-secondary">{isCC ? "Outstanding" : "Balance"}</p>
            {masked && <p className="text-micro text-subdued font-mono">{masked}</p>}
          </div>
          <div className="flex items-end justify-between gap-2 mt-0.5">
            <p
              className={cn(
                "text-figure leading-tight font-semibold tabular-nums",
                isCC && "text-destructive"
              )}
              data-privacy
            >
              {formatCurrency(balance, h.currency)}
            </p>
            <Sparkline points={sparkline} width={68} height={22} />
          </div>
          {h.balance_as_of && (
            <p className="text-micro text-subdued mt-0.5">
              as of {formatDate(h.balance_as_of, "short")}
            </p>
          )}
        </div>
      ) : MANUALLY_VALUED_TYPES.has(h.holding_type) ? (
        <p className="text-xs text-secondary italic">
          Use the wallet icon to set a balance
        </p>
      ) : (
        <p className="text-xs text-secondary italic">Upload a statement to see balance</p>
      )}

      {util && (
        <div className="space-y-0.5">
          <div className="flex justify-between text-mini text-secondary">
            <span>{util.pct.toFixed(1)}% utilized</span>
            <span data-privacy>Limit {formatCurrency(util.limit)}</span>
          </div>
          <Progress value={util.pct} tone="auto" />
        </div>
      )}

      {isBank && ifsc && (
        <p className="text-mini text-secondary font-mono">{ifsc}</p>
      )}

      {isCC && statementDay && dueDays && (
        <p className="text-mini text-secondary">
          Statement day {statementDay} · due {dueDays}d later
        </p>
      )}

      {isFD && (principal || rate || maturity) && (
        <div className="text-mini text-secondary space-y-0.5">
          {(principal || rate) && (
            <p data-privacy>
              {principal ? formatCurrency(principal) : ""}
              {principal && rate ? " · " : ""}
              {rate ? `${rate}% p.a.` : ""}
            </p>
          )}
          {maturity && <p>Matures {formatDate(maturity, "short")}</p>}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-divider">
        <p className="text-mini text-subdued truncate">
          {h.institution ?? "—"} · {h.currency}
        </p>
        <span
          className={cn(
            "text-micro font-medium shrink-0",
            h.is_asset ? "text-success" : "text-destructive"
          )}
        >
          {h.is_asset ? "Asset" : "Liability"}
        </span>
      </div>
    </Card>
  );
}

export function AccountsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const wantsNew = searchParams.get("new") === "1";

  const { data: holdings = [], isLoading } = useQuery({
    queryKey: ["holdings", "accounts"],
    queryFn: () => finosApi.holdings(true),
  });
  const { data: allHoldings = [] } = useQuery({
    queryKey: ["holdings", "all"],
    queryFn: () => finosApi.holdings(false),
  });
  const { data: sparklines = {} } = useQuery({
    queryKey: ["holdings", "sparklines", 90],
    queryFn: () => finosApi.holdingSparklines(90),
  });

  const accountsOnly = holdings.length > 0 ? holdings : allHoldings.filter(
    (h) => !["stock", "etf", "mutual_fund", "us_stock", "nps", "gold", "ppf", "epf"].includes(h.holding_type)
  );

  return (
    <div className="space-y-6 finos-page-enter">
      <PageHeader
        title="Accounts"
        description="Bank accounts, credit cards, wallets, and deposits."
        actions={
          <>
            <ReconcileButton />
            <AddHoldingButton
              defaultOpen={wantsNew}
              onOpenChange={(open) => {
                if (!open && wantsNew) {
                  const next = new URLSearchParams(searchParams);
                  next.delete("new");
                  setSearchParams(next, { replace: true });
                }
              }}
            />
          </>
        }
      />

      <SuggestedAccountsCard />

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-40 rounded-2xl bg-container shadow-border-xs finos-skeleton" />
          ))}
        </div>
      ) : accountsOnly.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<Building2 className="w-8 h-8" />}
            title="No accounts yet"
            description="Add your first bank account, credit card, or wallet to get started."
          />
        </Card>
      ) : (
        <div className="space-y-6">
          {GROUPS.map(({ label, types }) => {
            const items = accountsOnly.filter((h) => types.includes(h.holding_type));
            if (items.length === 0) return null;
            const isLiability = items.every((h) => !h.is_asset);
            const total = items.reduce((s, h) => s + toNumber(h.current_balance), 0);
            return (
              <div key={label} className="space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-medium">{label}</h2>
                    <Badge variant="neutral">{items.length}</Badge>
                  </div>
                  <span
                    className={cn(
                      "text-sm font-medium tabular-nums",
                      isLiability && "text-destructive"
                    )}
                    data-privacy
                  >
                    {formatCurrency(total)}
                  </span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((h) => (
                    <HoldingCard key={h.id} h={h} sparkline={sparklines[h.id]} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <LoansCard />

      <div className="text-center">
        <Link
          to="/portfolio"
          className="text-xs text-secondary hover:text-primary underline"
        >
          Looking for investments? Open Portfolio →
        </Link>
      </div>
    </div>
  );
}
