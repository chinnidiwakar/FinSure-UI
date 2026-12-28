export type WidgetId =
  | "pulse"
  | "net_worth"
  | "balance_sheet"
  | "money_flow"
  | "outflows_donut"
  | "investments"
  | "top_merchants"
  | "recent_txns";

export type WidgetWidth = "half" | "full";
export type WidgetHeight = "compact" | "standard" | "tall";

export interface WidgetConfig {
  id: WidgetId;
  label: string;
  width: WidgetWidth;
  height: WidgetHeight;
  visible: boolean;
  collapsed: boolean;
}

export const DASHBOARD_STORAGE_KEY = "finsure_dashboard_widgets";
export const MASONRY_GAP = 24;

export const DEFAULT_WIDGETS: WidgetConfig[] = [
  { id: "pulse", label: "Pulse & Action Items", width: "full", height: "standard", visible: true, collapsed: false },
  { id: "net_worth", label: "Net Worth Chart", width: "half", height: "standard", visible: true, collapsed: false },
  { id: "money_flow", label: "Money Flow", width: "half", height: "standard", visible: true, collapsed: false },
  { id: "balance_sheet", label: "Balance Sheet", width: "full", height: "standard", visible: true, collapsed: false },
  { id: "outflows_donut", label: "Outflows by Category", width: "full", height: "standard", visible: true, collapsed: false },
  { id: "investments", label: "Investments", width: "half", height: "standard", visible: true, collapsed: false },
  { id: "top_merchants", label: "Top Merchants", width: "half", height: "standard", visible: true, collapsed: false },
  { id: "recent_txns", label: "Recent Activity", width: "full", height: "standard", visible: true, collapsed: false },
];

export const HEIGHT_PRESET_WIDGETS: ReadonlySet<WidgetId> = new Set(["net_worth", "money_flow"]);

export const WIDGET_CHART_HEIGHTS: Partial<Record<WidgetId, Record<WidgetHeight, string>>> = {
  net_worth: { compact: "h-40", standard: "h-56", tall: "h-72" },
  money_flow: { compact: "h-36", standard: "h-44", tall: "h-64" },
};

function isWidgetId(value: unknown): value is WidgetId {
  return DEFAULT_WIDGETS.some((w) => w.id === value);
}

function isWidth(value: unknown): value is WidgetWidth {
  return value === "half" || value === "full";
}

function isHeight(value: unknown): value is WidgetHeight {
  return value === "compact" || value === "standard" || value === "tall";
}

export function defaultWidgets(): WidgetConfig[] {
  return DEFAULT_WIDGETS.map((w) => ({ ...w }));
}

export function normalizeWidgets(raw: unknown): WidgetConfig[] {
  if (!Array.isArray(raw)) return defaultWidgets();
  const seen = new Set<WidgetId>();
  const normalized: WidgetConfig[] = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Partial<WidgetConfig> & { fullWidth?: boolean };
    if (!isWidgetId(item.id) || seen.has(item.id)) continue;
    const def = DEFAULT_WIDGETS.find((w) => w.id === item.id)!;
    const legacyWidth: WidgetWidth | undefined =
      typeof item.fullWidth === "boolean" ? (item.fullWidth ? "full" : "half") : undefined;
    normalized.push({
      id: item.id,
      label: def.label,
      width: isWidth(item.width) ? item.width : legacyWidth ?? def.width,
      height: isHeight(item.height) ? item.height : def.height,
      visible: typeof item.visible === "boolean" ? item.visible : def.visible,
      collapsed: typeof item.collapsed === "boolean" ? item.collapsed : false,
    });
    seen.add(item.id);
  }

  for (const def of DEFAULT_WIDGETS) {
    if (!seen.has(def.id)) normalized.push({ ...def });
  }
  return normalized;
}

export function loadWidgets(storageKey = DASHBOARD_STORAGE_KEY): WidgetConfig[] {
  try {
    if (typeof localStorage === "undefined") return defaultWidgets();
    const saved = localStorage.getItem(storageKey);
    if (saved) return normalizeWidgets(JSON.parse(saved));
  } catch {
    // ignore malformed storage / private mode
  }
  return defaultWidgets();
}

export function saveWidgets(items: WidgetConfig[], storageKey = DASHBOARD_STORAGE_KEY): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(storageKey, JSON.stringify(items));
    }
  } catch {
    // ignore storage quota / private mode
  }
}

export function toggleWidgetVisibility(items: WidgetConfig[], id: WidgetId): WidgetConfig[] {
  return items.map((w) => (w.id === id ? { ...w, visible: !w.visible } : w));
}

export function toggleWidgetCollapsed(items: WidgetConfig[], id: WidgetId): WidgetConfig[] {
  return items.map((w) => (w.id === id ? { ...w, collapsed: !w.collapsed } : w));
}

export function setWidgetWidth(items: WidgetConfig[], id: WidgetId, width: WidgetWidth): WidgetConfig[] {
  return items.map((w) => (w.id === id ? { ...w, width } : w));
}

export function setWidgetHeight(items: WidgetConfig[], id: WidgetId, height: WidgetHeight): WidgetConfig[] {
  if (!HEIGHT_PRESET_WIDGETS.has(id)) return items;
  return items.map((w) => (w.id === id ? { ...w, height } : w));
}

export function moveWidget(items: WidgetConfig[], id: WidgetId, direction: -1 | 1): WidgetConfig[] {
  const idx = items.findIndex((w) => w.id === id);
  if (idx === -1) return items;
  const target = idx + direction;
  if (target < 0 || target >= items.length) return items;
  const next = [...items];
  const [moved] = next.splice(idx, 1);
  next.splice(target, 0, moved);
  return next;
}

export function moveWidgetTo(items: WidgetConfig[], draggedId: WidgetId, targetId: WidgetId): WidgetConfig[] {
  if (draggedId === targetId) return items;
  const from = items.findIndex((w) => w.id === draggedId);
  const to = items.findIndex((w) => w.id === targetId);
  if (from === -1 || to === -1) return items;
  const next = [...items];
  const [moved] = next.splice(from, 1);
  const targetIdx = next.findIndex((w) => w.id === targetId);
  const insertAt = from < to ? targetIdx + 1 : targetIdx;
  next.splice(insertAt, 0, moved);
  return next;
}

export function chartHeightClass(widgetId: WidgetId, height: WidgetHeight): string {
  return WIDGET_CHART_HEIGHTS[widgetId]?.[height] ?? WIDGET_CHART_HEIGHTS[widgetId]?.standard ?? "h-56";
}

export function computeMasonrySpan(heightPx: number, gapPx = MASONRY_GAP): number {
  if (!Number.isFinite(heightPx) || heightPx <= 0) return 1;
  return Math.max(1, Math.ceil(heightPx + gapPx));
}
