import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const modal = readFileSync(new URL("./Modal.tsx", import.meta.url), "utf8");
const indexCss = readFileSync(new URL("../../index.css", import.meta.url), "utf8");

describe("overlay positioning", () => {
  it("portals modals and drawers to document.body so fixed overlays escape page transforms", () => {
    expect(modal).toMatch(/import \{ createPortal \} from "react-dom"/);
    expect(modal.match(/createPortal\(/g)?.length).toBeGreaterThanOrEqual(2);
    expect(modal.match(/document\.body/g)?.length).toBeGreaterThanOrEqual(2);
  });

  it("keeps the modal viewport-bounded, scrollable and privacy-masked", () => {
    expect(modal).toContain("100dvh");
    expect(modal).toContain("overflow-y-auto");
    expect(modal).toContain("privacyMode && \"privacy-blur\"");
    expect(modal).toContain("z-[100]");
  });

  it("does not retain a transform on page-enter containers after animating", () => {
    expect(indexCss).not.toMatch(/\.finos-page-enter\s*\{[\s\S]*?animation:\s*finsure-enter[^;]*\bboth\b/);
  });
});
