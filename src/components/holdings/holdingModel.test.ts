import { describe, expect, it } from "vitest";
import {
  creditUtilization,
  emptyFormData,
  formDataToHolding,
  holdingToFormData,
  maskedAccount,
} from "./holdingModel";
import type { HoldingRead } from "@/api/types";

function holding(overrides: Partial<HoldingRead> = {}): HoldingRead {
  return {
    id: "h1",
    holding_type: "savings_account",
    nickname: "HDFC Savings",
    institution: "HDFC Bank",
    currency: "INR",
    is_asset: true,
    is_active: true,
    metadata: {},
    current_balance: "150000",
    balance_as_of: "2026-04-01",
    ...overrides,
  };
}

describe("holdingModel", () => {
  it("round-trips bank metadata through form data and back", () => {
    const h = holding({ metadata: { account_number: "918010061390129", ifsc_code: "utib0000131" } });
    const form = holdingToFormData(h);
    form.ifsc_code = form.ifsc_code.toUpperCase();

    const payload = formDataToHolding(form);
    expect(payload.metadata.account_number).toBe("918010061390129");
    expect(payload.metadata.ifsc_code).toBe("UTIB0000131");
    expect(payload.institution).toBe("HDFC Bank");
  });

  it("forces credit cards to liability and captures CC metadata", () => {
    const form = emptyFormData("credit_card");
    form.nickname = "Axis Select";
    form.institution = "Axis Bank";
    form.last4 = "1689";
    form.credit_limit = "725000";
    form.statement_day = "3";
    form.due_days = "20";

    const payload = formDataToHolding(form);
    expect(payload.is_asset).toBe(false);
    expect(payload.metadata.last4).toBe("1689");
    expect(payload.metadata.credit_limit).toBe(725000);
    expect(payload.metadata.statement_day).toBe(3);
    expect(payload.metadata.due_days_after_statement).toBe(20);
  });

  it("derives gold average price from invested amount and grams", () => {
    const form = emptyFormData("gold");
    form.nickname = "Digital gold";
    form.quantity_grams = "5";
    form.invested_value = "5000";
    form.purity = "24K";

    const payload = formDataToHolding(form);
    expect(payload.institution).toBeNull();
    expect(payload.metadata.quantity_grams).toBe(5);
    expect(payload.metadata.average_price).toBe(1000);
  });

  it("masks account numbers, falling back to last4", () => {
    expect(maskedAccount({ account_number: "918010061390129" })).toBe("•••• 0129");
    expect(maskedAccount({ last4: "1689" })).toBe("•••• 1689");
    expect(maskedAccount({})).toBeNull();
  });

  it("computes credit-card utilization and caps at 100%", () => {
    const util = creditUtilization("250000", { credit_limit: 500000 });
    expect(util?.pct).toBe(50);
    expect(util?.limit).toBe(500000);

    const capped = creditUtilization("900000", { credit_limit: 500000 });
    expect(capped?.pct).toBe(100);

    expect(creditUtilization("1000", {})).toBeNull();
  });
});
