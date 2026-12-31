import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const appShell = readFileSync(new URL("./AppShell.tsx", import.meta.url), "utf8");
const indexCss = readFileSync(new URL("../../index.css", import.meta.url), "utf8");

describe("mobile app header controls", () => {
  it("keeps icon controls at least 44px tall and wide", () => {
    expect(appShell.match(/className="finos-header-icon/g)?.length).toBeGreaterThanOrEqual(4);
    expect(indexCss).toMatch(/\.finos-header-icon \{[\s\S]*?min-height: 2\.75rem;[\s\S]*?min-width: 2\.75rem;/);
  });

  it("paints hover on a centered chip instead of the full hit target", () => {
    expect(appShell).toMatch(/finos-header-icon-chip/);
    expect(indexCss).toMatch(/\.finos-header-icon:hover \.finos-header-icon-chip \{[\s\S]*?background: var\(--color-surface-hover\);/);
    expect(indexCss).toMatch(/header button:not\(:disabled\):not\(\[role="tab"\]\):not\(\[role="switch"\]\):hover/);
  });
});

describe("mobile bottom navigation", () => {
  it("gives every tab the same equal-width hit target", () => {
    expect(appShell).toMatch(/finos-bottom-nav/);
    expect(appShell).toMatch(/finos-bottom-nav-item/);
    expect(appShell).not.toMatch(/justify-around py-1\.5 px-2/);
    expect(indexCss).toMatch(/\.finos-bottom-nav \{[\s\S]*?grid-template-columns: repeat\(7, minmax\(0, 1fr\)\);/);
    expect(appShell).toMatch(/settings\?tab=account/);
    expect(indexCss).toMatch(/\.finos-bottom-nav-item \{[\s\S]*?min-height: 2\.75rem;/);
    expect(indexCss).toMatch(/\.finos-bottom-nav button\.finos-bottom-nav-item:hover/);
  });
});
