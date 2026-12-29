import { describe, expect, it } from "vitest";
import { formatCurrency, formatPercent } from "./format";
import { createMoneyFormatters, PRIVACY_MASK } from "./privacy";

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
