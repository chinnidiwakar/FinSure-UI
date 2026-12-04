/**
 * Single source of truth for category colour. Every surface that paints a
 * category — donut, bar list, cashflow strip, chips — derives from here so a
 * category keeps one identity across the app.
 */
const RAMP = [
  "#f87171",
  "#fb923c",
  "#fbbf24",
  "#34d399",
  "#38bdf8",
  "#818cf8",
  "#c084fc",
  "#f472b6",
  "#22d3ee",
  "#a3e635",
  "#94a3b8",
];

export function categoryColor(name: string | null | undefined): string {
  const key = (name ?? "Uncategorized").trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) | 0;
  return RAMP[Math.abs(hash) % RAMP.length];
}

export function categoryColorAt(index: number): string {
  return RAMP[Math.abs(index) % RAMP.length];
}

export { RAMP as CATEGORY_COLOR_RAMP };
