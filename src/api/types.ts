// Exact TypeScript types mirroring FinOS Pydantic schemas

export interface PersonInfo {
  id: string;
  name: string;
  email: string | null;
  role: string;
  is_active: boolean;
}

export type HoldingType =
  | "savings_account"
  | "current_account"
  | "credit_card"
  | "wallet"
  | "fd"
  | "other"
  | "stock"
  | "mutual_fund"
  | "etf"
  | "us_stock"
  | "nps"
  | "epf"
  | "gold"
  | "ppf";

export interface HoldingRead {
  id: string;
  holding_type: HoldingType | string;
  nickname: string;
  institution: string | null;
  currency: string;
  is_asset: boolean;
  is_active: boolean;
  metadata: Record<string, unknown>;
  current_balance: string | null;
  balance_as_of: string | null;
  reconciled?: number | null;
}

export interface TransactionRead {
  id: string;
  txn_date: string;
  txn_time: string | null;
  amount: string;
  txn_type: "standard" | "transfer" | "cc_payment" | "investment" | "loan_payment" | "refund" | string;
  description_raw: string;
  merchant_clean: string | null;
  txn_ref: string | null;
  category: string | null;
  user_category: string | null;
  notes: string | null;
  account_id: string;
  source: string;
  confidence: string;
  is_pending: boolean;
  observation_count: number;
  needs_review: boolean;
}

export interface PaginatedTransactions {
  items: TransactionRead[];
  total: number;
  page: number;
  page_size: number;
  pages?: number;
}

export interface MonthlySpendPoint {
  month: string;
  total_spend?: string | number;
  spend?: string | number;
  income?: string | number;
  total_income?: string | number;
}

export interface DashboardSummary {
  monthly_spend: MonthlySpendPoint[];
  recent_transactions: TransactionRead[];
  total_transactions: number;
  accounts: HoldingRead[];
  net_worth: string | number;
  total_investments: string | number;
  net_worth_as_of: string | null;
  net_worth_synced_at: string | null;
}

export interface CategorySpend {
  category: string;
  total: string | number;
  txn_count: number;
  user_set_count: number;
  pct: number;
  prev_total: string | number;
}

export interface SpendSummary {
  month: string;
  total_spend: string | number;
  total_income: string | number;
  prev_total_spend: string | number;
  prev_total_income: string | number;
  provisional_count?: number;
  provisional_spend?: string | number;
  uncategorized_count: number;
  auto_cat_count: number;
  user_cat_count: number;
  review_count: number;
  categories: CategorySpend[];
  income_categories: CategorySpend[];
}

export interface AllocationItem {
  type: string;
  label: string;
  total: string | number;
  pct: number;
  txn_count: number;
  excluded_from_total: boolean;
}

export interface CashflowSummary {
  month: string;
  total_in: string | number;
  total_out: string | number;
  items: AllocationItem[];
  note: string | null;
}

export interface BreakdownRow {
  label: string;
  total: string | number;
  txn_count: number;
}

export interface CategoryRuleRead {
  id: string;
  person_id: string | null;
  source: "seed" | "user" | "learned" | string;
  pattern: string;
  pattern_type: "contains" | "exact" | "regex" | string;
  merchant_clean: string | null;
  category: string;
  subcategory: string | null;
  priority: number;
  is_active: boolean;
  hit_count: number;
  last_matched_at: string | null;
  created_at: string;
}

export interface BillRead {
  id: string;
  kind: string;
  category: string | null;
  biller: string;
  account_id: string | null;
  amount_due: string;
  min_due: string | null;
  due_date: string;
  statement_period: string | null;
  status: "open" | "paid" | "dismissed" | string;
  display_status: "overdue" | "due_soon" | "upcoming" | "paid" | "dismissed" | string;
  days_until_due: number;
  source: string;
  paid_txn_id: string | null;
  paid_at: string | null;
  paid_via: string | null;
  updated_at: string;
}

export interface BillsSummary {
  open_count?: number;
  overdue_count?: number;
  due_soon_count?: number;
  total_due?: string | number;
  [key: string]: unknown;
}

export interface RecurringSeriesRead {
  id: string;
  merchant_label: string;
  kind: string;
  cadence: string;
  confidence: "high" | "medium" | "uncertain" | string;
  status: "active" | "candidate" | "confirmed" | "rejected" | "dismissed" | string;
  typical_amount: string;
  amount_varies: boolean;
  occurrences: number;
  months_seen: number;
  median_gap_days: number | null;
  first_seen: string | null;
  last_seen: string | null;
  next_expected: string | null;
  suggested_category: string | null;
  llm_verdict: string | null;
  llm_reason: string | null;
  last_detected_at: string | null;
}

export interface InvestmentHolding {
  id: string;
  holding_type: string;
  subtype: string | null;
  nickname: string;
  trading_symbol: string | null;
  isin: string | null;
  investment_code: string | null;
  quantity: number;
  average_price: number;
  invested_value: number;
  current_value: number | null;
  pnl: number | null;
  pnl_pct: number | null;
  broker: string | null;
  balance_as_of: string | null;
}

export interface PortfolioSummary {
  total_invested: number;
  total_current: number;
  total_pnl: number;
  total_pnl_pct: number;
  last_synced: string | null;
  last_synced_at: string | null;
  by_type: Array<{
    holding_type: string;
    invested: number;
    current: number;
    pnl: number;
    pnl_pct: number;
    count: number;
  }>;
  holdings: InvestmentHolding[];
}

export interface NetWorthPoint {
  date: string;
  net_worth: number | string;
  total_assets: number | string;
  total_liabilities: number | string;
}

export interface ProviderCard {
  provider_key: string;
  name?: string;
  connected?: boolean;
  connections?: Array<{
    id: string;
    email?: string;
    status?: string;
    auto_sync?: boolean;
    last_synced_at?: string | null;
  }>;
  [key: string]: unknown;
}

export interface ZerodhaStatus {
  configured: boolean;
  token_connected: boolean;
  last_synced_at: string | null;
  holdings_count: number;
}

export interface ZerodhaSyncResult {
  created: number;
  updated: number;
  skipped: number;
  stocks_count: number;
  mf_count: number;
  as_of: string;
  total_invested: number;
  total_current: number;
  total_pnl: number;
}

export type DataQuality = "verified" | "stale" | "missing" | string;

export interface AccountReconciliation {
  holding_id: string;
  nickname: string;
  institution: string | null;
  opening_balance: string | null;
  opening_as_of: string | null;
  opening_quality: DataQuality;
  closing_balance: string | null;
  closing_as_of: string | null;
  closing_quality: DataQuality;
  delta: string | null;
}

export interface SuspiciousTransfer {
  id: string;
  txn_date: string;
  description_raw: string;
  amount: string;
  account_nickname: string;
}

export interface ReconciliationSummary {
  period_from: string;
  period_to: string;
  income: string;
  spend: string;
  net_savings: string;
  investment_outflow: string;
  cc_payment_outflow: string;
  expected_delta_cash: string;
  actual_delta_cash: string | null;
  is_partial: boolean;
  residual: string | null;
  accounts: AccountReconciliation[];
  suspicious_transfers: SuspiciousTransfer[];
}
