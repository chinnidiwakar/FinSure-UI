import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { TxnAmount } from "./TxnAmount";

const html = (props: Parameters<typeof TxnAmount>[0]) => renderToStaticMarkup(<TxnAmount {...props} />);

describe("TxnAmount", () => {
  it("renders an ordinary INR row unchanged", () => {
    const out = html({ amount: "-276.00" });
    expect(out).toContain("₹276");
    expect(out).not.toContain("USD");
  });

  it("shows the foreign value while the INR is unsettled", () => {
    const out = html({ amount: "0.00", fxCurrency: "USD", fxAmount: "25.00" });
    expect(out).toContain("$25.00");
    expect(out).toContain("USD");
    expect(out).not.toContain("₹0");
  });

  it("shows INR primary with the foreign value underneath once settled", () => {
    const out = html({
      amount: "-2180.00",
      fxCurrency: "USD",
      fxAmount: "25.00",
      fxInrAmount: "-2180.00",
    });
    expect(out).toContain("₹2,180");
    expect(out).toContain("$25.00");
  });

  it("keeps the foreign value even if amount is 0 but fx is typed", () => {
    const out = html({ amount: "0", fxCurrency: "USD", fxAmount: "1.36" });
    expect(out).toContain("$1.36");
  });
});
