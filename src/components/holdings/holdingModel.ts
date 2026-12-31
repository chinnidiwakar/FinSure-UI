import type { HoldingRead } from "@/api/types";

/** Types whose balance can only come from a manual valuation. */
export const MANUALLY_VALUED_TYPES = new Set([
  "ppf", "nps", "gold", "fd", "other",
  "property", "vehicle", "crypto", "other_asset", "other_liability",
]);

export const CURRENCY_OPTIONS = ["INR", "USD", "EUR", "GBP", "AED", "SGD"];

export const LIABILITY_TYPES = new Set(["credit_card", "other_liability"]);

/** Types offered in the generic Accounts "New account" picker. */
export const ACCOUNT_TYPES = [
  { value: "savings_account", label: "Savings Account" },
  { value: "current_account", label: "Current Account" },
  { value: "credit_card", label: "Credit Card" },
  { value: "wallet", label: "Wallet" },
  { value: "fd", label: "Fixed Deposit" },
  { value: "property", label: "Property" },
  { value: "vehicle", label: "Vehicle" },
  { value: "crypto", label: "Crypto" },
  { value: "other_asset", label: "Other Asset" },
  { value: "other_liability", label: "Other Debt" },
  { value: "other", label: "Other" },
];

const BANK_TYPES = new Set(["savings_account", "current_account"]);
const RETIREMENT_TYPES = new Set(["ppf", "nps"]);
export const INSTITUTION_TYPES = new Set([
  "savings_account",
  "current_account",
  "fd",
  "credit_card",
  "wallet",
  "ppf",
  "nps",
]);

export const GOLD_PURITIES = ["24K", "22K", "18K", "999", "Other"];
export const GOLD_FORMS = ["Digital", "Jewellery", "Coins", "Bar", "SGB", "Other"];
export const GOLD_PLATFORMS = [
  "Paytm / MMTC-PAMP",
  "SafeGold",
  "Gullak",
  "Jar",
  "Physical",
  "SGB",
  "Other",
];

export interface HoldingFormData {
  holding_type: string;
  nickname: string;
  institution: string;
  currency: string;
  is_asset: boolean;
  account_number: string;
  ifsc_code: string;
  last4: string;
  credit_limit: string;
  statement_day: string;
  due_days: string;
  metal: string;
  platform: string;
  quantity_grams: string;
  purity: string;
  form_type: string;
  invested_value: string;
  purchase_date: string;
  scheme_code: string;
  tier: string;
  units: string;
  principal_amount: string;
  interest_rate: string;
  start_date: string;
  maturity_date: string;
  opening_date: string;
  trading_symbol: string;
  quantity: string;
}

export function emptyFormData(holdingType = "savings_account"): HoldingFormData {
  return {
    holding_type: holdingType,
    nickname: "",
    institution: "",
    currency: "INR",
    is_asset: !LIABILITY_TYPES.has(holdingType),
    account_number: "",
    ifsc_code: "",
    last4: "",
    credit_limit: "",
    statement_day: "",
    due_days: "",
    metal: "gold",
    platform: "",
    quantity_grams: "",
    purity: "",
    form_type: "",
    invested_value: "",
    purchase_date: "",
    scheme_code: "",
    tier: "Tier I",
    units: "",
    principal_amount: "",
    interest_rate: "",
    start_date: "",
    maturity_date: "",
    opening_date: "",
    trading_symbol: "",
    quantity: "",
  };
}

export function holdingToFormData(h: HoldingRead): HoldingFormData {
  const m = (h.metadata ?? {}) as Record<string, unknown>;
  const str = (v: unknown) => (v === null || v === undefined ? "" : String(v));
  return {
    holding_type: h.holding_type,
    nickname: h.nickname,
    institution: h.institution ?? "",
    currency: h.currency,
    is_asset: h.is_asset,
    account_number: str(m.account_number),
    ifsc_code: str(m.ifsc_code),
    last4: str(m.last4),
    credit_limit: str(m.credit_limit),
    statement_day: str(m.statement_day),
    due_days: str(m.due_days_after_statement),
    metal: str(m.metal) || "gold",
    platform: str(m.platform),
    quantity_grams: str(m.quantity_grams),
    purity: str(m.purity),
    form_type: str(m.form),
    invested_value: str(m.invested_value),
    purchase_date: str(m.purchase_date),
    scheme_code: str(m.scheme_code),
    tier: str(m.tier) || "Tier I",
    units: str(m.units ?? m.quantity),
    principal_amount: str(m.principal_amount),
    interest_rate: str(m.interest_rate),
    start_date: str(m.start_date),
    maturity_date: str(m.maturity_date),
    opening_date: str(m.opening_date),
    trading_symbol: str(m.trading_symbol ?? m.symbol),
    quantity: str(m.quantity ?? m.units),
  };
}

export interface HoldingPayload {
  holding_type: string;
  nickname: string;
  institution: string | null;
  currency: string;
  is_asset: boolean;
  metadata: Record<string, unknown>;
}

export function formDataToHolding(f: HoldingFormData): HoldingPayload {
  const metadata: Record<string, unknown> = {};

  if (BANK_TYPES.has(f.holding_type)) {
    if (f.account_number) metadata.account_number = f.account_number;
    if (f.ifsc_code) metadata.ifsc_code = f.ifsc_code.toUpperCase();
  }

  if (RETIREMENT_TYPES.has(f.holding_type) && f.account_number) {
    metadata.account_number = f.account_number;
    if (f.holding_type === "nps") metadata.pran_last4 = f.account_number.slice(-4);
  }

  if (f.holding_type === "nps") {
    if (f.scheme_code) metadata.scheme_code = f.scheme_code.trim().toUpperCase();
    if (f.tier) metadata.tier = f.tier;
    if (f.units) {
      const u = parseFloat(f.units);
      metadata.units = u;
      metadata.quantity = u;
    }
    if (f.invested_value) metadata.invested_value = parseFloat(f.invested_value);
    const mAsset = f.nickname.match(/\bSCHEME\s+([ECGA])\b/i);
    if (mAsset) metadata.asset_class = mAsset[1].toUpperCase();
  }

  if (f.holding_type === "ppf" && f.opening_date) {
    metadata.opening_date = f.opening_date;
  }

  if (f.holding_type === "fd" && f.account_number) {
    metadata.account_number = f.account_number;
  }

  if (f.last4) metadata.last4 = f.last4;

  if (f.holding_type === "credit_card") {
    if (f.credit_limit) metadata.credit_limit = parseFloat(f.credit_limit);
    if (f.statement_day) metadata.statement_day = parseInt(f.statement_day, 10);
    if (f.due_days) metadata.due_days_after_statement = parseInt(f.due_days, 10);
  }

  if (f.holding_type === "gold") {
    metadata.metal = f.metal || "gold";
    if (f.platform) metadata.platform = f.platform;
    if (f.quantity_grams) {
      const g = parseFloat(f.quantity_grams);
      metadata.quantity_grams = g;
      metadata.quantity = g;
    }
    if (f.purity) metadata.purity = f.purity;
    if (f.form_type) metadata.form = f.form_type;
    if (f.invested_value) {
      const iv = parseFloat(f.invested_value);
      metadata.invested_value = iv;
      const g = parseFloat(f.quantity_grams || "0");
      if (g > 0) metadata.average_price = Math.round((iv / g) * 100) / 100;
    }
    if (f.purchase_date) metadata.purchase_date = f.purchase_date;
  }

  if (f.holding_type === "fd") {
    if (f.principal_amount) metadata.principal_amount = parseFloat(f.principal_amount);
    if (f.interest_rate) metadata.interest_rate = parseFloat(f.interest_rate);
    if (f.start_date) metadata.start_date = f.start_date;
    if (f.maturity_date) metadata.maturity_date = f.maturity_date;
  }

  if (["stock", "etf", "crypto", "mutual_fund"].includes(f.holding_type)) {
    if (f.trading_symbol) {
      metadata.trading_symbol = f.trading_symbol.trim().toUpperCase();
      metadata.symbol = f.trading_symbol.trim().toUpperCase();
    }
    if (f.scheme_code) metadata.scheme_code = f.scheme_code.trim();
    if (f.quantity) {
      const q = parseFloat(f.quantity);
      metadata.quantity = q;
      metadata.units = q;
    }
    if (f.invested_value) metadata.invested_value = parseFloat(f.invested_value);
  }

  return {
    holding_type: f.holding_type,
    nickname: f.nickname.trim(),
    institution: INSTITUTION_TYPES.has(f.holding_type) ? f.institution || null : null,
    currency: f.currency,
    is_asset: !LIABILITY_TYPES.has(f.holding_type),
    metadata,
  };
}

/** Display helpers for the accounts cards. */
export function maskedAccount(metadata: Record<string, unknown> | undefined): string | null {
  const m = (metadata ?? {}) as Record<string, unknown>;
  const acct = m.account_number as string | undefined;
  const last4 = m.last4 as string | undefined;
  if (acct) return `•••• ${acct.slice(-4)}`;
  if (last4) return `•••• ${last4}`;
  return null;
}

export function creditUtilization(
  balance: string | number | null | undefined,
  metadata: Record<string, unknown> | undefined
): { pct: number; limit: number } | null {
  const limit = Number((metadata ?? {}).credit_limit ?? 0);
  if (!limit || limit <= 0) return null;
  const bal = Math.abs(Number(balance ?? 0));
  return { pct: Math.min((bal / limit) * 100, 100), limit };
}
