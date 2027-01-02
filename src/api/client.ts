import type {
  AmortizationRow,
  AttachmentRead,
  BillRead,
  BillDigest,
  BillsSummary,
  BreakdownRow,
  BudgetRead,
  CashflowSummary,
  CategoryApplyResult,
  CategoryRuleRead,
  RuleAction,
  RuleConditionGroup,
  RuleGroupRead,
  RuleHealthResponse,
  RuleImportResult,
  RuleRunRead,
  Connection,
  Counterparty,
  DashboardSummary,
  DuplicatePairRead,
  EmailMessage,
  GoalRead,
  GoldInvoiceUploadResult,
  GrowwStatus,
  HoldingRead,
  HoldingSecretStatus,
  ImportBackupResult,
  IngestEvent,
  InsightRead,
  InsuranceDashboard,
  InsurancePolicy,
  InsurancePolicyCreate,
  InsurancePolicyDetail,
  InviteCodeCreated,
  InviteCodeRead,
  LoanRead,
  LoansSummary,
  McpOAuthGrant,
  MfaEnableResponse,
  MonteCarloRequest,
  MonteCarloResponse,
  MfaLoginChallenge,
  MfaSetupResponse,
  MfaStatus,
  MFCentralStatus,
  MetalRates,
  NetWorthPoint,
  NpsScheme,
  NpsUploadResult,
  PaginatedTransactions,
  PersonInfo,
  PolicyDocument,
  PolicyMember,
  PolicyMemberCreate,
  PolicyPremium,
  PolicyPremiumCreate,
  PolicyVerificationEvent,
  PortfolioSummary,
  PPFStatementSyncResult,
  PremiumReconcileResult,
  PriceChangeAlert,
  ProviderCard,
  ReconcileResult,
  ReconciliationSummary,
  RecurringList,
  RecurringUpcomingList,
  RecurringCalendarEvent,
  BillAnomalyRead,
  RecurringSeriesRead,
  RecurringSyncResult,
  RetirementPlanInput,
  RetirementProjection,
  RulePreviewResult,
  SignupSettings,
  AppearanceSettings,
  SMSStatus,
  SmsSenderRule,
  SparklinePoint,
  SpendSummary,
  SpendingVsNormal,
  ReportOverview,
  MonthlyComparison,
  MonthlyTrendPoint,
  ReportPresetRead,
  MonthlySnapshotRead,
  FxRateRead,
  FxConvertResult,
  FxPreferenceRead,
  SplitItemRead,
  StatementSecretsStatus,
  SyncResult,
  TagRead,
  TransactionRead,
  TransferMatchRead,
  ConfirmTransferMatchResult,
  UnknownAccount,
  VerificationSummary,
  UnsupportedSender,
  UploadResult,
  StatementDocumentRead,
  CsvProfile,
  PaymentCandidate,
  PriceHistoryEntry,
  CalendarEventRead,
  PaycheckRead,
  CalendarFeedRead,
  PortfolioPerformance,
  PortfolioXray,
  PortfolioAllocation,
  WebPushConfig,
  WebPushSubscriptionRead,
  ZerodhaStatus,
  ZerodhaSyncResult,
} from "./types";

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

const DEFAULT_API_BASE = import.meta.env.VITE_API_BASE ?? "/api/v1";
const SERVER_URL_STORAGE_KEY = "finos_server_url";

/**
 * Normalize a user-supplied FinOS server URL. Returns "" when cleared (to use
 * the default same-origin proxy), or a normalized http(s) URL without trailing
 * slashes; returns null when invalid.
 */
export function normalizeServerUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.toString().replace(/\/+$/, "");
  } catch {
    return null;
  }
}

export function getServerUrl(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(SERVER_URL_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function setServerUrl(raw: string): string {
  const normalized = normalizeServerUrl(raw);
  if (normalized === null) {
    throw new Error("Enter a valid http:// or https:// server URL");
  }
  if (typeof window !== "undefined") {
    if (normalized) {
      window.localStorage.setItem(SERVER_URL_STORAGE_KEY, normalized);
    } else {
      window.localStorage.removeItem(SERVER_URL_STORAGE_KEY);
    }
  }
  return normalized;
}

export function getApiBase(): string {
  const custom = getServerUrl();
  if (!custom) return DEFAULT_API_BASE;
  if (custom.endsWith("/v1") || custom.endsWith("/api/v1")) return custom;
  return `${custom}/v1`;
}

let unauthorizedHandler: (() => void) | null = null;
export function setUnauthorizedHandler(fn: (() => void) | null) {
  unauthorizedHandler = fn;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${getApiBase()}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    if (typeof data === "object" && data !== null && "detail" in data) {
      const rawDetail = (data as { detail: unknown }).detail;
      if (typeof rawDetail === "string") {
        detail = rawDetail;
      } else if (Array.isArray(rawDetail)) {
        detail = rawDetail
          .map((item) => {
            if (typeof item === "string") return item;
            if (typeof item === "object" && item !== null && "msg" in item) {
              const loc = Array.isArray((item as { loc?: unknown[] }).loc)
                ? (item as { loc: unknown[] }).loc.filter((p) => p !== "body").join(".")
                : "";
              const msg = String((item as { msg: unknown }).msg);
              return loc ? `${loc}: ${msg}` : msg;
            }
            return JSON.stringify(item);
          })
          .join("; ");
      } else if (rawDetail !== null && rawDetail !== undefined) {
        detail = JSON.stringify(rawDetail);
      }
    }
    if (res.status === 401 && unauthorizedHandler) {
      const isAuthPath = path === "/auth/me" || path === "/auth/login" || path === "/auth/signup";
      if (!isAuthPath) unauthorizedHandler();
    }
    throw new ApiError(res.status, detail);
  }

  return data as T;
}

function qs(params: Record<string, string | number | boolean | string[] | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    if (Array.isArray(v)) {
      v.forEach((item) => sp.append(k, item));
    } else {
      sp.set(k, String(v));
    }
  }
  const str = sp.toString();
  return str ? `?${str}` : "";
}

export const finosApi = {
  // Auth
  me: () => request<PersonInfo | null>("/auth/me"),
  login: (email: string, password: string) =>
    request<PersonInfo | MfaLoginChallenge>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  verifyMfaLogin: (challenge_token: string, code: string) =>
    request<PersonInfo>("/auth/mfa/verify-login", {
      method: "POST",
      body: JSON.stringify({ challenge_token, code }),
    }),
  signup: (payload: {
    name: string;
    email: string;
    password: string;
    invite_code: string;
  }) =>
    request<PersonInfo>("/auth/signup", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  logout: () => request<{ ok: boolean }>("/auth/logout", { method: "POST" }),
  changePassword: (current_password: string, new_password: string) =>
    request<{ ok: boolean }>("/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ current_password, new_password }),
    }),

  // Dashboard & Spend
  dashboardSummary: () => request<DashboardSummary>("/dashboard/summary"),
  spendSummary: (month: string) => request<SpendSummary>(`/spend/summary${qs({ month })}`),
  spendingVsNormal: (month: string, window = 3) =>
    request<SpendingVsNormal>(`/reports/spending-vs-normal${qs({ month, window })}`),
  reportOverview: (from: string, to: string) =>
    request<ReportOverview>(`/reports/overview${qs({ from, to })}`),
  monthlyComparison: (month: string) =>
    request<MonthlyComparison>(`/reports/monthly-comparison${qs({ month })}`),
  monthlyTrend: (months = 12, endMonth?: string) =>
    request<MonthlyTrendPoint[]>(`/reports/monthly-trend${qs({ months, end_month: endMonth })}`),
  reportPresets: () => request<ReportPresetRead[]>("/reports/presets"),
  saveReportPreset: (body: { name: string; report_type: string; params: Record<string, unknown> }) =>
    request<ReportPresetRead>("/reports/presets", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  deleteReportPreset: (id: string) =>
    request<void>(`/reports/presets/${id}`, { method: "DELETE" }),
  monthlySnapshots: (month?: string, refresh = false, limit = 12) =>
    request<MonthlySnapshotRead[]>(`/reports/snapshots${qs({ month, refresh, limit })}`),
  fxRates: () => request<FxRateRead[]>("/fx/rates"),
  setFxRate: (currency: string, rate: number, as_of_date?: string) =>
    request<FxRateRead>(`/fx/rates/${currency}`, {
      method: "PUT",
      body: JSON.stringify({ rate, as_of_date }),
    }),
  refreshFxRates: () =>
    request<{ written: number }>("/fx/refresh", { method: "POST" }),
  convertFx: (amount: number, from_currency: string, to_currency: string) =>
    request<FxConvertResult>(`/fx/convert${qs({ amount, from_currency, to_currency })}`),
  fxPreferences: () => request<FxPreferenceRead>("/fx/preferences"),
  updateFxPreferences: (display_currency: string) =>
    request<FxPreferenceRead>("/fx/preferences", {
      method: "PATCH",
      body: JSON.stringify({ display_currency }),
    }),
  spendCashflow: (month: string) => request<CashflowSummary>(`/spend/cashflow${qs({ month })}`),
  spendBreakdown: (params: {
    month: string;
    group_by: "merchant" | "subcategory";
    category?: string;
    limit?: number;
  }) => request<BreakdownRow[]>(`/spend/breakdown${qs(params)}`),
  spendConfirmAll: (month: string) =>
    request<{ confirmed: number }>(`/spend/confirm-all${qs({ month })}`, { method: "POST" }),
  spendTransactions: (params: {
    month: string;
    category?: string;
    review?: boolean;
    sort?: "date" | "amount";
    txn_type_filter?: string;
    page?: number;
    page_size?: number;
  }) => request<PaginatedTransactions>(`/spend/transactions${qs(params)}`),

  // Holdings / Accounts
  holdings: (accountsOnly = false) =>
    request<HoldingRead[]>(`/holdings${qs({ accounts_only: accountsOnly })}`),
  holding: (id: string) => request<HoldingRead>(`/holdings/${id}`),
  createHolding: (payload: {
    holding_type: string;
    nickname: string;
    institution?: string | null;
    currency?: string;
    is_asset?: boolean;
    metadata?: Record<string, unknown>;
  }) =>
    request<HoldingRead>("/holdings", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateHolding: (
    id: string,
    payload: {
      nickname?: string;
      institution?: string | null;
      is_active?: boolean;
      metadata?: Record<string, unknown>;
    }
  ) =>
    request<HoldingRead>(`/holdings/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteHolding: (id: string) =>
    request<void>(`/holdings/${id}`, { method: "DELETE" }),
  addValuation: (id: string, value: number | string, as_of_date?: string) =>
    request<HoldingRead>(`/holdings/${id}/valuations`, {
      method: "POST",
      body: JSON.stringify({ value: String(value), as_of_date }),
    }),
  autoValuation: (id: string) =>
    request<HoldingRead>(`/holdings/${id}/valuations/auto`, { method: "POST" }),
  metalsRates: () => request<MetalRates>("/holdings/metals/rates"),
  goldAddPurchase: (
    id: string,
    body: { grams: number; total_cost_inr: number; purchase_date?: string }
  ) =>
    request<HoldingRead>(`/holdings/${id}/gold/add-purchase`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  goldUploadInvoice: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return request<GoldInvoiceUploadResult>("/holdings/gold/upload-invoice", {
      method: "POST",
      body: fd,
    });
  },
  npsSchemes: (q = "") => request<NpsScheme[]>(`/holdings/nps/schemes${qs({ q })}`),
  npsRefreshAll: () =>
    request<{ updated: number }>("/holdings/nps/refresh-all", { method: "POST" }),
  npsUploadStatement: (file: File, password?: string) => {
    const fd = new FormData();
    fd.append("file", file);
    if (password) fd.append("password", password);
    return request<NpsUploadResult>("/holdings/nps/upload", {
      method: "POST",
      body: fd,
    });
  },

  // Transactions
  transactions: (params: {
    txn_id?: string;
    account_id?: string;
    from_date?: string;
    to_date?: string;
    search?: string;
    categories?: string[];
    needs_review?: boolean;
    tag_id?: string;
    txn_type?: string;
    amount_min?: string;
    amount_max?: string;
    merchant?: string;
    reconciled?: boolean;
    page?: number;
    page_size?: number;
  }) => request<PaginatedTransactions>(`/transactions${qs(params)}`),
  transactionsExportUrl: (params: {
    txn_id?: string;
    account_id?: string;
    from_date?: string;
    to_date?: string;
    search?: string;
    categories?: string[];
    needs_review?: boolean;
    tag_id?: string;
    txn_type?: string;
    amount_min?: string;
    amount_max?: string;
    merchant?: string;
    reconciled?: boolean;
  }) => `${getApiBase()}/transactions/export${qs(params)}`,
  bulkUpdateTransactions: (body: {
    ids: string[];
    user_category?: string;
    notes?: string | null;
    merchant?: string | null;
    tag_ids?: string[];
    tag_op?: "replace" | "add" | "remove";
    reconciled?: boolean;
  }) =>
    request<{ updated: number }>("/transactions/bulk", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  bulkDeleteTransactions: (ids: string[]) =>
    request<{ deleted: number }>("/transactions/bulk-delete", {
      method: "POST",
      body: JSON.stringify({ ids }),
    }),
  linkTransfer: (txn_id: string, counter_txn_id: string) =>
    request<TransactionRead>("/transactions/link-transfer", {
      method: "POST",
      body: JSON.stringify({ txn_id, counter_txn_id }),
    }),
  unlinkTransfer: (txn_id: string) =>
    request<TransactionRead>("/transactions/unlink-transfer", {
      method: "POST",
      body: JSON.stringify({ txn_id }),
    }),
  transferCandidates: (txnId: string) =>
    request<TransactionRead[]>(`/transactions/${txnId}/transfer-candidates`),
  transferMatches: (limit = 50) =>
    request<TransferMatchRead[]>(`/transfer-matches${qs({ limit })}`),
  confirmTransferMatch: (debit_id: string, credit_id: string, kind?: string, fee_amount?: number) =>
    request<ConfirmTransferMatchResult>("/transfer-matches/confirm", {
      method: "POST",
      body: JSON.stringify({ debit_id, credit_id, kind, fee_amount }),
    }),
  rejectTransferMatch: (txn_a_id: string, txn_b_id: string) =>
    request<{ ok: boolean }>("/transfer-matches/reject", {
      method: "POST",
      body: JSON.stringify({ txn_a_id, txn_b_id }),
    }),
  updateTransactionCategory: (txnId: string, user_category: string) =>
    request<TransactionRead>(`/transactions/${txnId}/category`, {
      method: "PATCH",
      body: JSON.stringify({ user_category }),
    }),
  updateTransactionNotes: (txnId: string, notes: string | null) =>
    request<TransactionRead>(`/transactions/${txnId}/notes`, {
      method: "PATCH",
      body: JSON.stringify({ notes }),
    }),
  createTransaction: (body: {
    account_id: string;
    txn_date: string;
    amount: number;
    direction: "debit" | "credit";
    description: string;
    merchant?: string | null;
    category?: string | null;
    txn_type?: "standard" | "transfer" | "cc_payment" | "refund";
    notes?: string | null;
    counter_account_id?: string | null;
    fx_currency?: string | null;
    fx_amount?: number | null;
    fx_inr_amount?: number | null;
    fx_rate?: number | null;
    fee_amount?: number | null;
  }) =>
    request<TransactionRead>("/transactions", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateTransaction: (
    txnId: string,
    body: {
      txn_date?: string;
      amount?: number;
      direction?: "debit" | "credit";
      description?: string;
      merchant?: string | null;
      category?: string | null;
      notes?: string | null;
      fee_amount?: number | null;
      fx_rate?: number | null;
      fx_currency?: string | null;
      fx_amount?: number | null;
      fx_inr_amount?: number | null;
    }
  ) =>
    request<TransactionRead>(`/transactions/${txnId}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  nameSuggestions: (q: string, accountId?: string) =>
    request<string[]>(`/transactions/name-suggestions${qs({ q, account_id: accountId })}`),
  markTransactionRecurring: (txnId: string, cadence = "monthly") =>
    request<TransactionRead>(`/transactions/${txnId}/recurring`, {
      method: "POST",
      body: JSON.stringify({ cadence }),
    }),
  unmarkTransactionRecurring: (txnId: string) =>
    request<TransactionRead>(`/transactions/${txnId}/recurring`, { method: "DELETE" }),
  setTransactionReconciled: (txnId: string, reconciled: boolean) =>
    request<TransactionRead>(`/transactions/${txnId}/reconciled`, {
      method: "PATCH",
      body: JSON.stringify({ reconciled }),
    }),
  deleteTransaction: (txnId: string) =>
    request<{ deleted: number }>(`/transactions/${txnId}`, {
      method: "DELETE",
    }),
  updateTransactionNature: (
    txnId: string,
    body: {
      nature: string | null;
      counterparty_id?: string | null;
      counterparty_name?: string | null;
    }
  ) =>
    request<TransactionRead>(`/transactions/${txnId}/nature`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  // Counterparties ("Not my money")
  counterparties: () => request<Counterparty[]>("/counterparties"),
  createCounterparty: (body: { name: string; relationship?: string | null }) =>
    request<Counterparty>("/counterparties", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateCounterparty: (id: string, body: { name?: string; relationship?: string | null }) =>
    request<Counterparty>(`/counterparties/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  deleteCounterparty: (id: string) =>
    request<void>(`/counterparties/${id}`, { method: "DELETE" }),

  // Categories & Rules
  standardCategories: () => request<string[]>("/categories/standard"),
  usedCategories: () => request<string[]>("/categories/used"),
  categoryRules: () => request<CategoryRuleRead[]>("/categories/rules"),
  createCategoryRule: (payload: {
    pattern?: string;
    pattern_type?: string;
    category?: string | null;
    subcategory?: string | null;
    merchant_clean?: string | null;
    amount_min?: string | null;
    amount_max?: string | null;
    amount_exact?: string | null;
    priority?: number;
    is_active?: boolean;
    label?: string | null;
    group_id?: string | null;
    position?: number;
    conditions?: RuleConditionGroup | null;
    actions?: RuleAction[] | null;
  }) =>
    request<CategoryRuleRead>("/categories/rules", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  categoryRuleGroups: () => request<RuleGroupRead[]>("/categories/rule-groups"),
  createCategoryRuleGroup: (name: string, position = 0) =>
    request<RuleGroupRead>("/categories/rule-groups", {
      method: "POST",
      body: JSON.stringify({ name, position }),
    }),
  updateCategoryRuleGroup: (id: string, body: { name?: string; position?: number; is_active?: boolean }) =>
    request<RuleGroupRead>(`/categories/rule-groups/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  deleteCategoryRuleGroup: (id: string) =>
    request<void>(`/categories/rule-groups/${id}`, { method: "DELETE" }),
  reorderCategoryRules: (items: Array<{ id: string; group_id?: string | null; position?: number }>) =>
    request<CategoryRuleRead[]>("/categories/rules/reorder", {
      method: "PUT",
      body: JSON.stringify({ items }),
    }),
  categoryRuleRuns: (ruleId?: string, limit = 50) =>
    request<RuleRunRead[]>(
      ruleId ? `/categories/rules/${ruleId}/runs${qs({ limit })}` : `/categories/rules/runs${qs({ limit })}`
    ),
  categoryRuleHealth: () => request<RuleHealthResponse>("/categories/rules/health"),
  exportCategoryRules: () => request<CategoryRuleRead[]>("/categories/rules/export"),
  importCategoryRules: (rules: unknown[], dryRun = false) =>
    request<RuleImportResult>(`/categories/rules/import${qs({ dry_run: dryRun })}`, {
      method: "POST",
      body: JSON.stringify({ rules, dry_run: dryRun }),
    }),
  customCategories: () => request<Array<{ id: string; name: string }>>("/categories/custom"),
  createCustomCategory: (name: string) =>
    request<{ id: string; name: string }>("/categories/custom", {
      method: "POST",
      body: JSON.stringify({ name }),
    }),
  renameCustomCategory: (id: string, name: string) =>
    request<{ id: string; name: string }>(`/categories/custom/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ name }),
    }),
  deleteCustomCategory: (id: string) =>
    request<void>(`/categories/custom/${id}`, { method: "DELETE" }),
  merchants: () => request<Array<{ id: string; person_id: string | null; canonical_name: string; default_category: string | null; aliases?: string[] }>>("/merchants"),
  merchantMatches: (id: string, offset = 0) =>
    request<{ items: Array<{ id: string; txn_date: string; description_raw: string; merchant_clean: string | null; amount: string }>; total: number }>(
      `/merchants/${id}/matches${qs({ limit: 100, offset })}`,
    ),
  applyMerchantMatches: (id: string, ids: string[]) =>
    request<{ updated: number }>(`/merchants/${id}/apply`, {
      method: "POST",
      body: JSON.stringify({ ids }),
    }),
  createMerchant: (body: { canonical_name: string; default_category?: string | null; aliases?: string[] }) =>
    request<{ id: string; canonical_name: string }>("/merchants", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateMerchant: (id: string, body: { canonical_name?: string; default_category?: string | null; aliases?: string[] }) =>
    request<{ id: string; canonical_name: string }>(`/merchants/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  deleteMerchant: (id: string) => request<void>(`/merchants/${id}`, { method: "DELETE" }),
  previewCsvImport: (file: File, useAi = false) => {
    const fd = new FormData();
    fd.append("file", file);
    return request<{
      headers: string[];
      sample_rows: Record<string, string>[];
      suggested_mapping: Record<string, string | null>;
      date_format: string;
      amount_mode: string;
      row_count: number;
      ai_used?: boolean;
      ai_message?: string | null;
    }>(`/imports/preview${useAi ? "?use_ai=true" : ""}`, { method: "POST", body: fd });
  },
  parseCsvImport: (body: {
    csv_text: string;
    mapping: Record<string, string | null>;
    date_format: string;
    amount_mode: string;
  }) =>
    request<{
      rows: Array<Record<string, string | null> & { line?: number }>;
      errors: Array<{ line: number; error: string; raw?: Record<string, string> }>;
    }>(
      "/imports/parse",
      { method: "POST", body: JSON.stringify(body) },
    ),
  commitCsvImport: (account_id: string, rows: Array<Record<string, string | null>>) =>
    request<{ inserted: number; skipped: number }>("/imports/commit", {
      method: "POST",
      body: JSON.stringify({ account_id, rows }),
    }),
  deleteCategoryRule: (id: string) =>
    request<void>(`/categories/rules/${id}`, { method: "DELETE" }),
  applyCategoryRules: (use_llm = true, from_date?: string, to_date?: string) =>
    request<CategoryApplyResult>(`/categories/apply${qs({ use_llm, from_date, to_date })}`, {
      method: "POST",
    }),

  // Recurring & Bills
  recurring: () => request<RecurringList>("/recurring"),
  recurringSync: (use_llm = true) =>
    request<RecurringSyncResult>(`/recurring/sync${qs({ use_llm })}`, {
      method: "POST",
    }),
  recurringUpcoming: (days = 30) =>
    request<RecurringUpcomingList>(`/recurring/upcoming${qs({ days })}`),
  recurringCalendar: (from: string, to: string) =>
    request<RecurringCalendarEvent[]>(`/recurring/calendar${qs({ from, to })}`),
  ackRecurring: (
    id: string,
    body: { paid_on?: string; shift?: "this_and_future" | "this_only"; payload_key?: string }
  ) =>
    request<RecurringSeriesRead>(`/recurring/${id}/ack`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateRecurringStatus: (
    id: string,
    status: "active" | "confirmed" | "rejected" | "dismissed"
  ) =>
    request<RecurringSeriesRead>(`/recurring/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
  bills: (kind?: string) => request<BillRead[]>(`/bills${qs({ kind })}`),
  billAnomalies: () => request<BillAnomalyRead[]>("/bills/anomalies"),
  billsSummary: () => request<BillsSummary>("/bills/summary"),
  billsDigest: () => request<BillDigest>("/bills/digest"),
  createBill: (payload: {
    biller: string;
    kind?: string;
    category?: string | null;
    amount_due: string | number;
    min_due?: string | number | null;
    due_date: string;
    account_id?: string | null;
    statement_period?: string | null;
  }) =>
    request<BillRead>("/bills", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateBillStatus: (id: string, status: "paid" | "dismissed" | "open" | "skipped") =>
    request<BillRead>(`/bills/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
  updateBill: (
    id: string,
    payload: {
      status?: "paid" | "dismissed" | "open" | "skipped";
      kind?: string;
      category?: string | null;
      bill_type?: string;
      snoozed_until?: string | null;
      installment_no?: number | null;
      installment_total?: number | null;
    }
  ) =>
    request<BillRead>(`/bills/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  snoozeBill: (id: string, snoozed_until: string | null) =>
    request<BillRead>(`/bills/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ snoozed_until }),
    }),
  billPaymentCandidates: (id: string) =>
    request<PaymentCandidate[]>(`/bills/${id}/payment-candidates`),
  confirmBillPayment: (id: string, txn_id: string) =>
    request<BillRead>(`/bills/${id}/confirm-payment`, {
      method: "POST",
      body: JSON.stringify({ txn_id }),
    }),
  rejectBillPayment: (id: string, txn_id: string) =>
    request<{ ok: boolean }>(`/bills/${id}/reject-payment`, {
      method: "POST",
      body: JSON.stringify({ txn_id }),
    }),
  billPriceHistory: (id: string) =>
    request<PriceHistoryEntry[]>(`/bills/${id}/price-history`),
  billsCalendar: (from: string, to: string) =>
    request<CalendarEventRead[]>(`/bills/calendar${qs({ from, to })}`),
  paychecks: () => request<PaycheckRead[]>("/paychecks"),
  createPaycheck: (payload: {
    label: string;
    amount: string | number;
    cadence: string;
    next_date: string;
    account_id?: string | null;
  }) =>
    request<PaycheckRead>("/paychecks", { method: "POST", body: JSON.stringify(payload) }),
  updatePaycheck: (
    id: string,
    payload: {
      label?: string;
      amount?: string | number;
      cadence?: string;
      next_date?: string;
      account_id?: string | null;
      is_active?: boolean;
    }
  ) =>
    request<PaycheckRead>(`/paychecks/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deletePaycheck: (id: string) => request<void>(`/paychecks/${id}`, { method: "DELETE" }),
  calendarFeed: () => request<CalendarFeedRead>("/calendar/feed"),
  createCalendarFeed: () => request<CalendarFeedRead>("/calendar/feed", { method: "POST" }),
  revokeCalendarFeed: () => request<{ ok: boolean }>("/calendar/feed", { method: "DELETE" }),

  // Investments & Net Worth
  portfolio: () => request<PortfolioSummary>("/investments/portfolio"),
  netWorthHistory: () => request<NetWorthPoint[]>("/investments/net-worth-history"),
  portfolioAnalyticsPerformance: (period: string) =>
    request<PortfolioPerformance>(`/investments/analytics/performance${qs({ period })}`),
  portfolioXray: () => request<PortfolioXray>("/investments/analytics/xray"),
  portfolioAllocation: () => request<PortfolioAllocation>("/investments/analytics/allocation"),
  savePortfolioTargets: (targets: Array<{ bucket: string; target_pct: number | null }>) =>
    request<PortfolioAllocation>("/investments/analytics/targets", {
      method: "PUT",
      body: JSON.stringify({ targets }),
    }),

  // Statements & Connections & Sync
  uploadStatement: (holdingId: string, file: File, password?: string, useAi = false) => {
    const fd = new FormData();
    fd.append("file", file);
    if (password) fd.append("password", password);
    if (useAi) fd.append("use_ai", "true");
    return request<UploadResult>(`/statements/upload${qs({ holding_id: holdingId })}`, {
      method: "POST",
      body: fd,
    });
  },
  statementVault: (params: { status?: string; holding_id?: string } = {}) =>
    request<StatementDocumentRead[]>(`/statements/vault${qs(params)}`),
  statementVaultDownloadUrl: (id: string) =>
    `${getApiBase()}/statements/vault/${id}/download`,
  deleteStatementDocument: (id: string) =>
    request<void>(`/statements/vault/${id}`, { method: "DELETE" }),
  assignStatementDocument: (id: string, body: { holding_id: string; password?: string }) =>
    request<StatementDocumentRead>(`/statements/vault/${id}/assign`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  csvProfiles: () => request<CsvProfile[]>("/imports/profiles"),
  saveCsvProfile: (body: {
    name: string;
    mapping: Record<string, string | null>;
    date_format: string;
    amount_mode: string;
  }) =>
    request<CsvProfile>("/imports/profiles", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  deleteCsvProfile: (id: string) =>
    request<void>(`/imports/profiles/${id}`, { method: "DELETE" }),
  syncPpfStatement: (file: File, password?: string) => {
    const fd = new FormData();
    fd.append("file", file);
    if (password) fd.append("password", password);
    return request<PPFStatementSyncResult>("/sync/ppf-statement", {
      method: "POST",
      body: fd,
    });
  },
  connections: () => request<{ providers: ProviderCard[] }>("/connections"),
  connectProvider: (provider: string) =>
    request<{ auth_url: string }>(`/connections/${provider}/authorize`),
  setConnectionAutoSync: (connectionId: string, auto_sync: boolean) =>
    request<Connection>(`/connections/${connectionId}`, {
      method: "PATCH",
      body: JSON.stringify({ auto_sync }),
    }),
  disconnectConnection: (connectionId: string) =>
    request<{ ok: boolean }>(`/connections/${connectionId}`, { method: "DELETE" }),
  syncConnection: (connectionId: string) =>
    request<{ ok: boolean; counts: Record<string, number> }>(
      `/connections/${connectionId}/sync`,
      { method: "POST" }
    ),
  connectionEmailLog: (limit = 50) =>
    request<EmailMessage[]>(`/connections/messages${qs({ limit })}`),
  growwStatus: () => request<GrowwStatus>("/connectors/groww"),
  growwSave: (body: { totp_token: string; totp_secret: string }) =>
    request<GrowwStatus>("/connectors/groww", {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  syncGroww: () => request<SyncResult>("/connectors/groww/sync", { method: "POST" }),
  growwDisconnect: () =>
    request<{ ok: boolean }>("/connectors/groww", { method: "DELETE" }),
  mfcentralStatus: () => request<MFCentralStatus>("/connectors/mfcentral"),
  mfcentralSave: (body: { pan: string; security_answer: string }) =>
    request<MFCentralStatus>("/connectors/mfcentral", {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  syncMfcentral: () =>
    request<SyncResult>("/connectors/mfcentral/sync", { method: "POST" }),
  mfcentralDisconnect: () =>
    request<{ ok: boolean }>("/connectors/mfcentral", { method: "DELETE" }),
  zerodhaStatus: () => request<ZerodhaStatus>("/connectors/zerodha"),
  zerodhaSave: (body: { api_key: string; api_secret: string }) =>
    request<ZerodhaStatus>("/connectors/zerodha", {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  zerodhaLoginUrl: () => request<{ url: string }>("/connectors/zerodha/login-url"),
  zerodhaSync: () => request<ZerodhaSyncResult>("/connectors/zerodha/sync", { method: "POST" }),
  zerodhaDisconnect: () =>
    request<{ ok: boolean }>("/connectors/zerodha", { method: "DELETE" }),
  reconciliationSummary: (from: string, to: string) =>
    request<ReconciliationSummary>(`/reconciliation/summary${qs({ from, to })}`),
  retryIngestEvent: (eventId: string) =>
    request<{ status: string }>(`/ingest/events/${eventId}/retry`, { method: "POST" }),

  // Insurance Vault
  insuranceDashboard: () => request<InsuranceDashboard>("/insurance/dashboard"),
  insurancePolicies: (params?: {
    policy_category?: string;
    policy_type?: string;
    policy_status?: string;
  }) => request<InsurancePolicy[]>(`/insurance/policies${qs(params ?? {})}`),
  insurancePolicy: (id: string) =>
    request<InsurancePolicyDetail>(`/insurance/policies/${id}`),
  createInsurancePolicy: (body: InsurancePolicyCreate) =>
    request<InsurancePolicyDetail>("/insurance/policies", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateInsurancePolicy: (id: string, body: Partial<InsurancePolicyCreate>) =>
    request<InsurancePolicyDetail>(`/insurance/policies/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  deleteInsurancePolicy: (id: string) =>
    request<void>(`/insurance/policies/${id}`, { method: "DELETE" }),
  addPolicyMember: (policyId: string, body: PolicyMemberCreate) =>
    request<PolicyMember>(`/insurance/policies/${policyId}/members`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  removePolicyMember: (policyId: string, memberId: string) =>
    request<void>(`/insurance/policies/${policyId}/members/${memberId}`, {
      method: "DELETE",
    }),
  listPolicyPremiums: (policyId: string) =>
    request<PolicyPremium[]>(`/insurance/policies/${policyId}/premiums`),
  addPolicyPremium: (policyId: string, body: PolicyPremiumCreate) =>
    request<PolicyPremium>(`/insurance/policies/${policyId}/premiums`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  generatePolicyPremiums: (policyId: string, lookaheadDays = 60) =>
    request<PolicyPremium[]>(
      `/insurance/policies/${policyId}/premiums/generate${qs({ lookahead_days: lookaheadDays })}`,
      { method: "POST" }
    ),
  updatePolicyPremium: (premiumId: string, body: Partial<PolicyPremiumCreate>) =>
    request<PolicyPremium>(`/insurance/premiums/${premiumId}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  reconcilePolicyPremiums: (policyId?: string) =>
    request<PremiumReconcileResult>(
      `/insurance/premiums/reconcile${qs({ policy_id: policyId })}`,
      { method: "POST" }
    ),
  listPolicyDocuments: (policyId: string) =>
    request<PolicyDocument[]>(`/insurance/policies/${policyId}/documents`),
  uploadPolicyDocument: (policyId: string, file: File, documentType = "other") => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("document_type", documentType);
    return request<PolicyDocument>(`/insurance/policies/${policyId}/documents`, {
      method: "POST",
      body: fd,
    });
  },
  policyDocumentDownloadUrl: (docId: string) =>
    `${getApiBase()}/insurance/documents/${docId}/download`,
  attestPolicyDocument: (
    policyId: string,
    docId: string,
    body?: { field_names?: string[]; notes?: string }
  ) =>
    request<PolicyVerificationEvent[]>(
      `/insurance/policies/${policyId}/documents/${docId}/attest`,
      { method: "POST", body: JSON.stringify(body ?? {}) }
    ),
  parseInsurancePreview: (file: File, password?: string) => {
    const fd = new FormData();
    fd.append("file", file);
    if (password?.trim()) fd.append("password", password.trim());
    return request<Record<string, unknown>>("/insurance/parse-preview", {
      method: "POST",
      body: fd,
    });
  },
  verifyPolicyDocument: (policyId: string, docId: string, password?: string) =>
    request<{
      extracted: Record<string, unknown>;
      matches: { field: string; policy_value: string; doc_value: string }[];
      conflicts: { field: string; policy_value: string; doc_value: string }[];
      missing_on_policy: { field: string; doc_value: string }[];
    }>(`/insurance/policies/${policyId}/documents/${docId}/verify`, {
      method: "POST",
      body: JSON.stringify({ password: password?.trim() || null }),
    }),
  insuranceVerificationSummary: () =>
    request<VerificationSummary>("/insurance/verification/summary"),
  confirmPolicyVerification: (eventId: string, acceptedValue?: string) =>
    request<PolicyVerificationEvent>(`/insurance/verification/${eventId}/confirm`, {
      method: "POST",
      body: JSON.stringify({ accepted_value: acceptedValue ?? null }),
    }),
  rejectPolicyVerification: (eventId: string, notes?: string) =>
    request<PolicyVerificationEvent>(`/insurance/verification/${eventId}/reject`, {
      method: "POST",
      body: JSON.stringify({ notes: notes ?? null }),
    }),

  // Ingest & Activity
  ingestActivity: (params?: {
    channel?: string;
    status?: string;
    failures_only?: boolean;
    limit?: number;
  }) => request<IngestEvent[]>(`/ingest/activity${qs(params ?? {})}`),
  unsupportedSenders: () =>
    request<UnsupportedSender[]>("/ingest/activity/unsupported"),
  unknownAccounts: () => request<UnknownAccount[]>("/ingest/unknown-accounts"),
  dismissUnknownAccount: (bank: string, last4: string) =>
    request<void>("/ingest/unknown-accounts/dismiss", {
      method: "POST",
      body: JSON.stringify({ bank, last4 }),
    }),
  reconcileIngest: (
    opts?:
      | string
      | {
          last4?: string;
          limit?: number;
          offset?: number;
          days?: number;
          include_sms?: boolean;
        }
  ) => {
    const body =
      typeof opts === "string"
        ? { last4: opts }
        : {
            last4: opts?.last4 ?? null,
            limit: opts?.limit ?? 25,
            offset: opts?.offset ?? 0,
            ...(opts?.days != null ? { days: opts.days } : {}),
            include_sms: opts?.include_sms ?? true,
          };
    return request<ReconcileResult>("/ingest/reconcile", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },
  smsStatus: () => request<SMSStatus>("/ingest/sms/status"),
  smsToken: () => request<{ token: string }>("/ingest/sms/token"),
  rotateSmsToken: () =>
    request<{ token: string }>("/ingest/sms/token/rotate", { method: "POST" }),
  smsSenders: () => request<SmsSenderRule[]>("/ingest/sms/senders/manage"),
  createSmsSender: (body: {
    sender_pattern: string;
    provider: string;
    kind: "bank" | "wallet";
  }) =>
    request<SmsSenderRule>("/ingest/sms/senders/manage", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  setSmsSenderActive: (id: string, is_active: boolean) =>
    request<SmsSenderRule>(`/ingest/sms/senders/manage/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ is_active }),
    }),
  deleteSmsSender: (id: string) =>
    request<{ deleted: boolean }>(`/ingest/sms/senders/manage/${id}`, {
      method: "DELETE",
    }),

  // People (admin)
  persons: () => request<PersonInfo[]>("/persons"),
  setPersonActive: (id: string, is_active: boolean) =>
    request<PersonInfo>(`/persons/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ is_active }),
    }),

  // Statement secrets (PDF unlock)
  statementSecretsStatus: () =>
    request<StatementSecretsStatus>("/statement-secrets/"),
  setStatementDob: (dob: string) =>
    request<void>("/statement-secrets/dob", {
      method: "PUT",
      body: JSON.stringify({ dob }),
    }),
  clearStatementDob: () =>
    request<void>("/statement-secrets/dob", { method: "DELETE" }),
  holdingSecretStatus: (holdingId: string) =>
    request<HoldingSecretStatus>(`/statement-secrets/holdings/${holdingId}`),
  setHoldingSecret: (
    holdingId: string,
    body: { name_on_card?: string | null; password?: string | null }
  ) =>
    request<void>(`/statement-secrets/holdings/${holdingId}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  clearHoldingSecret: (holdingId: string) =>
    request<void>(`/statement-secrets/holdings/${holdingId}`, { method: "DELETE" }),

  // MCP access
  mcpToken: () => request<{ token: string }>("/mcp/token"),
  rotateMcpToken: () =>
    request<{ token: string }>("/mcp/token/rotate", { method: "POST" }),
  mcpPendingAuthorization: (requestId: string) =>
    request<{ client_name: string; scopes: string[] }>(
      `/mcp/oauth/pending/${requestId}`
    ),
  mcpApproveAuthorization: (requestId: string) =>
    request<{ redirect_uri: string }>(
      `/mcp/oauth/pending/${requestId}/approve`,
      { method: "POST" }
    ),
  mcpDenyAuthorization: (requestId: string) =>
    request<{ redirect_uri: string }>(`/mcp/oauth/pending/${requestId}/deny`, {
      method: "POST",
    }),
  mcpGrants: () => request<McpOAuthGrant[]>("/mcp/oauth/grants"),
  mcpRevokeGrant: (id: string) =>
    request<{ ok: boolean }>(`/mcp/oauth/grants/${id}/revoke`, { method: "POST" }),

  // Category rule updates
  updateCategoryRule: (
    id: string,
    body: {
      is_active?: boolean;
      priority?: number;
      category?: string | null;
      subcategory?: string | null;
      merchant_clean?: string | null;
      pattern?: string;
      pattern_type?: string;
      amount_min?: string | null;
      amount_max?: string | null;
      amount_exact?: string | null;
      label?: string | null;
      group_id?: string | null;
      position?: number;
      conditions?: RuleConditionGroup | null;
      actions?: RuleAction[] | null;
    }
  ) =>
    request<CategoryRuleRead>(`/categories/rules/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  deletePersonData: (id: string) =>
    request<{ person_id: string; person_name: string; deleted: number }>(
      `/persons/${id}/data?confirm=true`,
      { method: "DELETE" }
    ),

  // #8 Duplicate Merge Review Queue
  duplicateTransactions: (limit = 50) =>
    request<DuplicatePairRead[]>(`/transactions/duplicates${qs({ limit })}`),
  mergeDuplicateTransaction: (keepId: string, dropId: string) =>
    request<TransactionRead>(`/transactions/${keepId}/merge`, {
      method: "POST",
      body: JSON.stringify({ drop_id: dropId }),
    }),
  dismissDuplicatePair: (txnAId: string, txnBId: string) =>
    request<{ ok: boolean }>("/transactions/duplicates/dismiss", {
      method: "POST",
      body: JSON.stringify({ txn_a_id: txnAId, txn_b_id: txnBId }),
    }),

  appearanceSettings: () => request<AppearanceSettings>("/appearance"),
  updateAppearanceSettings: (theme_switching_enabled: boolean) =>
    request<AppearanceSettings>("/appearance", {
      method: "PATCH",
      body: JSON.stringify({ theme_switching_enabled }),
    }),

  // #9 Invite Codes & Global Signup Toggle (Admin)
  signupSettings: () => request<SignupSettings>("/invites/settings"),
  updateSignupSettings: (signups_enabled: boolean) =>
    request<SignupSettings>("/invites/settings", {
      method: "PATCH",
      body: JSON.stringify({ signups_enabled }),
    }),
  inviteCodes: () => request<InviteCodeRead[]>("/invites"),
  createInviteCode: (body: {
    label?: string | null;
    max_uses?: number;
    expires_in_days?: number | null;
  }) =>
    request<InviteCodeCreated>("/invites", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  revokeInviteCode: (id: string) =>
    request<{ ok: boolean }>(`/invites/${id}`, { method: "DELETE" }),

  // #10 Full Data Export & Import (ZIP Backup)
  exportBackupZipUrl: () => `${getApiBase()}/export/zip`,
  importBackupZip: async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`${getApiBase()}/export/import`, {
      method: "POST",
      credentials: "include",
      body: form,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || "Import failed");
    }
    return (await res.json()) as ImportBackupResult;
  },

  // #11 Category Rule Dry-Run Preview
  previewCategoryRule: (body: {
    pattern?: string;
    pattern_type?: string;
    merchant_clean?: string | null;
    category?: string | null;
    subcategory?: string | null;
    amount_min?: string | null;
    amount_max?: string | null;
    amount_exact?: string | null;
    limit?: number;
    rule_id?: string | null;
    conditions?: RuleConditionGroup | null;
    actions?: RuleAction[] | null;
    priority?: number;
    position?: number;
  }) =>
    request<RulePreviewResult>("/categories/rules/preview", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  // #1 Budgets
  budgets: (month?: string) => request<BudgetRead[]>(`/budgets${qs({ month })}`),
  upsertBudget: (
    body: { category: string; monthly_limit: number; alert_threshold_pct?: number },
    month?: string
  ) =>
    request<BudgetRead>(`/budgets${qs({ month })}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  deleteBudget: (id: string) => request<void>(`/budgets/${id}`, { method: "DELETE" }),

  // #2 Goals & Pledges
  goals: () => request<GoalRead[]>("/goals"),
  createGoal: (body: {
    name: string;
    target_amount: number;
    target_date?: string | null;
    color?: string | null;
    notes?: string | null;
  }) =>
    request<GoalRead>("/goals", { method: "POST", body: JSON.stringify(body) }),
  updateGoal: (id: string, body: { is_completed?: boolean; name?: string; target_amount?: number }) =>
    request<GoalRead>(`/goals/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  deleteGoal: (id: string) => request<void>(`/goals/${id}`, { method: "DELETE" }),
  upsertGoalPledge: (goalId: string, body: { holding_id: string; pledge_pct?: number }) =>
    request<GoalRead>(`/goals/${goalId}/pledges`, { method: "POST", body: JSON.stringify(body) }),
  removeGoalPledge: (goalId: string, holdingId: string) =>
    request<GoalRead>(`/goals/${goalId}/pledges/${holdingId}`, { method: "DELETE" }),

  // #3 Tags
  tags: () => request<TagRead[]>("/tags"),
  createTag: (body: { name: string; color?: string | null }) =>
    request<TagRead>("/tags", { method: "POST", body: JSON.stringify(body) }),
  updateTag: (id: string, body: { name?: string; color?: string | null }) =>
    request<TagRead>(`/tags/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  deleteTag: (id: string) => request<void>(`/tags/${id}`, { method: "DELETE" }),
  transactionTags: (txnId: string) => request<TagRead[]>(`/tags/transactions/${txnId}`),
  setTransactionTags: (txnId: string, tag_ids: string[]) =>
    request<TagRead[]>(`/tags/transactions/${txnId}`, {
      method: "PUT",
      body: JSON.stringify({ tag_ids }),
    }),

  // #4 Transaction Splits
  transactionSplits: (txnId: string) => request<SplitItemRead[]>(`/transactions/${txnId}/splits`),
  replaceTransactionSplits: (
    txnId: string,
    splits: Array<{ amount: number; category: string; subcategory?: string | null; notes?: string | null }>
  ) =>
    request<SplitItemRead[]>(`/transactions/${txnId}/splits`, {
      method: "PUT",
      body: JSON.stringify({ splits }),
    }),
  clearTransactionSplits: (txnId: string) =>
    request<void>(`/transactions/${txnId}/splits`, { method: "DELETE" }),

  // #5 Transaction Attachments
  transactionAttachments: (txnId: string) =>
    request<AttachmentRead[]>(`/transactions/${txnId}/attachments`),
  uploadTransactionAttachment: async (txnId: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`${getApiBase()}/transactions/${txnId}/attachments`, {
      method: "POST",
      credentials: "include",
      body: form,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || "Upload failed");
    }
    return (await res.json()) as AttachmentRead;
  },
  attachmentDownloadUrl: (txnId: string, attId: string) =>
    `${getApiBase()}/transactions/${txnId}/attachments/${attId}/download`,
  deleteTransactionAttachment: (txnId: string, attId: string) =>
    request<void>(`/transactions/${txnId}/attachments/${attId}`, { method: "DELETE" }),

  // #6 Recurring Price-Change Alerts
  recurringPriceChanges: () => request<PriceChangeAlert[]>("/recurring/price-changes"),

  // #7 Account Sparklines
  holdingSparklines: (days = 90) =>
    request<Record<string, SparklinePoint[]>>(`/holdings/sparklines${qs({ days })}`),

  insights: () => request<InsightRead[]>("/insights"),
  ackInsight: (id: string) =>
    request<InsightRead>(`/insights/${id}/ack`, { method: "POST" }),

  // #12 TOTP MFA
  mfaStatus: () => request<MfaStatus>("/auth/mfa/status"),
  mfaSetup: () => request<MfaSetupResponse>("/auth/mfa/setup", { method: "POST" }),
  mfaEnable: (code: string) =>
    request<MfaEnableResponse>("/auth/mfa/enable", {
      method: "POST",
      body: JSON.stringify({ code }),
    }),
  mfaDisable: (code: string) =>
    request<{ enabled: boolean }>("/auth/mfa/disable", {
      method: "POST",
      body: JSON.stringify({ code }),
    }),

  // #13 Loans / EMI Tracker
  loans: () => request<LoansSummary>("/loans"),
  createLoan: (body: {
    name: string;
    lender?: string | null;
    loan_type: string;
    principal_amount: number;
    outstanding_balance?: number | null;
    annual_interest_rate: number;
    tenure_months: number;
    start_date: string;
    emi_amount?: number | null;
    emi_day?: number;
    notes?: string | null;
  }) =>
    request<LoanRead>("/loans", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateLoan: (id: string, body: Record<string, unknown>) =>
    request<LoanRead>(`/loans/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  deleteLoan: (id: string) => request<{ ok: boolean }>(`/loans/${id}`, { method: "DELETE" }),
  loanSchedule: (id: string) =>
    request<{ loan_id: string; name: string; emi_amount: string; schedule: AmortizationRow[] }>(
      `/loans/${id}/schedule`
    ),

  // #14 Retirement / FIRE Planner
  retirementPlan: () => request<RetirementProjection>("/retirement/plan"),
  saveRetirementPlan: (body: RetirementPlanInput) =>
    request<RetirementProjection>("/retirement/plan", {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  monteCarlo: (body: MonteCarloRequest) =>
    request<MonteCarloResponse>("/reports/monte-carlo", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  // #15 Web Push Notifications
  webPushConfig: () => request<WebPushConfig>("/web-push/config"),
  webPushSubscriptions: () => request<WebPushSubscriptionRead[]>("/web-push/subscriptions"),
  webPushSubscribe: (body: {
    endpoint: string;
    keys: { p256dh: string; auth: string };
    notify_bills?: boolean;
    notify_large_txns?: boolean;
    notify_price_changes?: boolean;
  }) =>
    request<WebPushSubscriptionRead>("/web-push/subscriptions", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  webPushUnsubscribe: (id: string) =>
    request<{ ok: boolean }>(`/web-push/subscriptions/${id}`, { method: "DELETE" }),
  webPushTest: () =>
    request<{ sent: number; total?: number; reason?: string }>("/web-push/test", {
      method: "POST",
    }),
};
