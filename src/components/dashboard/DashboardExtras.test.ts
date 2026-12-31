import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const extras = readFileSync(new URL("./DashboardExtras.tsx", import.meta.url), "utf8");
const indexCss = readFileSync(new URL("../../index.css", import.meta.url), "utf8");

describe("dashboard KPI amounts", () => {
  it("scales money figures to the card instead of overflowing", () => {
    expect(extras.match(/finos-kpi-card/g)?.length).toBe(4);
    expect(extras.match(/finos-kpi-amount/g)?.length).toBe(4);
    expect(indexCss).toMatch(/\.finos-kpi-card \{[\s\S]*?container-type: inline-size;/);
    expect(indexCss).toMatch(/\.finos-kpi-amount \{[\s\S]*?font-size: clamp\(15px, 13cqi, 24px\);/);
    expect(indexCss).toMatch(/\.finos-kpi-amount \{[\s\S]*?white-space: nowrap;/);
  });
});
