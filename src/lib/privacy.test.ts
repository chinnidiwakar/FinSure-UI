import { describe, expect, it } from "vitest";
import { formatCurrency, formatPercent } from "./format";
import { createMoneyFormatters, maskInsightCopy, PRIVACY_MASK } from "./privacy";

describe("createMoneyFormatters", () => {
  it("matches existing formatting when unmasked", () => {
    const f = createMoneyFormatters(false);
    expect(f.masked).toBe(false);
    expect(f.money(1234.5)).toBe(formatCurrency(1234.5));
    expect(f.money(123456, "INR", { compact: true })).toBe(
      formatCurrency(123456, "INR", { compact: true })
    );
    expect(f.money(-50, "INR", { showSign: true })).toBe(
      formatCurrency(-50, "INR", { showSign: true })
    );
    expect(f.percent(12.34)).toBe(formatPercent(12.34));
  });

  it("returns a constant mask for every currency value when masked", () => {
    const f = createMoneyFormatters(true);
    expect(f.masked).toBe(true);
    for (const value of [0, 1, -123456789, "98765.43", null, undefined, Number.NaN]) {
      expect(f.money(value)).toBe(PRIVACY_MASK);
      expect(f.money(value, "USD", { compact: true, showSign: true })).toBe(PRIVACY_MASK);
    }
    expect(f.percent(0)).toBe(PRIVACY_MASK);
    expect(f.percent(-99.5)).toBe(PRIVACY_MASK);
    expect(PRIVACY_MASK).not.toMatch(/[0-9₹$]/);
  });
});

describe("maskInsightCopy", () => {
  it("leaves insight copy unchanged when privacy is off", () => {
    expect(maskInsightCopy("Spend is 84210 vs 60100 last month.", false)).toBe(
      "Spend is 84210 vs 60100 last month."
    );
  });

  it("masks figures in insight titles and bodies", () => {
    expect(maskInsightCopy("Spend is 84210 vs 60100 last month.", true)).toBe(
      `Spend is ${PRIVACY_MASK} vs ${PRIVACY_MASK} last month.`
    );
    expect(maskInsightCopy("EMI moved from 18000 to 19500.", true)).toBe(
      `EMI moved from ${PRIVACY_MASK} to ${PRIVACY_MASK}.`
    );
    expect(maskInsightCopy("Food is at 92% of its monthly limit.", true)).toBe(
      `Food is at ${PRIVACY_MASK} of its monthly limit.`
    );
    expect(maskInsightCopy("3 transactions need category review", true)).toBe(
      `${PRIVACY_MASK} transactions need category review`
    );
  });
});
