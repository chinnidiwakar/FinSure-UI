import { describe, expect, it } from "vitest";
import type { TransactionRead } from "@/api/types";
import {
  allSelected,
  groupTransactionsByDate,
  someSelected,
  toggleGroupSelection,
  toggleSelection,
} from "./transactionList";

function txn(id: string, date: string, amount: string): TransactionRead {
  return { id, txn_date: date, amount } as unknown as TransactionRead;
}

describe("transactionList helpers", () => {
  it("groups by date and accumulates running net across groups", () => {
    const groups = groupTransactionsByDate([
      txn("a", "2026-12-28", "-100"),
      txn("b", "2026-12-28", "40"),
      txn("c", "2026-12-27", "250"),
      txn("d", "2026-12-26", "-25"),
    ]);
    expect(groups.map((g) => g.date)).toEqual(["2026-12-28", "2026-12-27", "2026-12-26"]);
    expect(groups[0]).toMatchObject({ net: -60, runningNet: -60 });
    expect(groups[1]).toMatchObject({ net: 250, runningNet: 190 });
    expect(groups[2]).toMatchObject({ net: -25, runningNet: 165 });
  });

  it("toggles individual and group selection in a stable map copy", () => {
    const group = [txn("a", "2026-12-28", "10"), txn("b", "2026-12-28", "-5")];
    const first = toggleSelection(new Map(), group[0]);
    expect([...first.keys()]).toEqual(["a"]);

    const both = toggleGroupSelection(first, group);
    expect(allSelected(["a", "b"], new Set(both.keys()))).toBe(true);

    const partial = toggleSelection(both, group[0]);
    expect(someSelected(["a", "b"], new Set(partial.keys()))).toBe(true);
    expect(allSelected(["a", "b"], new Set(partial.keys()))).toBe(false);

    // Clicking a partially-selected group completes the selection.
    const completed = toggleGroupSelection(partial, group);
    expect(completed.size).toBe(2);

    // Clicking a fully-selected group clears it.
    const none = toggleGroupSelection(completed, group);
    expect(none.size).toBe(0);
  });
});
