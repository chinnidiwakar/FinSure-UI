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

type FilterId = "all" | "assets" | "debts" | "credits" | "debits" | "pending" | "paid" | "inflows" | "outflows" | "equities" | "funds" | "metals";

export function AccountSidebar({
  onNavigate,
  onNewAccount,
}: {
  onNavigate?: () => void;
  onNewAccount?: () => void;
}) {
  const location = useLocation();
  const { selectedMonth } = useApp();
  const path = location.pathname;
  const screen = path.startsWith("/transactions") ? "transactions"
    : path.startsWith("/spend") ? "spend"
    : path.startsWith("/bills") ? "bills"
    : path.startsWith("/reports") ? "reports"
    : path.startsWith("/portfolio") ? "portfolio"
    : path.startsWith("/accounts") ? "accounts" : "home";

  const filterOptions: { id: FilterId; label: string }[] = screen === "home"
    ? [{ id: "all", label: "All" }, { id: "assets", label: "Assets" }, { id: "debts", label: "Debts" }]
    : screen === "accounts"
      ? [{ id: "all", label: "All" }, { id: "assets", label: "Assets" }, { id: "debts", label: "Debts" }]
    : screen === "transactions"
      ? [{ id: "all", label: "All" }, { id: "credits", label: "Credits" }, { id: "debits", label: "Debits" }]
      : screen === "spend"
        ? [{ id: "all", label: "All" }, { id: "outflows", label: "Expenses" }, { id: "inflows", label: "Income" }]
      : screen === "bills"
        ? [{ id: "all", label: "All" }, { id: "pending", label: "Pending" }, { id: "paid", label: "Paid" }]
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
  const { data: spendSummary, isLoading: loadingSpendSummary } = useQuery({
    queryKey: ["spend", "summary", selectedMonth], queryFn: () => finosApi.spendSummary(selectedMonth), staleTime: 30_000, enabled: screen === "reports" || screen === "spend",
  });
  const { data: portfolio, isLoading: loadingPortfolio } = useQuery({
    queryKey: ["investments", "portfolio"], queryFn: finosApi.portfolio, staleTime: 30_000, enabled: screen === "portfolio",
  });

  const groups = useMemo(() => groupHoldings(holdings, tab === "assets" || tab === "debts" ? tab : "all"), [holdings, tab]);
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
    : screen === "reports" || screen === "spend" ? loadingSpendSummary
    : loadingPortfolio;

  return (
    <div className="flex flex-col h-full bg-surface select-none">
      <div className="px-4 pt-3.5 pb-2 space-y-3">
        <SegmentedTabs fullWidth size="xs" value={tab} onChange={setTab} items={filterOptions} />
        <div className="flex items-center justify-between pt-0.5">
          {screen === "home" && onNewAccount ? (
            <button type="button" onClick={onNewAccount} className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:opacity-75 transition-opacity">
              <Plus className="w-3.5 h-3.5 text-secondary" /><span>{tab === "debts" ? "New debt" : tab === "assets" ? "New asset" : "New account"}</span>
            </button>
          ) : <span className="text-xs font-medium text-secondary">{{ home: "Accounts", accounts: "All accounts", transactions: "Recent transactions", spend: "Spend categories", bills: "Your bills", reports: "Cash flow categories", portfolio: "Your holdings" }[screen]}</span>}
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

        {!loading && screen === "bills" && (visibleBills.length ? visibleBills.map((bill) => <Link key={bill.id} to={`/bills?bill_id=${encodeURIComponent(bill.id)}`} onClick={onNavigate} className="flex items-center justify-between gap-2 px-2.5 py-2.5 rounded-xl hover:bg-surface-hover transition-colors">
          <span className="min-w-0"><span className="block truncate text-caption font-medium text-primary">{bill.biller}</span><span className="block text-mini text-subdued">Due {formatDate(bill.due_date)}</span></span>
          <span className="money text-caption font-medium text-primary" data-privacy>{formatCurrency(bill.amount_due)}</span>
        </Link>) : <Empty label="No bills in this view." />)}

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
        {screen === "home" ? <Link to="/accounts" onClick={onNavigate} className="block w-full text-center text-xs font-medium text-secondary hover:text-primary py-1.5 rounded-lg hover:bg-surface-hover transition-colors">Manage all accounts</Link>
          : <Link to={screen === "transactions" ? "/transactions" : screen === "spend" ? "/spend" : screen === "bills" ? "/bills" : screen === "reports" ? "/reports" : screen === "accounts" ? "/accounts" : "/portfolio"} onClick={onNavigate} className="block w-full text-center text-xs font-medium text-secondary hover:text-primary py-1.5 rounded-lg hover:bg-surface-hover transition-colors">View full {screen === "transactions" ? "ledger" : screen === "spend" ? "spend analysis" : screen === "accounts" ? "accounts" : screen}</Link>}
      </div>
    </div>
  );
}

function Empty({ label }: { label: string }) {
  return <div className="p-4 text-center text-xs text-secondary">{label}</div>;
}
