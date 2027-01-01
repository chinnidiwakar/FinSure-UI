import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const accountsPage = readFileSync(new URL("./AccountsPage.tsx", import.meta.url), "utf8");
const holdingActions = readFileSync(new URL("../components/holdings/HoldingActions.tsx", import.meta.url), "utf8");
const pageHeader = readFileSync(new URL("../components/ds/PageHeader.tsx", import.meta.url), "utf8");

describe("accounts header actions", () => {
  it("keeps Reconcile and Add account on one row and puts the summary underneath", () => {
    expect(accountsPage).toMatch(/flex items-center gap-2[\s\S]*ReconcileButton showStatus=\{false\}[\s\S]*AddHoldingButton/);
    expect(accountsPage).toMatch(/<ReconcileStatus \/>/);
    expect(holdingActions).toMatch(/showStatus = true/);
    expect(holdingActions).toMatch(/if \(!showStatus\) return button/);
  });

  it("top-aligns page header actions so a taller control cannot shift its neighbor", () => {
    expect(pageHeader).toMatch(/flex flex-wrap items-start justify-end gap-2/);
    expect(pageHeader).not.toMatch(/flex items-center gap-2 min-w-0 max-w-full self-start overflow-x-auto/);
  });
});
