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
  it("migrates legacy fullWidth entries, drops removed report widgets and appends missing widgets", () => {
    const result = normalizeWidgets([
      { id: "recent_txns", label: "Old label", fullWidth: false, visible: false },
      { id: "net_worth", label: "Net Worth", fullWidth: false, visible: true },
      { id: "outflows_donut", label: "Outflows", width: "full", visible: true },
      { id: "unknown", label: "Whatever", visible: true },
    ]);
    expect(result.map((w) => w.id)).toEqual(["recent_txns", "pulse", "investments"]);
    expect(result).toHaveLength(DEFAULT_WIDGETS.length);
    expect(result.find((w) => w.id === "recent_txns")).toMatchObject({
      label: "Recent Activity",
      width: "half",
      visible: false,
      collapsed: false,
    });
    expect(result.find((w) => w.id === "net_worth")).toBeUndefined();
    expect(result.find((w) => w.id === "balance_sheet")).toBeUndefined();
    expect(DEFAULT_WIDGETS.map((w) => w.id)).toEqual(["pulse", "investments", "recent_txns"]);
  });

  it("falls back to defaults for malformed data", () => {
    expect(normalizeWidgets(null)).toEqual(defaultWidgets());
    expect(normalizeWidgets("nope")).toEqual(defaultWidgets());
  });

  it("moves widgets one step and clamps edges", () => {
    const items = defaultWidgets();
    const moved = moveWidget(items, "pulse", 1);
    expect(moved[0].id).toBe("investments");
    expect(moved[1].id).toBe("pulse");
    expect(moveWidget(items, "pulse", -1)).toBe(items);
    expect(moveWidget(items, "recent_txns", 1)).toBe(items);
  });

  it("drops a dragged widget next to its target", () => {
    const items = defaultWidgets();
    const movedDown = moveWidgetTo(items, "pulse", "recent_txns");
    expect(movedDown.map((w) => w.id).indexOf("pulse")).toBe(
      movedDown.map((w) => w.id).indexOf("recent_txns") + 1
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
    // Report widgets were removed from the active dashboard set; height presets no longer apply there.
    expect(setWidgetHeight(items, "pulse", "tall").find((w) => w.id === "pulse")?.height).toBe("standard");
  });

  it("computes chart height classes for report widgets and masonry spans", () => {
    expect(chartHeightClass("net_worth", "compact")).toBe("h-40");
    expect(chartHeightClass("money_flow", "tall")).toBe("h-64");
    expect(chartHeightClass("pulse", "compact")).toBe("h-56");
    expect(computeMasonrySpan(200)).toBe(224);
    expect(computeMasonrySpan(0)).toBe(1);
  });
});
