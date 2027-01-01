import { describe, expect, it } from "vitest";
import { TRANSFER_KIND_LABELS, transferMatchKey } from "./TransferMatchesBanner";

describe("transfer matches banner helpers", () => {
  it("keys pairs by debit:credit", () => {
    expect(
      transferMatchKey({ debit: { id: "d1" }, credit: { id: "c1" } } as never)
    ).toBe("d1:c1");
  });

  it("labels every transfer kind", () => {
    expect(Object.keys(TRANSFER_KIND_LABELS)).toEqual(
      expect.arrayContaining([
        "funds_movement",
        "cc_payment",
        "investment_contribution",
        "loan_payment",
      ])
    );
  });
});
