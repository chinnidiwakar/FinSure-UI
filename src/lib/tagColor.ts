import type { CSSProperties } from "react";

// Tag colour resolution shared by chips, filters and the tag manager.
// Backend accepts `#RRGGBB` or a short palette token; legacy/unknown values
// fall back to undefined (neutral chip) rather than rendering broken CSS.

const TAG_PALETTE: Record<string, string> = {
  blue: "#3b82f6",
  green: "#22c55e",
  red: "#ef4444",
  orange: "#f97316",
  amber: "#f59e0b",
  yellow: "#eab308",
  purple: "#8b5cf6",
  pink: "#ec4899",
  teal: "#14b8a6",
  indigo: "#6366f1",
  slate: "#64748b",
  gray: "#6b7280",
};

export const TAG_COLOR_OPTIONS: Array<{ name: string; hex: string }> = [
  { name: "blue", hex: TAG_PALETTE.blue },
  { name: "green", hex: TAG_PALETTE.green },
  { name: "teal", hex: TAG_PALETTE.teal },
  { name: "amber", hex: TAG_PALETTE.amber },
  { name: "orange", hex: TAG_PALETTE.orange },
  { name: "red", hex: TAG_PALETTE.red },
  { name: "pink", hex: TAG_PALETTE.pink },
  { name: "purple", hex: TAG_PALETTE.purple },
  { name: "indigo", hex: TAG_PALETTE.indigo },
  { name: "slate", hex: TAG_PALETTE.slate },
];

export function resolveTagColor(color?: string | null): string | undefined {
  if (!color) return undefined;
  const raw = color.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw;
  return TAG_PALETTE[raw.toLowerCase()];
}

export function tagChipStyle(color?: string | null, active = false): CSSProperties | undefined {
  const hex = resolveTagColor(color);
  if (!hex) return undefined;
  if (active) {
    return {
      borderColor: `color-mix(in srgb, ${hex} 55%, transparent)`,
      backgroundColor: `color-mix(in srgb, ${hex} 22%, transparent)`,
    };
  }
  return {
    borderColor: `color-mix(in srgb, ${hex} 35%, transparent)`,
    backgroundColor: `color-mix(in srgb, ${hex} 10%, transparent)`,
  };
}
