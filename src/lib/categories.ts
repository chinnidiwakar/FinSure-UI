/**
 * Single source of truth for category colour. Every surface that paints a
 * category — donut, bar list, cashflow strip, chips — derives from here so a
 * category keeps one identity across the app.
 */
// Curated from the Sure chart ramps — vivid but harmonious, and legible on both
// the light and AMOLED surfaces. Keep this in sync with `--chart-*` in index.css.
const RAMP = [
  "#12b76a", // green
  "#2e90fa", // blue
  "#875bf7", // violet
  "#d444f1", // fuchsia
  "#f23e94", // pink
  "#ff692e", // orange
  "#f79009", // amber
  "#06aed4", // cyan
  "#f13636", // red
  "#6172f3", // indigo
  "#9e9e9e", // neutral fallback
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
