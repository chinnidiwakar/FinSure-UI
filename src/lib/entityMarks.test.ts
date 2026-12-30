import { describe, expect, it } from "vitest";
import {
  holdingMarkKind,
  institutionKind,
  isCashEntityLabel,
  isUpiEntityLabel,
  metalKindFromLabel,
} from "./entityMarks";

describe("isCashEntityLabel", () => {
  it("matches cash wallet nicknames and institutions", () => {
    expect(isCashEntityLabel("Cash")).toBe(true);
    expect(isCashEntityLabel("Cash Wallet")).toBe(true);
    expect(isCashEntityLabel("wallet")).toBe(true);
    expect(isCashEntityLabel("Petty cash")).toBe(true);
  });

  it("does not treat unrelated labels as cash", () => {
    expect(isCashEntityLabel("HDFC Savings")).toBe(false);
    expect(isCashEntityLabel("Paytm Wallet")).toBe(false);
    expect(isCashEntityLabel("")).toBe(false);
    expect(isCashEntityLabel(null)).toBe(false);
  });
});

describe("isUpiEntityLabel", () => {
  it("matches UPI merchant and description labels", () => {
    expect(isUpiEntityLabel("UPI")).toBe(true);
    expect(isUpiEntityLabel("UPI Payment")).toBe(true);
    expect(isUpiEntityLabel("UPI/123456")).toBe(true);
    expect(isUpiEntityLabel("Paid via UPI")).toBe(true);
  });

  it("does not treat unrelated merchants as UPI", () => {
    expect(isUpiEntityLabel("Swiggy")).toBe(false);
    expect(isUpiEntityLabel("Unknown")).toBe(false);
    expect(isUpiEntityLabel("")).toBe(false);
  });
});

describe("metal and holding marks", () => {
  it("distinguishes gold and silver labels", () => {
    expect(metalKindFromLabel("MMTC Gold")).toBe("gold");
    expect(metalKindFromLabel("Silver 999")).toBe("silver");
    expect(metalKindFromLabel("HDFC", "silver")).toBe("silver");
  });

  it("maps portfolio holding types to icon kinds", () => {
    expect(holdingMarkKind("stock", "RELIANCE")).toBe("stock");
    expect(holdingMarkKind("mutual_fund", "Parag Parikh")).toBe("fund");
    expect(holdingMarkKind("ppf", "HDFC PPF")).toBe("ppf");
    expect(holdingMarkKind("gold", "Coins", "silver")).toBe("silver");
  });

  it("maps unknown institutions by type", () => {
    expect(institutionKind("Cash", "Cash")).toBe("cash");
    expect(institutionKind("MFCentral", "CAS")).toBe("mfcentral");
    expect(institutionKind("Scapia", "Scapia Card")).toBe("scapia");
    expect(institutionKind("Pluxee", "Meal card")).toBe("pluxee");
    expect(institutionKind(null, "Unknown card", "credit_card")).toBe("card");
    expect(institutionKind("Local Bank", "Savings")).toBe("landmark");
  });
});
