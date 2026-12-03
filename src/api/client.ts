import type {
  BillRead,
  BillsSummary,
  BreakdownRow,
  CashflowSummary,
  CategoryRuleRead,
  DashboardSummary,
  HoldingRead,
  NetWorthPoint,
  PaginatedTransactions,
  PersonInfo,
  PortfolioSummary,
  ProviderCard,
  ReconciliationSummary,
  RecurringSeriesRead,
  SpendSummary,
  TransactionRead,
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

const API_BASE = import.meta.env.VITE_API_BASE ?? "/api/v1";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_BASE}${path}`, {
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
    const detail =
      typeof data === "object" && data !== null && "detail" in data
        ? String((data as { detail: unknown }).detail)
        : `Request failed (${res.status})`;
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
    request<PersonInfo>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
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
  spendCashflow: (month: string) => request<CashflowSummary>(`/spend/cashflow${qs({ month })}`),
  spendBreakdown: (params: {
    month: string;
    group_by: "merchant" | "subcategory";
    category?: string;
    limit?: number;
  }) => request<BreakdownRow[]>(`/spend/breakdown${qs(params)}`),
  spendConfirmAll: (month: string) =>
    request<{ confirmed: number }>(`/spend/confirm-all${qs({ month })}`, { method: "POST" }),

  // Holdings / Accounts
  holdings: (accountsOnly = false) =>
    request<HoldingRead[]>(`/holdings${qs({ accounts_only: accountsOnly })}`),
  holding: (id: string) => request<HoldingRead>(`/holdings/${id}`),
  createHolding: (payload: {
    holding_type: string;
    nickname: string;
    institution?: string;
    currency?: string;
    is_asset?: boolean;
  }) =>
    request<HoldingRead>("/holdings", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateHolding: (
    id: string,
    payload: { nickname?: string; institution?: string; is_active?: boolean }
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

  // Transactions
  transactions: (params: {
    txn_id?: string;
    account_id?: string;
    from_date?: string;
    to_date?: string;
    search?: string;
    categories?: string[];
    needs_review?: boolean;
    page?: number;
    page_size?: number;
  }) => request<PaginatedTransactions>(`/transactions${qs(params)}`),
  transactionsExportUrl: (params: {
    txn_id?: string;
    account_id?: string;
    from_date?: string;
    to_date?: string;
    search?: string;
    needs_review?: boolean;
  }) => `${API_BASE}/transactions/export${qs(params)}`,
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

  // Categories & Rules
  standardCategories: () => request<string[]>("/categories/standard"),
  usedCategories: () => request<string[]>("/categories/used"),
  categoryRules: () => request<CategoryRuleRead[]>("/categories/rules"),
  createCategoryRule: (payload: {
    pattern: string;
    pattern_type: string;
    category: string;
    merchant_clean?: string;
    priority?: number;
  }) =>
    request<CategoryRuleRead>("/categories/rules", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  deleteCategoryRule: (id: string) =>
    request<void>(`/categories/rules/${id}`, { method: "DELETE" }),
  applyCategoryRules: (use_llm = true) =>
    request<{ updated?: number; matched?: number }>(`/categories/apply${qs({ use_llm })}`, {
      method: "POST",
    }),

  // Recurring & Bills
  recurring: () =>
    request<{ active: RecurringSeriesRead[]; candidates: RecurringSeriesRead[] }>("/recurring"),
  recurringSync: (use_llm = true) =>
    request<{ detected?: number; updated?: number }>(`/recurring/sync${qs({ use_llm })}`, {
      method: "POST",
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
  billsSummary: () => request<BillsSummary>("/bills/summary"),
  billsDigest: () => request<{ text: string | null }>("/bills/digest"),
  createBill: (payload: {
    biller: string;
    kind: string;
    amount_due: string;
    due_date: string;
    category?: string;
  }) =>
    request<BillRead>("/bills", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateBillStatus: (id: string, status: "paid" | "dismissed") =>
    request<BillRead>(`/bills/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),

  // Investments & Net Worth
  portfolio: () => request<PortfolioSummary>("/investments/portfolio"),
  netWorthHistory: () => request<NetWorthPoint[]>("/investments/net-worth-history"),

  // Statements & Connections & Sync
  uploadStatement: (holdingId: string, file: File, password?: string) => {
    const fd = new FormData();
    fd.append("file", file);
    if (password) fd.append("password", password);
    return request<Record<string, unknown>>(`/statements/upload${qs({ holding_id: holdingId })}`, {
      method: "POST",
      body: fd,
    });
  },
  connections: () => request<{ providers: ProviderCard[] }>("/connections"),
  syncConnection: (connectionId: string) =>
    request<{ ok: boolean; counts: Record<string, number> }>(
      `/connections/${connectionId}/sync`,
      { method: "POST" }
    ),
  growwStatus: () => request<Record<string, unknown>>("/connectors/groww"),
  syncGroww: () => request<Record<string, unknown>>("/connectors/groww/sync", { method: "POST" }),
  mfcentralStatus: () => request<Record<string, unknown>>("/connectors/mfcentral"),
  syncMfcentral: () =>
    request<Record<string, unknown>>("/connectors/mfcentral/sync", { method: "POST" }),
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
  ingestActivity: (limit = 30) =>
    request<Array<Record<string, unknown>>>(`/ingest/activity${qs({ limit })}`),
  unknownAccounts: () => request<Array<Record<string, unknown>>>("/ingest/unknown-accounts"),
};
