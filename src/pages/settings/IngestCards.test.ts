import { describe, expect, it } from "vitest";
import { csvCommitRows, csvDebitCreditAmount, csvReviewRows } from "./IngestCards";

const mapping = { date: "Date", description: "Memo", amount: "Amount", merchant: "Payee", category: "Group", notes: "Note" };
const row = {
  txn_date: "2026-01-31", description: "Tea", amount: "-1234567890.10",
  merchant: "Shop", category: "Food", notes: null,
};
const parsed = {
  rows: [{ ...row, line: 3 }],
  errors: [{
    line: 2, error: "Invalid amount",
    raw: { Date: "2026-01-30", Memo: "Coffee", Amount: "?", Payee: "Cafe", Group: "Drinks", Note: "test" },
  }],
};

describe("CSV review", () => {
  it("keeps errors in line order and lets the user correct all six fields without sending metadata", () => {
    const rows = csvReviewRows(parsed, mapping, "signed");
    expect(rows[0]).toMatchObject({
      line: 2, error: "Invalid amount",
      values: { txn_date: "2026-01-30", description: "Coffee", amount: "?", merchant: "Cafe", category: "Drinks", notes: "test" },
    });
    expect(csvCommitRows(rows)).toBeNull();
    rows[0].values = { ...row, merchant: "New", amount: "+40.30", notes: "Edited" };
    expect(csvCommitRows(rows)).toEqual([{ ...row, merchant: "New", amount: "+40.30", notes: "Edited" }, row]);
  });

  it("excludes skipped errors and accepts legacy rows without line numbers", () => {
    const rows = csvReviewRows({ ...parsed, rows: [row] }, mapping, "signed");
    expect(rows.map((entry) => entry.line)).toEqual([2, 3]);
    rows[0].skip = true;
    expect(csvCommitRows(rows)).toEqual([row]);
    rows[1].skip = true;
    expect(csvCommitRows(rows)).toEqual([]);
  });

  it("requires an explicit signed correction for ambiguous debit / credit errors", () => {
    const rows = csvReviewRows(parsed, { ...mapping, credit: "Amount" }, "debit_credit");
    expect(rows[0].values.amount).toBe("");
    expect(csvCommitRows(rows)).toBeNull();
  });

  it("fills a signed amount from a single debit or credit column", () => {
    expect(csvDebitCreditAmount("12.50", "")).toBe("-12.5");
    expect(csvDebitCreditAmount("0.00", "40.30")).toBe("40.3");
    expect(csvDebitCreditAmount("12.50", "1.00")).toBe("");
    const rows = csvReviewRows({
      rows: [],
      errors: [{
        line: 2, error: "bad date",
        raw: { Date: "bad", Memo: "Coffee", Debit: "12.50", Credit: "", Payee: "Cafe", Group: "Drinks", Note: "test" },
      }],
    }, { ...mapping, amount: null, debit: "Debit", credit: "Credit" }, "debit_credit");
    expect(rows[0].values.amount).toBe("-12.5");
  });

  it.each([{ amount: "NaN" }, { amount: "0.00" }, { description: " " }, { txn_date: "2026-02-30" }])(
    "blocks invalid edited values: %j", (edit) => {
      const rows = csvReviewRows({ rows: [{ ...row, ...edit }], errors: [] }, mapping, "signed");
      expect(csvCommitRows(rows)).toBeNull();
    },
  );
});
