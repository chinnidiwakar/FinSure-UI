import { describe, expect, it } from "vitest";
import {
  DEFAULT_WIDGETS,
  chartHeightClass,
  computeMasonrySpan,
  defaultWidgets,
  moveWidget,
  moveWidgetTo,
  normalizeWidgets,
  setWidgetHeight,
  setWidgetWidth,
  toggleWidgetCollapsed,
  toggleWidgetVisibility,
} from "./dashboardLayout";

describe("dashboardLayout", () => {
  it("migrates legacy fullWidth entries and appends missing widgets", () => {
    const result = normalizeWidgets([
      { id: "recent_txns", label: "Old label", fullWidth: false, visible: false },
      { id: "net_worth", label: "Net Worth", fullWidth: false, visible: true },
      { id: "unknown", label: "Whatever", visible: true },
    ]);
    expect(result.map((w) => w.id)).toContain("pulse");
    expect(result).toHaveLength(DEFAULT_WIDGETS.length);
    expect(result.find((w) => w.id === "recent_txns")).toMatchObject({
      label: "Recent Activity",
      width: "half",
      visible: false,
      collapsed: false,
    });
    // Legacy false fullWidth maps to half; old undefined keeps new default.
    expect(result.find((w) => w.id === "net_worth")?.width).toBe("half");
    expect(result.find((w) => w.id === "balance_sheet")?.width).toBe("full");
  });

  it("falls back to defaults for malformed data", () => {
    expect(normalizeWidgets(null)).toEqual(defaultWidgets());
    expect(normalizeWidgets("nope")).toEqual(defaultWidgets());
  });

  it("moves widgets one step and clamps edges", () => {
    const items = defaultWidgets();
    const moved = moveWidget(items, "pulse", 1);
    expect(moved[0].id).toBe("net_worth");
    expect(moved[1].id).toBe("pulse");
    expect(moveWidget(items, "pulse", -1)).toBe(items);
    expect(moveWidget(items, "recent_txns", 1)).toBe(items);
  });

  it("drops a dragged widget next to its target", () => {
    const items = defaultWidgets();
    const movedDown = moveWidgetTo(items, "pulse", "balance_sheet");
    expect(movedDown.map((w) => w.id).indexOf("pulse")).toBe(
      movedDown.map((w) => w.id).indexOf("balance_sheet") + 1
    );
    const movedUp = moveWidgetTo(items, "recent_txns", "pulse");
    expect(movedUp[0].id).toBe("recent_txns");
    expect(movedUp[1].id).toBe("pulse");
  });

  it("toggles visibility/collapse and updates width/height only where supported", () => {
    const items = defaultWidgets();
    expect(toggleWidgetVisibility(items, "pulse").find((w) => w.id === "pulse")?.visible).toBe(false);
    expect(toggleWidgetCollapsed(items, "pulse").find((w) => w.id === "pulse")?.collapsed).toBe(true);
    expect(setWidgetWidth(items, "pulse", "half").find((w) => w.id === "pulse")?.width).toBe("half");
    expect(setWidgetHeight(items, "net_worth", "tall").find((w) => w.id === "net_worth")?.height).toBe("tall");
    // Height presets only apply to chart widgets.
    expect(setWidgetHeight(items, "pulse", "tall").find((w) => w.id === "pulse")?.height).toBe("standard");
  });

  it("computes chart height classes and masonry spans", () => {
    expect(chartHeightClass("net_worth", "compact")).toBe("h-40");
    expect(chartHeightClass("money_flow", "tall")).toBe("h-64");
    expect(chartHeightClass("pulse", "compact")).toBe("h-56");
    expect(computeMasonrySpan(200)).toBe(224);
    expect(computeMasonrySpan(0)).toBe(1);
  });
});
