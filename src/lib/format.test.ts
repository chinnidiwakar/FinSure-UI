import { describe, expect, it } from "vitest";
import { parseForexTag } from "./format";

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
