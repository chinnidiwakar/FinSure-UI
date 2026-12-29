import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { createMoneyFormatters, PRIVACY_MASK } from "@/lib/privacy";
import { fmtAxis } from "@/components/spend/DailyBurnChart";

vi.mock("@/context/AppContext", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/context/AppContext")>();
  return {
    ...actual,
    useMoney: () => createMoneyFormatters(true),
  };
});

import { SankeyCashflow } from "@/components/charts/SankeyCashflow";

describe("chart privacy masking", () => {
  it("masks Sankey SVG labels, hover readout and native titles", () => {
    const html = renderToStaticMarkup(
      <SankeyCashflow
        incomeCategories={[
          {
            category: "Salary",
            total: "120000",
            pct: 100,
            txn_count: 1,
            user_set_count: 0,
            prev_total: "0",
          },
        ]}
        expenseCategories={[
          {
            category: "Rent",
            total: "45000",
            pct: 100,
            txn_count: 1,
            user_set_count: 0,
            prev_total: "0",
          },
        ]}
        totalIncome={120000}
        totalSpend={45000}
      />
    );
    expect(html).toContain(PRIVACY_MASK);
    expect(html).toContain(`<title>Salary: ${PRIVACY_MASK}</title>`);
    expect(html).not.toContain("₹");
    expect(html).not.toContain("1,20,000");
    expect(html).not.toContain("45,000");
  });

  it("keeps the axis formatter readable before privacy masking is applied", () => {
    expect(fmtAxis(2500)).toBe("₹3K");
    expect(fmtAxis(250000)).toBe("₹2.5L");
  });
});
