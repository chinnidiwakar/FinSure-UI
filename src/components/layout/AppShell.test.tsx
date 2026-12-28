import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const appShell = readFileSync(new URL("./AppShell.tsx", import.meta.url), "utf8");

describe("mobile app header controls", () => {
  it("keeps icon controls at least 44px tall and wide", () => {
    expect(appShell).toMatch(/min-h-11 min-w-11[^"`]*transition-colors/);
  });
});
