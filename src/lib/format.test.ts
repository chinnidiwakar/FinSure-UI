import { describe, expect, it } from "vitest";
import { localDateISO } from "./format";

describe("localDateISO", () => {
  it("formats the local calendar date instead of the UTC date", () => {
    expect(localDateISO(new Date(2026, 0, 2, 0, 30))).toBe("2026-01-02");
    expect(localDateISO(new Date(2026, 11, 31, 23, 59))).toBe("2026-12-31");
  });
});
