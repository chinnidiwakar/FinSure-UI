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
  | "ppf"
  | "property"
  | "vehicle"
  | "crypto"
  | "other_asset"
  | "other_liability";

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
  current_balance_inr?: string | null;
  fx_missing?: boolean;
  balance_as_of: string | null;
  reconciled?: number | null;
}

export interface TransactionRead {
  id: string;
  txn_date: string;
  txn_time: string | null;
  amount: string;
  fx_currency?: string | null;
  fx_amount?: string | null;
  fx_inr_amount?: string | null;
  txn_type: "standard" | "transfer" | "cc_payment" | "investment" | "loan_payment" | "refund" | string;
  description_raw: string;
  merchant_clean: string | null;
  txn_ref: string | null;
  transfer_pair_id?: string | null;
  category: string | null;
  user_category: string | null;
  notes: string | null;
  nature?: string | null;
  counterparty_id?: string | null;
  account_id: string;
  source: string;
  confidence: string;
  is_pending: boolean;
  observation_count: number;
  needs_review: boolean;
  tags?: TagBrief[];
  recurring_series_id?: string | null;
  reconciled_at?: string | null;
  fx_rate?: string | null;
  fee_amount?: string | null;
  locked_fields?: string[];
}

export interface PaginatedTransactions {
  items: TransactionRead[];
  total: number;
  page: number;
  page_size: number;
  pages?: number;
}

export interface TransferLeg {
  id: string;
  txn_date: string;
  amount: string;
  description_raw: string;
  merchant_clean?: string | null;
  fee_amount?: string | null;
  account_id: string;
  account_label: string;
  txn_type: string;
  category?: string | null;
  user_category?: string | null;
}

export interface TransferMatchRead {
  debit: TransferLeg;
  credit: TransferLeg;
  confidence: "high" | "medium" | "low" | string;
  reason: string;
  amount_diff: string;
  date_diff_days: number;
  suggested_kind: string;
}

export interface ConfirmTransferMatchResult {
  ok: boolean;
  transfer_pair_id: string;
}

export interface MonthlySpendPoint {
  month: string;
  // FinOS MonthlySpend schema: `total` is the absolute spend for the month,
  // `income` the credit total. The *_spend/*_income aliases are kept for
  // older payloads but the backend has always used the short names.
  total?: string | number;
  income?: string | number;
  total_spend?: string | number;
  spend?: string | number;
  total_income?: string | number;
  txn_count?: number;
}

export interface DashboardSummary {
  monthly_spend: MonthlySpendPoint[];
  recent_transactions: TransactionRead[];
  total_transactions: number;
  accounts: HoldingRead[];
  net_worth: string | number;
  net_worth_gross?: string | null;
  net_worth_own?: string | null;
  counterparty_receivable?: string;
  counterparty_payable?: string;
  total_investments: string | number;
  net_worth_as_of: string | null;
  net_worth_synced_at: string | null;
  fx_missing?: boolean;
  unlinked_loan_liabilities?: string | number;
}

export interface InsightRead {
  id: string;
  insight_type: string;
  priority: string;
  status: string;
  title: string;
  body: string;
  dedup_key: string;
  payload: Record<string, unknown>;
  created_at: string;
  acknowledged_at: string | null;
}

export interface CategorySpend {
  category: string;
  total: string | number;
  txn_count: number;
  user_set_count: number;
  pct: number;
  prev_total: string | number;
}

export interface DailySpend {
  day: string;
  total: string | number;
}

export interface SpendSummary {
  month: string;
  total_spend: string | number;
  total_income: string | number;
  prev_total_spend: string | number;
  prev_total_income: string | number;
  daily_spend: DailySpend[];
  prev_daily_spend: DailySpend[];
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

export interface CategoryVsNormal {
  category: string;
  current: string | number;
  prior: string | number;
  normal: string | number;
  delta_vs_prior_pct: number | null;
  delta_vs_normal_pct: number | null;
  direction: "up" | "down" | "flat" | string;
}

export interface SpendingVsNormal {
  month: string;
  window: number;
  current_total: string | number;
  prior_total: string | number;
  normal_total: string | number;
  normal_months: string[];
  categories: CategoryVsNormal[];
  coverage_note: string | null;
}

export interface CategoryDelta {
  category: string;
  current: string | number;
  previous: string | number;
  delta: string | number;
  delta_pct: number | null;
}

export interface MerchantTotal {
  merchant: string;
  total: string | number;
  count: number;
}

export interface ReportOverview {
  from_date: string;
  to_date: string;
  income: string | number;
  expense: string | number;
  net: string | number;
  savings_rate: number | null;
  previous_income: string | number;
  previous_expense: string | number;
  previous_net: string | number;
  categories: CategoryDelta[];
  top_merchants: MerchantTotal[];
}

export interface MonthlyComparison {
  month: string;
  previous_month: string;
  income: string | number;
  expense: string | number;
  net: string | number;
  savings_rate: number | null;
  previous_income: string | number;
  previous_expense: string | number;
  previous_net: string | number;
  categories: CategoryDelta[];
  top_merchants: MerchantTotal[];
}

export interface MonthlyTrendPoint {
  month: string;
  income: string | number;
  expense: string | number;
  net: string | number;
  savings_rate: number | null;
}

export interface ReportPresetRead {
  id: string;
  name: string;
  report_type: string;
  params: Record<string, unknown>;
  created_at: string;
}

export interface MonthlySnapshotRead {
  id: string;
  month: string;
  income: string | number;
  expense: string | number;
  net: string | number;
  savings_rate: number | null;
  net_worth: string | number | null;
  payload: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface FxRateRead {
  id: string | null;
  base: string;
  quote: string;
  rate: string | number;
  as_of_date: string;
  source: string;
}

export interface FxConvertResult {
  amount: string | number;
  from_currency: string;
  to_currency: string;
  converted_amount: string | number;
  rate: string | number | null;
  missing: boolean;
}

export interface FxPreferenceRead {
  display_currency: string;
}

export interface RuleCondition {
  field: string;
  operator: string;
  value: unknown;
}

export interface RuleConditionGroup {
  op: "and" | "or";
  children: Array<RuleCondition | RuleConditionGroup>;
}

export interface SplitAllocation {
  category: string;
  amount?: string | null;
  pct?: number | null;
  subcategory?: string | null;
  notes?: string | null;
}

export interface RuleAction {
  type: string;
  category?: string | null;
  subcategory?: string | null;
  merchant?: string | null;
  notes?: string | null;
  tags?: string[];
  tag_ids?: string[];
  kind?: string | null;
  allocations?: SplitAllocation[];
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
  amount_min: string | null;
  amount_max: string | null;
  amount_exact: string | null;
  priority: number;
  is_active: boolean;
  hit_count: number;
  last_matched_at: string | null;
  created_at: string;
  group_id?: string | null;
  position?: number;
  label?: string | null;
  conditions?: RuleConditionGroup | null;
  actions?: RuleAction[] | null;
}

export interface RuleGroupRead {
  id: string;
  name: string;
  position: number;
  is_active: boolean;
  created_at: string;
}

export interface RuleRunRead {
  id: string;
  person_id: string;
  rule_id: string | null;
  trigger: string;
  scanned: number;
  matched: number;
  changed: number;
  error: string | null;
  started_at: string;
  finished_at: string | null;
  duration_ms: number | null;
}

export interface RuleHealthItem {
  id: string;
  label: string | null;
  category: string;
  source: string;
  is_active: boolean;
  hit_count: number;
  last_matched_at: string | null;
  reason: string;
}

export interface RuleHealthResponse {
  never_matched: RuleHealthItem[];
  recent_errors: RuleHealthItem[];
  similar: RuleHealthItem[];
}

export interface RuleImportResult {
  dry_run: boolean;
  would_create: number;
  created: number;
  skipped_duplicates: number;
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
  bill_type?: string;
  snoozed_until?: string | null;
  is_snoozed?: boolean;
  installment_no?: number | null;
  installment_total?: number | null;
}

export interface PaymentCandidate {
  txn_id: string;
  txn_date: string;
  amount: string | number;
  description: string;
  confidence: "high" | "medium" | "low" | string;
  reason: string;
}

export interface PriceHistoryEntry {
  bill_id: string;
  due_date: string;
  amount_due: string | number;
  status: string;
  paid_at: string | null;
  delta_pct: number | null;
}

export interface CalendarEventRead {
  date: string;
  type: "bill" | "paycheck" | string;
  bill_id?: string | null;
  paycheck_id?: string | null;
  title: string;
  amount: string | number;
  status: string;
  bill_type?: string;
  installment_no?: number | null;
  installment_total?: number | null;
  account_id?: string | null;
}

export interface PaycheckRead {
  id: string;
  label: string;
  amount: string | number;
  cadence: "monthly" | "biweekly" | "weekly" | string;
  next_date: string;
  account_id?: string | null;
  is_active: boolean;
}

export interface CalendarFeedRead {
  token: string | null;
  url: string | null;
}

export interface PortfolioIndexPoint {
  date: string;
  index: number;
  value: string | number;
}

export interface PortfolioRiskMetrics {
  volatility_pct: number | null;
  sharpe: number | null;
  sortino: number | null;
  max_drawdown_pct: number | null;
  peak_date: string | null;
  trough_date: string | null;
  observations: number;
}

export interface HoldingXirr {
  holding_id: string;
  nickname: string;
  xirr_pct: number | null;
  basis: string | null;
  reason: string | null;
}

export interface PortfolioPerformance {
  period: string;
  start_date: string | null;
  end_date: string | null;
  twr_pct: number | null;
  index_series: PortfolioIndexPoint[];
  risk: PortfolioRiskMetrics;
  xirr: HoldingXirr[];
  coverage: {
    snapshot_from: string | null;
    snapshot_to: string | null;
    snapshot_count: number;
    notes: string[];
  };
}

export interface PortfolioXrayCheck {
  id: string;
  title: string;
  status: "ok" | "warn" | "risk" | string;
  value: string;
  detail: string;
}

export interface PortfolioXray {
  checks: PortfolioXrayCheck[];
}

export interface AllocationBucket {
  bucket: string;
  label: string;
  current_value: string | number;
  current_pct: number;
  target_pct: number | null;
  drift_pp: number | null;
  status: "on_track" | "over" | "under" | "no_target" | string;
}

export interface RebalanceAction {
  bucket: string;
  action: "buy" | "sell" | "hold" | string;
  amount_inr: string | number;
}

export interface PortfolioAllocation {
  total_value: string | number;
  buckets: AllocationBucket[];
  rebalance_plan: RebalanceAction[];
  targets_set: boolean;
}

export interface BillsSummary {
  open_count: number;
  overdue_count: number;
  due_soon_count: number;
  overdue_total: string | number;
  due_soon_total: string | number;
}

export interface BillDigest {
  text: string | null;
}

export interface RecurringSeriesRead {
  id: string;
  merchant_label: string;
  direction: "expense" | "income" | string;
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
  expected_amount?: string | null;
  second_amount?: string | null;
  variable_amount?: boolean;
  source_account_id?: string | null;
  next_expected_source?: string;
}

export interface RecurringUpcomingItem {
  series_id: string;
  merchant_label: string;
  due_date: string;
  amount: string;
  direction: string;
  cadence: string;
  status: string;
  source_account_id?: string | null;
  variable_amount?: boolean;
}

export interface RecurringUpcomingList {
  items: RecurringUpcomingItem[];
  income_total: string;
  expense_total: string;
}

export interface RecurringCalendarEvent {
  date: string;
  type: string;
  series_id: string;
  title: string;
  amount: string;
  direction: string;
  cadence: string;
  source_account_id?: string | null;
}

export interface BillAnomalyRead {
  bill_id: string;
  biller: string;
  due_date: string;
  amount_due: string;
  pct_over: number;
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

export interface TypeSummary {
  holding_type: string;
  label: string;
  count: number;
  invested: number;
  current: number;
  pnl: number | null;
  pnl_pct: number | null;
  tracks_returns: boolean;
  last_synced?: string | null;
  last_synced_at: string | null;
}

export interface PortfolioSummary {
  total_invested: number;
  total_current: number;
  total_pnl: number;
  total_pnl_pct: number;
  last_synced: string | null;
  last_synced_at: string | null;
  by_type: TypeSummary[];
  holdings: InvestmentHolding[];
}

export interface NetWorthPoint {
  date: string;
  net_worth: number | string;
  total_assets: number | string;
  total_liabilities: number | string;
}

export interface ProviderCard {
  key: string;
  display_name: string;
  description: string;
  configured: boolean;
  connections: Array<{
    id: string;
    provider: string;
    external_account: string | null;
    status: string;
    auto_sync: boolean;
    last_synced_at: string | null;
    last_error: string | null;
  }>;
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

export interface Counterparty {
  id: string;
  name: string;
  relationship: string | null;
  owed_to_you: string;
  held_by_you: string;
  txn_count: number;
  last_txn_date: string | null;
}

export type MoneyNature =
  | "lending"
  | "reimbursement"
  | "custody"
  | "borrowing"
  | "pass_through";

export interface ReconciliationSummary {
  period_from: string;
  period_to: string;
  income: string;
  spend: string;
  net_savings: string;
  investment_outflow: string;
  cc_payment_outflow: string;
  counterparty_net?: string;
  expected_delta_cash: string;
  actual_delta_cash: string | null;
  is_partial: boolean;
  residual: string | null;
  accounts: AccountReconciliation[];
  suspicious_transfers: SuspiciousTransfer[];
}

export interface MetalRates {
  gold_24k: number;
  gold_22k: number;
  gold_18k: number;
  silver_999: number | null;
  currency: string;
  unit: string;
}

export interface NpsScheme {
  scheme_code: string;
  scheme_name: string;
}

export interface GoldInvoiceUploadResult {
  status: string;
  invoice_no?: string;
  grams?: number;
  metal?: string;
  invested?: number;
}

export interface NpsUploadResult {
  schemes_count: number;
  pran_last4: string;
  tier: string;
  as_of: string;
}

export interface HealthPolicyDetails {
  policy_id?: string;
  total_sum_insured: string | null;
  individual_sum_insured: string | null;
  floater_sum_insured: string | null;
  room_rent_limit: string | null;
  icu_limit: string | null;
  co_payment_percentage: string | null;
  deductible_amount: string | null;
  restoration_benefit: string | null;
  no_claim_bonus: string | null;
  cumulative_bonus: string | null;
  pre_existing_disease_waiting_period: string | null;
  specific_disease_waiting_period: string | null;
  initial_waiting_period: string | null;
  domiciliary_cover: boolean | null;
  day_care_cover: boolean | null;
  ambulance_cover: string | null;
  maternity_cover: string | null;
  organ_donor_cover: boolean | null;
  consumables_cover: boolean | null;
  network_hospital_information: string | null;
  policy_wording_version: string | null;
}

export interface LifePolicyDetails {
  policy_id?: string;
  plan_name: string | null;
  plan_number: string | null;
  basic_sum_assured: string | null;
  policy_term_years: number | null;
  premium_paying_term_years: number | null;
  commencement_age: number | null;
  maturity_age: number | null;
  guaranteed_benefits: string | null;
  declared_bonus: string | null;
  vested_bonus: string | null;
  terminal_bonus: string | null;
  survival_benefits: string | null;
  maturity_benefit_estimate: string | null;
  surrender_value: string | null;
  loan_eligibility: boolean | null;
  loan_amount: string | null;
  nominee_information: string | null;
}

export interface PolicyMemberCreate {
  person_name: string;
  relationship: "self" | "spouse" | "child" | "parent" | "other";
  date_of_birth?: string | null;
  member_type?: string | null;
  individual_sum_insured?: string | number | null;
  notes?: string | null;
}

export interface PolicyMember extends PolicyMemberCreate {
  id: string;
  policy_id: string;
  linked_person_id?: string | null;
  coverage_start_date?: string | null;
  coverage_end_date?: string | null;
}

export interface PolicyDataSource {
  id: string;
  policy_id: string;
  field_name: string;
  source_type: string;
  source_reference: string | null;
  source_timestamp: string | null;
  verified_at: string | null;
  valid_until: string | null;
  confidence_score: string | null;
  verification_status: string;
  extracted_value: string | null;
}

export interface PolicyVerificationEvent {
  id: string;
  policy_id: string;
  field_name: string;
  previous_value: string | null;
  proposed_value: string | null;
  accepted_value: string | null;
  source_type: string;
  source_reference: string | null;
  event_type: string;
  detected_at: string;
  confirmed_at: string | null;
  confirmed_by: string | null;
  verification_status: string;
}

export interface InsurancePolicy {
  id: string;
  person_id: string;
  provider: string;
  policy_number_masked: string | null;
  policy_name: string;
  policy_category: "health" | "life" | "other";
  policy_type: string;
  policy_owner: string;
  commencement_date: string | null;
  expiry_date: string | null;
  maturity_date: string | null;
  sum_assured: string | null;
  premium_amount: string | null;
  premium_frequency: string;
  next_premium_date: string | null;
  grace_period_days: number | null;
  policy_status: string;
  currency: string;
  notes: string | null;
  verification_status: string;
  last_verified_at: string | null;
  last_verified_source: string | null;
  member_count: number;
  created_at: string;
  updated_at: string;
}

export interface InsurancePolicyDetail extends InsurancePolicy {
  health_details: HealthPolicyDetails | null;
  life_details: LifePolicyDetails | null;
  members: PolicyMember[];
  data_sources: PolicyDataSource[];
  verification_events: PolicyVerificationEvent[];
}

export interface InsurancePolicyCreate {
  provider: string;
  policy_number?: string | null;
  policy_name: string;
  policy_category: "health" | "life" | "other";
  policy_type: string;
  policy_owner: string;
  commencement_date?: string | null;
  expiry_date?: string | null;
  maturity_date?: string | null;
  sum_assured?: string | number | null;
  premium_amount?: string | number | null;
  premium_frequency?: string;
  next_premium_date?: string | null;
  grace_period_days?: number | null;
  policy_status?: string;
  notes?: string | null;
  health_details?: Partial<HealthPolicyDetails> | null;
  life_details?: Partial<LifePolicyDetails> | null;
}

export interface InsuranceDashboard {
  total_policies: number;
  active_policies: number;
  total_health_cover: string;
  total_life_cover: string;
  annual_premium_commitment: string;
  single_premium_total: string;
  covered_members_count: number;
  verified_policies: number;
  review_due_policies: number;
  unverified_policies: number;
  conflicting_policies: number;
  upcoming_premiums: InsurancePolicy[];
  upcoming_renewals: InsurancePolicy[];
}

export interface PolicyPremium {
  id: string;
  policy_id: string;
  due_date: string;
  expected_amount: string;
  actual_amount: string | null;
  paid_date: string | null;
  payment_status: string;
  payment_method: string | null;
  transaction_id: string | null;
  bill_id: string | null;
  receipt_document_id: string | null;
  insurer_reference: string | null;
  source: string;
  created_at: string;
  updated_at: string;
}

export interface PolicyPremiumCreate {
  due_date: string;
  expected_amount: string | number;
  actual_amount?: string | number | null;
  paid_date?: string | null;
  payment_status?: string;
  payment_method?: string | null;
  insurer_reference?: string | null;
}

export interface PremiumReconcileSuggestion {
  premium_id: string;
  policy_id: string;
  policy_name: string;
  provider: string;
  due_date: string;
  expected_amount: string;
  transaction_id: string;
  txn_date: string;
  txn_amount: string;
  txn_description: string;
  confidence: number;
  reason: string;
}

export interface PremiumReconcileResult {
  auto_reconciled: PolicyPremium[];
  suggestions: PremiumReconcileSuggestion[];
}

export interface PolicyDocument {
  id: string;
  policy_id: string;
  document_type: string;
  document_name: string;
  content_type: string | null;
  file_size: number | null;
  issue_date: string | null;
  expiry_date: string | null;
  uploaded_at: string;
  source: string;
  verification_status: string;
  metadata_?: Record<string, unknown> | null;
}

export interface VerificationSummary {
  total_policies: number;
  verified: number;
  recently_updated: number;
  review_due: number;
  unverified: number;
  conflicting_data: number;
  expired_information: number;
  pending_events: PolicyVerificationEvent[];
}

export interface UploadResult {
  filename: string;
  parser: string;
  parser_label?: string | null;
  inserted: number;
  skipped: number;
  document_id?: string | null;
  vault_status?: string | null;
}

export interface StatementDocumentRead {
  id: string;
  filename: string;
  source: "upload" | "email" | string;
  content_type?: string | null;
  file_size: number;
  sha256: string;
  statement_period?: string | null;
  parser_name?: string | null;
  parser_label?: string | null;
  status: "parsed" | "needs_account" | "needs_review" | "unsupported" | "failed" | string;
  error?: string | null;
  inserted: number;
  skipped: number;
  holding_id?: string | null;
  holding_nickname?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CsvProfile {
  id: string;
  name: string;
  mapping: Record<string, string | null>;
  date_format: string;
  amount_mode: string;
  created_at: string;
  updated_at: string;
}

export interface PPFStatementSyncResult {
  created: number;
  updated: number;
  rows_synced: number;
  as_of: string;
  closing_balance: number;
}

export interface RecurringSyncResult {
  detected: number;
  high: number;
  medium: number;
  uncertain: number;
  adjudicated: number;
}

export interface RecurringList {
  active: RecurringSeriesRead[];
  candidates: RecurringSeriesRead[];
}

export interface IngestEvent {
  id: string;
  channel: string;
  person_id: string | null;
  status: string;
  sender: string | null;
  subject: string | null;
  raw_body: string | null;
  bank: string | null;
  last4: string | null;
  amount: string | null;
  direction: string | null;
  txn_ref: string | null;
  error: string | null;
  txn_id: string | null;
  external_id: string | null;
  received_at: string | null;
  processed_at: string;
}

export type UnsupportedClassification = "unrouted" | "parser_drift" | "noise";

export interface UnsupportedSender {
  channel: string;
  sender: string;
  count: number;
  last_seen: string;
  sample_subject: string | null;
  sample_raw_body: string | null;
  parser_candidate: boolean;
  classification: UnsupportedClassification;
  txn_signal: string | null;
}

export interface UnknownAccount {
  bank: string;
  last4: string;
  account_kind: string;
  institution: string;
  suggested_nickname: string;
  count: number;
  sample_amount: string | null;
  sample_direction: string | null;
  last_seen: string;
  sample_raw_body: string | null;
  sample_sender: string | null;
  sample_subject: string | null;
}

export interface ReconcileResult {
  recovered: number;
  still_skipped: number;
  errors: number;
  remaining?: number;
  sms_recovered?: number;
  sms_still_skipped?: number;
  sms_errors?: number;
  error_details?: string[];
}

export interface SmsSenderRule {
  id: string;
  sender_pattern: string;
  provider: string;
  kind: "bank" | "wallet" | string;
  is_active: boolean;
}

export interface SMSStatus {
  configured: boolean;
  has_token: boolean;
}

export interface McpOAuthGrant {
  id: string;
  client_name: string;
  scopes: string;
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
}

export interface StatementSecretsStatus {
  dob_set: boolean;
  overrides_count: number;
}

export interface HoldingSecretStatus {
  name_on_card_set: boolean;
  password_set: boolean;
}

export interface GrowwStatus {
  configured: boolean;
  last_synced_at: string | null;
  holdings_count: number;
}

export interface MFCentralStatus {
  configured: boolean;
  pan_masked: string | null;
  last_synced_at: string | null;
  holdings_count: number;
  token_connected: boolean;
}

export interface Connection {
  id: string;
  provider: string;
  external_account: string | null;
  status: string;
  auto_sync: boolean;
  last_synced_at: string | null;
  last_error: string | null;
}

export interface EmailMessage {
  gmail_msg_id: string;
  status: string;
  sender: string | null;
  subject: string | null;
  error: string | null;
  txn_id: string | null;
  received_at: string | null;
  processed_at: string | null;
}

export interface SyncResult {
  created: number;
  updated: number;
  skipped: number;
  as_of: string;
  total_invested: number;
  total_current: number;
  total_pnl: number;
}

export type CategoryRuleWritable = Omit<
  CategoryRuleRead,
  "id" | "created_at" | "person_id" | "source" | "hit_count" | "last_matched_at"
>;

export interface CategoryApplyResult {
  rules_applied: number;
  llm_applied: number;
  total_updated: number;
  llm_skipped_reason: string | null;
}

export interface DuplicatePairRead {
  id: string;
  keep: TransactionRead;
  drop: TransactionRead;
  confidence: "high" | "medium" | string;
  reason: string;
  amount_diff: string;
  date_diff_days: number;
}

export interface InviteCodeRead {
  id: string;
  code_prefix: string;
  label: string | null;
  max_uses: number;
  use_count: number;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
  status: "active" | "revoked" | "expired" | "exhausted" | string;
}

export interface InviteCodeCreated extends InviteCodeRead {
  code: string;
}

export interface SignupSettings {
  signups_enabled: boolean;
  env_code_configured: boolean;
}

export interface AppearanceSettings {
  theme_switching_enabled: boolean;
}

export interface ImportBackupResult {
  accounts_imported: number;
  investments_imported: number;
  transactions_imported: number;
  transactions_skipped: number;
  bills_imported: number;
  rules_imported: number;
}

export interface RulePreviewSample {
  id: string;
  txn_date: string;
  description_raw: string;
  merchant_clean: string | null;
  amount: string;
  current_category: string | null;
  result_category?: string | null;
  result_merchant?: string | null;
  result_notes?: string | null;
  result_txn_type?: string | null;
  result_tags?: string[] | null;
  winning_rule_id?: string | null;
  winning_rule_label?: string | null;
}

export interface RulePreviewResult {
  match_count: number;
  samples: RulePreviewSample[];
}

export interface BudgetRead {
  id: string;
  category: string;
  monthly_limit: string;
  alert_threshold_pct: number;
  month: string;
  spent: string;
  remaining: string;
  pct_used: number;
  is_warning: boolean;
  is_over: boolean;
  updated_at: string;
}

export interface GoalPledgeRead {
  id: string;
  holding_id: string;
  holding_nickname: string;
  pledge_pct: string;
  holding_value: string;
  pledged_value: string;
}

export interface GoalRead {
  id: string;
  name: string;
  target_amount: string;
  target_date: string | null;
  color: string | null;
  notes: string | null;
  is_completed: boolean;
  current_amount: string;
  remaining: string;
  pct_complete: number;
  pledges: GoalPledgeRead[];
  created_at: string;
}

export interface TagBrief {
  id: string;
  name: string;
  color: string | null;
}

export interface TagRead {
  id: string;
  name: string;
  color: string | null;
  txn_count: number;
  created_at: string;
}

export interface SplitItemRead {
  id: string;
  transaction_id: string;
  amount: string;
  category: string;
  subcategory: string | null;
  notes: string | null;
}

export interface AttachmentRead {
  id: string;
  transaction_id: string;
  filename: string;
  content_type: string;
  file_size: number;
  created_at: string;
}

export interface PriceChangeAlert {
  series_id: string;
  merchant_label: string;
  previous_amount: string;
  latest_amount: string;
  delta_amount: string;
  delta_pct: number;
  last_seen: string | null;
}

export interface SparklinePoint {
  date: string;
  value: string;
}

// #12 TOTP MFA
export interface MfaStatus {
  enabled: boolean;
  backup_codes_remaining: number;
  enabled_at: string | null;
}

export interface MfaSetupResponse {
  secret: string;
  otpauth_uri: string;
  issuer: string;
}

export interface MfaEnableResponse {
  enabled: boolean;
  backup_codes: string[];
}

export interface MfaLoginChallenge {
  mfa_required: true;
  challenge_token: string;
}

// #13 Loans / EMI Tracker
export interface LoanRead {
  id: string;
  name: string;
  lender: string | null;
  loan_type: "home" | "car" | "personal" | "education" | "gold" | "credit_line" | "other" | string;
  principal_amount: string;
  outstanding_balance: string;
  annual_interest_rate: string;
  tenure_months: number;
  start_date: string;
  emi_amount: string;
  emi_day: number;
  holding_id: string | null;
  notes: string | null;
  is_active: boolean;
  paid_pct: number;
  months_remaining: number;
  total_interest_remaining: string;
  payoff_date: string | null;
}

export interface LoansSummary {
  loans: LoanRead[];
  total_outstanding: string;
  total_monthly_emi: string;
  total_interest_remaining: string;
}

export interface AmortizationRow {
  month: number;
  date: string;
  emi: string;
  principal: string;
  interest: string;
  balance: string;
}

// #14 Retirement / FIRE Planner
export interface RetirementPlanInput {
  current_age: number;
  retirement_age: number;
  life_expectancy: number;
  current_corpus: string | number;
  monthly_contribution: string | number;
  monthly_expense_today: string | number;
  expected_return_pct: string | number;
  return_volatility_pct: string | number;
  inflation_pct: string | number;
  safe_withdrawal_pct: string | number;
}

export interface MonteCarloRequest {
  plan: RetirementPlanInput;
  simulations?: number;
  seed?: number;
}

export interface MonteCarloPoint {
  age: number;
  year: number;
  phase: "accumulation" | "retirement" | string;
  p10: string;
  p25: string;
  p50: string;
  p75: string;
  p90: string;
  fire_target: string;
  annual_contribution: string;
  annual_expense_nominal: string;
}

export interface MonteCarloResponse {
  plan: RetirementPlanInput;
  simulations: number;
  seed: number;
  years_to_retirement: number;
  fire_number: string;
  success_probability_pct: number;
  median_corpus_at_retirement: string;
  p10_corpus_at_retirement: string;
  p90_corpus_at_retirement: string;
  probability_reaching_fire_target_pct: number;
  median_years_corpus_lasts: number;
  on_track_median: boolean;
  projection: MonteCarloPoint[];
  assumptions_note: string;
}

export interface RetirementProjectionPoint {
  age: number;
  year: number;
  phase: "accumulation" | "retirement" | string;
  corpus: string;
  fire_target: string;
  annual_contribution: string;
  annual_expense_nominal: string;
}

export interface RetirementProjection {
  plan: RetirementPlanInput;
  years_to_retirement: number;
  fire_number: string;
  projected_corpus_at_retirement: string;
  surplus_or_shortfall: string;
  monthly_expense_at_retirement: string;
  years_corpus_lasts: number;
  on_track: boolean;
  projection: RetirementProjectionPoint[];
}

// #15 Web Push Notifications
export interface WebPushConfig {
  enabled: boolean;
  vapid_public_key: string | null;
  subscription_count: number;
}

export interface WebPushSubscriptionRead {
  id: string;
  endpoint: string;
  user_agent: string | null;
  notify_bills: boolean;
  notify_large_txns: boolean;
  notify_price_changes: boolean;
  created_at: string;
  last_seen_at: string;
}
