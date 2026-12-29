import { describe, expect, it } from "vitest";
import { localDateISO, parseForexTag } from "./format";

describe("parseForexTag", () => {
  it("extracts currency and amount from an alert description", () => {
    expect(parseForexTag("[USD 2.00] CW LABS PVT LTD - YES BANK CC ••6109")).toEqual({
      currency: "USD",
      amount: 2,
    });
  });

  it("handles thousands separators", () => {
    expect(parseForexTag("[USD 1,234.56] some merchant")).toEqual({
      currency: "USD",
      amount: 1234.56,
    });
  });

  it("returns null when the description has no forex tag", () => {
    expect(parseForexTag("Rs.500 debited via UPI")).toBeNull();
    expect(parseForexTag(null)).toBeNull();
  });
});

describe("localDateISO", () => {
  it("formats the local calendar date instead of the UTC date", () => {
    expect(localDateISO(new Date(2026, 0, 2, 0, 30))).toBe("2026-01-02");
    expect(localDateISO(new Date(2026, 11, 31, 23, 59))).toBe("2026-12-31");
  });
});
