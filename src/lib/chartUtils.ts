export interface IndexRange {
  start: number;
  end: number;
}

export function clampIndex(index: number, length: number): number {
  if (length <= 0) return 0;
  if (!Number.isFinite(index)) return 0;
  return Math.min(length - 1, Math.max(0, Math.round(index)));
}

export function normalizeRange(range: IndexRange | null | undefined, length: number): IndexRange | null {
  if (!range || length <= 0) return null;
  const start = clampIndex(Math.min(range.start, range.end), length);
  const end = clampIndex(Math.max(range.start, range.end), length);
  return { start, end };
}

export function rangeFromPoints(a: number, b: number, length: number): IndexRange | null {
  if (length <= 0) return null;
  return normalizeRange({ start: a, end: b }, length);
}

export function sliceByRange<T>(items: T[], range: IndexRange | null | undefined): T[] {
  const normalized = normalizeRange(range, items.length);
  if (!normalized) return items;
  return items.slice(normalized.start, normalized.end + 1);
}

export function rangeSpan(range: IndexRange | null | undefined): number {
  if (!range) return 0;
  return Math.abs(range.end - range.start) + 1;
}

export function formatIndexRange(
  range: IndexRange | null | undefined,
  labels: (index: number) => string,
  length: number,
): string | null {
  const normalized = normalizeRange(range, length);
  if (!normalized) return null;
  return `${labels(normalized.start)} – ${labels(normalized.end)}`;
}
