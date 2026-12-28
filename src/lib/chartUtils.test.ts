import { describe, expect, it } from "vitest";
import {
  clampIndex,
  formatIndexRange,
  normalizeRange,
  rangeFromPoints,
  rangeSpan,
  sliceByRange,
} from "./chartUtils";

describe("chartUtils", () => {
  it("clamps indices into bounds", () => {
    expect(clampIndex(-5, 10)).toBe(0);
    expect(clampIndex(99, 10)).toBe(9);
    expect(clampIndex(3.6, 10)).toBe(4);
    expect(clampIndex(2, 0)).toBe(0);
  });

  it("normalizes unordered ranges and handles missing/invalid length", () => {
    expect(normalizeRange({ start: 8, end: 3 }, 10)).toEqual({ start: 3, end: 8 });
    expect(normalizeRange({ start: -4, end: 50 }, 5)).toEqual({ start: 0, end: 4 });
    expect(normalizeRange(null, 5)).toBeNull();
    expect(normalizeRange({ start: 1, end: 2 }, 0)).toBeNull();
  });

  it("builds ranges from drag points and slices inclusively", () => {
    const range = rangeFromPoints(6, 2, 10);
    expect(range).toEqual({ start: 2, end: 6 });
    expect(sliceByRange(["a", "b", "c", "d", "e", "f", "g"], range)).toEqual([
      "c",
      "d",
      "e",
      "f",
      "g",
    ]);
    expect(sliceByRange(["a", "b"], null)).toEqual(["a", "b"]);
  });

  it("reports span and formatted labels", () => {
    expect(rangeSpan({ start: 2, end: 5 })).toBe(4);
    expect(rangeSpan(null)).toBe(0);
    expect(
      formatIndexRange({ start: 1, end: 3 }, (i) => `Day ${i + 1}`, 5)
    ).toBe("Day 2 – Day 4");
    expect(formatIndexRange(null, (i) => `Day ${i + 1}`, 5)).toBeNull();
  });
});
