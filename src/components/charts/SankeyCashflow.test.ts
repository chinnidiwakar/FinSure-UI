import { describe, expect, it } from "vitest";
import type { CategorySpend } from "@/api/types";
import { buildSankeyFlow, buildSankeyGraphLayout } from "./SankeyCashflow";

function cat(category: string, total: number): CategorySpend {
  return {
    category,
    total,
    pct: 0,
    txn_count: 1,
    user_set_count: 0,
    prev_total: 0,
  };
}

describe("buildSankeyFlow", () => {
  it("balances income, spending and saved into one flow total", () => {
    const model = buildSankeyFlow([cat("Salary", 120000)], [cat("Rent", 45000)], 120000, 45000);
    expect(model.totalFlow).toBe(120000);
    expect(model.saved).toBe(75000);
    expect(model.deficit).toBe(0);
    expect(model.left.reduce((s, n) => s + n.value, 0)).toBe(120000);
    expect(model.right.reduce((s, n) => s + n.value, 0)).toBe(120000);
    expect(model.right.find((n) => n.kind === "saved")?.label).toBe("Saved");
  });

  it("adds a From Savings source when spending exceeds income", () => {
    const model = buildSankeyFlow([cat("Salary", 10000)], [cat("Rent", 15000)], 10000, 15000);
    expect(model.totalFlow).toBe(15000);
    expect(model.deficit).toBe(5000);
    expect(model.saved).toBe(0);
    expect(model.left.find((n) => n.kind === "deficit")).toMatchObject({
      label: "From Savings",
      value: 5000,
    });
    expect(model.left.reduce((s, n) => s + n.value, 0)).toBe(15000);
    expect(model.right.reduce((s, n) => s + n.value, 0)).toBe(15000);
  });

  it("keeps top five categories and folds the rest into Other buckets", () => {
    const expenses = [cat("A", 60), cat("B", 50), cat("C", 40), cat("D", 30), cat("E", 20), cat("F", 15), cat("G", 5)];
    const model = buildSankeyFlow([cat("Salary", 1000)], expenses, 1000, 220);
    const expenseNodes = model.right.filter((n) => n.kind === "expense" || n.kind === "other-spend");
    expect(expenseNodes.filter((n) => n.kind === "expense")).toHaveLength(5);
    expect(expenseNodes.find((n) => n.kind === "other-spend")).toMatchObject({
      label: "Other Spend",
      value: 20,
    });
    expect(model.right.reduce((s, n) => s + n.value, 0)).toBe(1000);
  });

  it("merges duplicate category labels and drops zero/negative values", () => {
    const model = buildSankeyFlow(
      [cat("Salary", 100), cat("salary", 25), cat("Bonus", 0), cat("Gift", -4)],
      [cat("Rent", 30), cat("rent", 10)],
      125,
      40
    );
    expect(model.left).toHaveLength(1);
    expect(model.left[0]).toMatchObject({ label: "Salary", value: 125 });
    expect(model.right.find((n) => n.kind === "expense")).toMatchObject({ label: "Rent", value: 40 });
  });

  it("handles fallback labels when category lists are empty", () => {
    const model = buildSankeyFlow([], [], 5000, 0);
    expect(model.left).toHaveLength(1);
    expect(model.left[0]).toMatchObject({ label: "Income", value: 5000 });
    expect(model.right[0]).toMatchObject({ label: "Saved", value: 5000 });
  });

  it("returns an empty model when there is nothing to display", () => {
    const model = buildSankeyFlow([], [], 0, 0);
    expect(model.totalFlow).toBe(0);
    expect(model.left).toEqual([]);
    expect(model.right).toEqual([]);
  });

  it("lays out a central Cash Flow spine with inward labels and link strokes", () => {
    const model = buildSankeyFlow(
      [cat("Salary", 120000), cat("Freelance", 20000)],
      [cat("Rent", 45000), cat("Food", 25000)],
      140000,
      70000
    );
    const layout = buildSankeyGraphLayout(model, 880);
    const center = layout.nodes.find((n) => n.id === "cash-flow-node");
    expect(center?.side).toBe("center");
    expect(layout.barW).toBe(15);
    expect(layout.nodes.filter((n) => n.side === "left").every((n) => n.labelRight)).toBe(true);
    expect(layout.nodes.filter((n) => n.side === "right").every((n) => !n.labelRight)).toBe(true);
    expect(layout.links).toHaveLength(model.left.length + model.right.length);
    for (const link of layout.links) {
      const source = layout.nodes.find((n) => n.id === link.sourceId);
      const target = layout.nodes.find((n) => n.id === link.targetId);
      expect(source).toBeDefined();
      expect(target).toBeDefined();
      expect(link.width).toBeGreaterThan(0);
      expect(link.x2).toBeGreaterThan(link.x1);
    }
  });
});
