import { describe, expect, it } from "vitest";
import { periodHotkeyDirection } from "./usePeriodHotkeys";

describe("periodHotkeyDirection", () => {
  it("maps arrow keys to period moves", () => {
    expect(periodHotkeyDirection("ArrowLeft", false)).toBe(-1);
    expect(periodHotkeyDirection("ArrowRight", false)).toBe(1);
  });

  it("ignores other keys and modified arrows", () => {
    expect(periodHotkeyDirection("Enter", false)).toBeNull();
    expect(periodHotkeyDirection("ArrowLeft", true)).toBeNull();
    expect(periodHotkeyDirection("ArrowRight", true)).toBeNull();
  });
});
