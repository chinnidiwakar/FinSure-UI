import { describe, expect, it } from "vitest";
import {
  resolveBillsTab,
  resolvePortfolioSection,
  resolveReportTab,
  resolveSettingsTab,
} from "./urlTabs";

describe("URL-derived tab resolvers", () => {
  it("respects valid deep links", () => {
    expect(resolveSettingsTab("ingest")).toBe("ingest");
    expect(resolveSettingsTab("account")).toBe("account");
    expect(resolveReportTab("networth")).toBe("networth");
    expect(resolveReportTab("montecarlo")).toBe("montecarlo");
    expect(resolvePortfolioSection("gold")).toBe("gold");
    expect(resolveBillsTab("recurring")).toBe("recurring");
  });

  it("falls back to the default when the tab param is removed or invalid", () => {
    expect(resolveSettingsTab(null)).toBe("general");
    expect(resolveSettingsTab("bogus")).toBe("general");
    expect(resolveReportTab(null)).toBe("cashflow");
    expect(resolveReportTab("bogus")).toBe("cashflow");
    expect(resolvePortfolioSection(null)).toBe("all");
    expect(resolvePortfolioSection("bogus")).toBe("all");
    expect(resolveBillsTab(null)).toBe("bills");
    expect(resolveBillsTab("bogus")).toBe("bills");
  });
});
