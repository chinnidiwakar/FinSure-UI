import { useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, ChevronsUpDown, Plus } from "lucide-react";
import { finosApi } from "@/api/client";
import { displayMerchant, formatHoldingType, groupHoldings } from "@/api/adapters";
import { formatCurrency, formatDate, toNumber } from "@/lib/format";
import { SegmentedTabs } from "@/components/ds/Tabs";
import { BrandAvatar, InstitutionAvatar } from "@/components/ds/Card";
import { CategoryIcon } from "@/components/ds/CategoryIcon";
import { TxnAmount } from "@/components/ds/TxnAmount";
import { cn } from "@/lib/cn";
import { useApp } from "@/context/AppContext";

type FilterId =
  | "all" | "assets" | "debts" | "credits" | "debits"
  | "pending" | "paid" | "inflows" | "outflows"
  | "equities" | "funds" | "metals"
  | "health" | "life";

const INVESTMENT_TYPES = new Set([
  "stock", "us_stock", "etf", "mutual_fund", "nps", "epf", "ppf", "gold",
]);

export function AccountSidebar({
  onNavigate,
  onNewAccount,
}: {
  onNavigate?: () => void;
  onNewAccount?: () => void;
}) {
  const location = useLocation();
  const { selectedMonth, user } = useApp();
  const path = location.pathname;
  const screen = path.startsWith("/transactions") ? "transactions"
    : path.startsWith("/spend") ? "spend"
    : path.startsWith("/bills") ? "bills"
    : path.startsWith("/insurance") ? "insurance"
    : path.startsWith("/settings") ? "settings"
    : path.startsWith("/reports") ? "reports"
    : path.startsWith("/portfolio") ? "portfolio"
    : path.startsWith("/accounts") ? "accounts" : "home";

  const filterOptions: { id: FilterId; label: string }[] = screen === "home" || screen === "accounts"
    ? [{ id: "all", label: "All" }, { id: "assets", label: "Assets" }, { id: "debts", label: "Debts" }]
    : screen === "transactions"
      ? [{ id: "all", label: "All" }, { id: "credits", label: "Credits" }, { id: "debits", label: "Debits" }]
      : screen === "spend"
        ? [{ id: "all", label: "All" }, { id: "outflows", label: "Expenses" }, { id: "inflows", label: "Income" }]
      : screen === "bills"
        ? [{ id: "all", label: "All" }, { id: "pending", label: "Pending" }, { id: "paid", label: "Paid" }]
        : screen === "insurance"
          ? [{ id: "all", label: "All" }, { id: "health", label: "Health" }, { id: "life", label: "Life" }]
        : screen === "reports"
          ? [{ id: "all", label: "All" }, { id: "inflows", label: "Inflows" }, { id: "outflows", label: "Outflows" }]
          : [{ id: "equities", label: "Equity" }, { id: "funds", label: "MF / NPS" }, { id: "metals", label: "Metals" }];

  const [filters, setFilters] = useState<Record<string, FilterId>>({});
  const tab = filters[screen] ?? filterOptions[0].id;
  const setTab = (value: string) => setFilters((prev) => ({ ...prev, [screen]: value as FilterId }));
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const holdingsEnabled = screen === "home" || screen === "accounts";

  const { data: holdings = [], isLoading: loadingHoldings } = useQuery({
    queryKey: ["holdings", "all"], queryFn: () => finosApi.holdings(false), staleTime: 30_000, enabled: holdingsEnabled,
  });
  const { data: txnsPage, isLoading: loadingTxns } = useQuery({
    queryKey: ["transactions", "sidebar", screen], queryFn: () => finosApi.transactions({ page: 1, page_size: 40 }), staleTime: 30_000, enabled: screen === "transactions",
  });
  const { data: bills = [], isLoading: loadingBills } = useQuery({
    queryKey: ["bills"], queryFn: () => finosApi.bills(), staleTime: 30_000, enabled: screen === "bills",
  });
  const { data: policies = [], isLoading: loadingPolicies } = useQuery({
    queryKey: ["insurance", "policies", "sidebar"], queryFn: () => finosApi.insurancePolicies(), staleTime: 30_000, enabled: screen === "insurance",
  });
  const { data: spendSummary, isLoading: loadingSpendSummary } = useQuery({
    queryKey: ["spend", "summary", selectedMonth], queryFn: () => finosApi.spendSummary(selectedMonth), staleTime: 30_000, enabled: screen === "reports" || screen === "spend",
  });
  const { data: portfolio, isLoading: loadingPortfolio } = useQuery({
    queryKey: ["investments", "portfolio"], queryFn: finosApi.portfolio, staleTime: 30_000, enabled: screen === "portfolio",
  });
  const { data: connResp } = useQuery({
    queryKey: ["connections"],
    queryFn: finosApi.connections,
    staleTime: 60_000,
    enabled: screen === "settings",
  });
  const { data: signupSettings } = useQuery({
    queryKey: ["signup-settings"],
    queryFn: finosApi.signupSettings,
    staleTime: 60_000,
    enabled: screen === "settings" && user?.role === "admin",
  });

  // Under /accounts, show strictly cash/bank/card/wallet/FD accounts — never stocks/MF/NPS/gold.
  const sidebarHoldings = useMemo(
    () => screen === "accounts" ? holdings.filter((h) => !INVESTMENT_TYPES.has(h.holding_type)) : holdings,
    [holdings, screen]
  );
  const groups = useMemo(() => groupHoldings(sidebarHoldings, tab === "assets" || tab === "debts" ? tab : "all"), [sidebarHoldings, tab]);
  const toggleGroup = (key: string) => setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));
  const allGroupsCollapsed = groups.length > 0 && groups.every((g) => collapsed[g.key]);
  const toggleAll = () => {
    const next = !allGroupsCollapsed;
    setCollapsed(Object.fromEntries(groups.map((g) => [g.key, next])));
  };

  const transactions = (txnsPage?.items ?? []).filter((txn) => {
    const amount = toNumber(txn.amount);
    return tab === "credits" ? amount > 0 : tab === "debits" ? amount < 0 : true;
  });
  const visibleBills = bills.filter((bill) => tab === "pending" ? bill.status === "open" : tab === "paid" ? bill.status === "paid" : true);
  const visiblePolicies = policies.filter((p) => {
    if (tab === "health") return p.policy_category === "health";
    if (tab === "life") return p.policy_category === "life";
    return true;
  });
  const inflowItems = (spendSummary?.income_categories ?? []).map((item) => ({
    key: `in-${item.category}`,
    label: item.category,
    total: item.total,
  }));
  const outflowItems = (spendSummary?.categories ?? []).map((item) => ({
    key: `out-${item.category}`,
    label: item.category,
    total: item.total,
  }));
  const reportItems = tab === "inflows" ? inflowItems
    : tab === "outflows" ? outflowItems
    : [...inflowItems, ...outflowItems];
  const portfolioItems = (portfolio?.holdings ?? []).filter((h) => {
    if (tab === "equities") return ["stock", "us_stock", "etf"].includes(h.holding_type);
    if (tab === "funds") return ["mutual_fund", "nps"].includes(h.holding_type);
    return ["gold", "epf", "ppf"].includes(h.holding_type) || !["stock", "us_stock", "etf", "mutual_fund", "nps"].includes(h.holding_type);
  });
  const loading = screen === "home" || screen === "accounts"
    ? loadingHoldings
    : screen === "transactions" ? loadingTxns
    : screen === "bills" ? loadingBills
    : screen === "insurance" ? loadingPolicies
    : screen === "settings" ? false
    : screen === "reports" || screen === "spend" ? loadingSpendSummary
    : loadingPortfolio;

  const activeConnCount = (connResp?.providers ?? []).reduce((sum, p) => sum + p.connections.length, 0);

  return (
    <div className="flex flex-col h-full bg-surface select-none">
      <div className="px-4 pt-3.5 pb-2 space-y-3">
        {screen !== "settings" && (
          <SegmentedTabs fullWidth size="xs" value={tab} onChange={setTab} items={filterOptions} />
        )}
        <div className="flex items-center justify-between pt-0.5">
          {screen === "home" && onNewAccount ? (
            <button type="button" onClick={onNewAccount} className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:opacity-75 transition-opacity">
              <Plus className="w-3.5 h-3.5 text-secondary" /><span>{tab === "debts" ? "New debt" : tab === "assets" ? "New asset" : "New account"}</span>
            </button>
          ) : (
            <span className="text-xs font-medium text-secondary">
              {{
                home: "Accounts",
                accounts: "Accounts",
                transactions: "Recent transactions",
                spend: "Spend categories",
                bills: "Your bills",
                insurance: "Insurance policies",
                settings: "Workspace info",
                reports: "Cash flow categories",
                portfolio: "Your holdings",
              }[screen]}
            </span>
          )}
          {(screen === "home" || screen === "accounts") && <button type="button" onClick={toggleAll} title={allGroupsCollapsed ? "Expand all" : "Collapse all"} className="p-1 rounded-md text-secondary hover:text-primary hover:bg-surface-hover border border-border-subdued transition-colors"><ChevronsUpDown className="w-3.5 h-3.5" /></button>}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-1 space-y-1">
        {loading ? <div className="space-y-2 p-1">{[1, 2, 3, 4].map((i) => <div key={i} className="h-10 rounded-lg bg-container-inset finos-skeleton" />)}</div> : null}

        {!loading && (screen === "home" || screen === "accounts") && (groups.length ? groups.map((group) => {
          const isClosed = !!collapsed[group.key];
          return <div key={group.key} className="space-y-1 mb-2">
            <button type="button" onClick={() => toggleGroup(group.key)} className="w-full flex items-center justify-between px-1.5 py-1.5 text-bodySm font-medium text-primary hover:bg-surface-hover rounded-lg transition-colors">
              <span className="flex items-center gap-1.5 truncate">{isClosed ? <ChevronRight className="w-3.5 h-3.5 text-secondary" /> : <ChevronDown className="w-3.5 h-3.5 text-secondary" />}<span className="truncate">{group.label}</span></span>
              <span className={cn("money text-bodySm font-medium", group.isAsset ? "text-success" : "text-destructive")} data-privacy>{formatCurrency(group.total)}</span>
            </button>
            {!isClosed && <div className="space-y-0.5 pl-1">{group.accounts.map((acc) => <Link key={acc.id} to={`/accounts/${acc.id}`} onClick={onNavigate} className={cn("flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg transition-colors", location.pathname === `/accounts/${acc.id}` ? "bg-container-inset text-primary ring-1 ring-inset ring-border-subdued" : "hover:bg-surface-hover")}>
              <div className="flex items-center gap-2.5 min-w-0"><InstitutionAvatar institution={acc.institution} nickname={acc.nickname} size="sm" /><div className="min-w-0"><div className="truncate text-bodySm font-medium text-primary leading-tight">{acc.nickname}</div><div className="truncate text-mini text-subdued leading-tight mt-0.5">{acc.institution || formatHoldingType(acc.holding_type)}</div></div></div>
              <span className={cn("money shrink-0 text-bodySm font-medium", acc.is_asset ? "text-success" : "text-destructive")} data-privacy>{formatCurrency(acc.current_balance, acc.currency)}</span>
            </Link>)}</div>}
          </div>;
        }) : <Empty label="No accounts found." />)}

        {!loading && screen === "transactions" && (transactions.length ? transactions.map((txn) => {
          const inflow = toNumber(txn.amount) >= 0;
          return (
            <Link key={txn.id} to={`/transactions?txn_id=${encodeURIComponent(txn.id)}`} onClick={onNavigate} className="group flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-surface-hover transition-colors">
              <BrandAvatar label={displayMerchant(txn)} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-caption font-medium text-primary">{displayMerchant(txn)}</span>
                <span className="block text-mini text-subdued">{formatDate(txn.txn_date, "short")}</span>
              </span>
              <span className={cn("money text-caption font-medium shrink-0", inflow ? "text-success" : "text-destructive")} data-privacy>
                <TxnAmount
                  amount={txn.amount}
                  fxCurrency={txn.fx_currency}
                  fxAmount={txn.fx_amount}
                  fxInrAmount={txn.fx_inr_amount}
                  showSign={inflow}
                />
              </span>
            </Link>
          );
        }) : <Empty label="No matching transactions." />)}

        {!loading && screen === "bills" && (visibleBills.length ? visibleBills.map((bill) => {
          const isOverdue = bill.display_status === "overdue";
          const isPaid = bill.status === "paid";
          const isDueSoon = !isPaid && !isOverdue && (bill.display_status === "due_soon" || bill.days_until_due <= 7);
          const tone = isOverdue
            ? "text-destructive"
            : isPaid
              ? "text-success"
              : isDueSoon
                ? "text-warning"
                : "text-primary";
          const subLabel = isOverdue
            ? `Overdue · ${formatDate(bill.due_date)}`
            : isPaid
              ? `Paid · ${formatDate(bill.due_date)}`
              : isDueSoon
                ? `Due soon · ${formatDate(bill.due_date)}`
                : `Due ${formatDate(bill.due_date)}`;
          return (
            <Link key={bill.id} to={`/bills?bill_id=${encodeURIComponent(bill.id)}`} onClick={onNavigate} className="flex items-center justify-between gap-2 px-2.5 py-2.5 rounded-xl hover:bg-surface-hover transition-colors">
              <span className="min-w-0">
                <span className="block truncate text-caption font-medium text-primary">{bill.biller}</span>
                <span className={cn("block text-mini", isOverdue ? "text-destructive" : isPaid ? "text-success" : isDueSoon ? "text-warning" : "text-subdued")}>{subLabel}</span>
              </span>
              <span className={cn("money text-caption font-medium shrink-0", tone)} data-privacy>{formatCurrency(bill.amount_due)}</span>
            </Link>
          );
        }) : <Empty label="No bills in this view." />)}

        {!loading && screen === "insurance" && (visiblePolicies.length ? visiblePolicies.map((policy) => (
          <Link key={policy.id} to={`/insurance/${encodeURIComponent(policy.id)}`} onClick={onNavigate} className="flex items-center justify-between gap-2 px-2.5 py-2.5 rounded-xl hover:bg-surface-hover transition-colors">
            <span className="min-w-0">
              <span className="block truncate text-caption font-medium text-primary">{policy.policy_name || policy.provider}</span>
              <span className="block text-mini text-subdued capitalize">{policy.policy_category} · {policy.provider}</span>
            </span>
            {policy.sum_assured && (
              <span className="money text-caption font-medium text-primary shrink-0" data-privacy>
                {formatCurrency(toNumber(policy.sum_assured), policy.currency, { compact: true })}
              </span>
            )}
          </Link>
        )) : <Empty label="No policies in this view." />)}

        {screen === "settings" && (
          <div className="space-y-2.5 p-1">
            <div className="p-3 rounded-xl bg-container-inset border border-divider space-y-2">
              <p className="text-micro uppercase tracking-wide text-subdued">Profile (Read-only)</p>
              <InfoRow label="Name" value={user?.name || "—"} />
              <InfoRow label="Email" value={user?.email || "—"} />
              <InfoRow label="Role" value={(user?.role || "user").toUpperCase()} />
            </div>
            <div className="p-3 rounded-xl bg-container-inset border border-divider space-y-2">
              <p className="text-micro uppercase tracking-wide text-subdued">Instance (Read-only)</p>
              <InfoRow label="Origin" value={window.location.host} />
              <InfoRow label="API Mode" value="Same-origin proxy" />
              <InfoRow label="Linked OAuth" value={`${activeConnCount} active`} />
              {user?.role === "admin" && signupSettings && (
                <InfoRow label="Signups" value={signupSettings.signups_enabled ? "ON" : "OFF"} />
              )}
              <InfoRow label="Currency" value="INR (₹)" />
            </div>
          </div>
        )}

        {!loading && screen === "spend" && (() => {
          const items = tab === "inflows" ? inflowItems : tab === "outflows" ? outflowItems : [...outflowItems, ...inflowItems];
          return items.length ? items.map((item) => {
            const isIncome = item.key.startsWith("in-");
            return <Link key={item.key} to={`/transactions?category=${encodeURIComponent(item.label)}`} onClick={onNavigate} className="flex items-center justify-between gap-2 px-2.5 py-2.5 rounded-xl hover:bg-surface-hover transition-colors">
            <span className="flex items-center gap-2 min-w-0"><CategoryIcon category={item.label} size="sm" /><span className="min-w-0"><span className="block truncate text-caption font-medium text-primary">{item.label}</span><span className="block text-mini text-subdued">{isIncome ? "Income" : "Expense"}</span></span></span>
            <span className={cn("money text-caption font-medium", isIncome ? "text-success" : "text-destructive")} data-privacy>{formatCurrency(item.total)}</span>
          </Link>;
          }) : <Empty label="No categories in this view." />;
        })()}

        {!loading && screen === "reports" && (reportItems.length ? reportItems.map((item) => {
          const isIncome = item.key.startsWith("in-");
          return <Link key={item.key} to={`/transactions?category=${encodeURIComponent(item.label)}`} onClick={onNavigate} className="flex items-center justify-between gap-2 px-2.5 py-2.5 rounded-xl hover:bg-surface-hover transition-colors">
          <span className="flex items-center gap-2 min-w-0"><CategoryIcon category={item.label} size="sm" /><span className="truncate text-caption font-medium text-primary">{item.label}</span></span><span className={cn("money text-caption font-medium", isIncome ? "text-success" : "text-destructive")} data-privacy>{formatCurrency(item.total)}</span>
        </Link>;
        }) : <Empty label="No categories in this view." />)}

        {!loading && screen === "portfolio" && (portfolioItems.length ? portfolioItems.map((holding) => {
          // Tint each holding by its movement: gaining green, losing red, and
          // balance-only / stale holdings (no live P&L) stay neutral.
          const pnl = holding.pnl;
          const tone = pnl === null || pnl === undefined
            ? "text-primary"
            : pnl > 0
              ? "text-success"
              : pnl < 0
                ? "text-destructive"
                : "text-primary";
          return <Link key={holding.id} to={`/portfolio#holding-${encodeURIComponent(holding.id)}`} onClick={onNavigate} className="flex items-center justify-between gap-2 px-2.5 py-2.5 rounded-xl hover:bg-surface-hover transition-colors">
          <span className="min-w-0"><span className="block truncate text-caption font-medium text-primary">{holding.trading_symbol || holding.nickname}</span><span className="block text-mini text-subdued">{formatHoldingType(holding.holding_type)}</span></span>
          <span className={cn("money text-caption font-medium", tone)} data-privacy>{formatCurrency(holding.current_value ?? holding.invested_value)}</span>
        </Link>;
        }) : <Empty label="No holdings in this category." />)}
      </div>

      <div className="p-3 border-t border-divider">
        {(() => {
          const footer = (
            {
              home: { to: "/accounts", label: "Manage all accounts" },
              accounts: { to: "/portfolio", label: "View portfolio & investments" },
              transactions: { to: "/spend", label: "View spend analysis" },
              spend: { to: "/reports?tab=cashflow", label: "View cash flow reports" },
              bills: { to: "/insurance", label: "View insurance vault" },
              insurance: { to: "/bills", label: "View bills & reminders" },
              reports: { to: "/accounts", label: "View accounts & loans" },
              portfolio: { to: "/reports?tab=networth", label: "View net worth report" },
              settings: { to: "/activity", label: "View ingest activity" },
            }[screen] ?? { to: "/accounts", label: "Manage all accounts" }
          );
          return (
            <Link
              to={footer.to}
              onClick={onNavigate}
              className="block w-full text-center text-xs font-medium text-secondary hover:text-primary py-1.5 rounded-lg hover:bg-surface-hover transition-colors"
            >
              {footer.label}
            </Link>
          );
        })()}
      </div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2 text-xs">
      <span className="text-secondary shrink-0">{label}</span>
      <span className="font-medium text-primary truncate">{value}</span>
    </div>
  );
}

function Empty({ label }: { label: string }) {
  return <div className="p-4 text-center text-xs text-secondary">{label}</div>;
}
