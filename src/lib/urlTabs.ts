export type SettingsTab = "account" | "general" | "connections" | "categories" | "ingest" | "access";
export const SETTINGS_TABS: readonly SettingsTab[] = [
  "account",
  "general",
  "connections",
  "categories",
  "ingest",
  "access",
];
export function resolveSettingsTab(value: string | null): SettingsTab {
  return value && (SETTINGS_TABS as readonly string[]).includes(value)
    ? (value as SettingsTab)
    : "general";
}

export type ReportTab = "cashflow" | "networth" | "retirement" | "montecarlo" | "reconciliation" | "counterparties";
export const REPORT_TABS: readonly ReportTab[] = [
  "cashflow",
  "networth",
  "retirement",
  "montecarlo",
  "reconciliation",
  "counterparties",
];
export function resolveReportTab(value: string | null): ReportTab {
  return value && (REPORT_TABS as readonly string[]).includes(value)
    ? (value as ReportTab)
    : "cashflow";
}

export type PortfolioSection = "all" | "analytics" | "ppf" | "nps" | "gold";
export const PORTFOLIO_SECTIONS: readonly PortfolioSection[] = ["all", "analytics", "ppf", "nps", "gold"];
export function resolvePortfolioSection(value: string | null): PortfolioSection {
  return value && (PORTFOLIO_SECTIONS as readonly string[]).includes(value)
    ? (value as PortfolioSection)
    : "all";
}

export type BillsTab = "bills" | "recurring" | "calendar";
export function resolveBillsTab(value: string | null): BillsTab {
  if (value === "recurring") return "recurring";
  if (value === "calendar") return "calendar";
  return "bills";
}
