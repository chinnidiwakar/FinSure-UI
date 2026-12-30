/**
 * Single source of truth for a category's identity — colour *and* outline icon.
 * Every surface that names a category (donut, bar list, chips, selectors) derives
 * from here so a category looks the same everywhere it appears.
 *
 * Keys mirror the backend's STANDARD_CATEGORIES (api/schemas/categories.py).
 * Unknown/user categories fall back to a hashed ramp colour + a neutral tag icon.
 */
import type { LucideIcon } from "lucide-react";
import {
  ArrowLeftRight,
  Banknote,
  Bus,
  CalendarClock,
  ChartLine,
  CircleDashed,
  Coins,
  CreditCard,
  Fuel,
  GraduationCap,
  HandCoins,
  HeartPulse,
  House,
  Percent,
  Plane,
  Popcorn,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  ShoppingBasket,
  Tag,
  UtensilsCrossed,
  Zap,
} from "lucide-react";

export interface CategoryMeta {
  icon: LucideIcon;
  color: string;
}

// Curated ramp — vivid but harmonious, legible on light and AMOLED surfaces.
// No violet or lavender: teal, yellow and slate replace the purple family.
const RAMP = [
  "#12b76a", // green
  "#2e90fa", // blue
  "#0e9384", // teal
  "#eaaa08", // yellow
  "#f23e94", // pink
  "#ff692e", // orange
  "#f79009", // amber
  "#06aed4", // cyan
  "#f13636", // red
  "#667085", // slate
  "#9e9e9e", // neutral fallback
];

/**
 * Deliberate icon + hue per category. Colour is chosen to reinforce the icon's
 * meaning (green for groceries, blue for transport, amber for recurring money…)
 * so the pair reads as one authored identity rather than decoration.
 */
const CATEGORY_META: Record<string, CategoryMeta> = {
  "food & dining": { icon: UtensilsCrossed, color: "#ff692e" },
  groceries: { icon: ShoppingBasket, color: "#12b76a" },
  transport: { icon: Bus, color: "#2e90fa" },
  fuel: { icon: Fuel, color: "#f79009" },
  shopping: { icon: ShoppingBag, color: "#f23e94" },
  entertainment: { icon: Popcorn, color: "#eaaa08" },
  health: { icon: HeartPulse, color: "#f13636" },
  utilities: { icon: Zap, color: "#06aed4" },
  rent: { icon: House, color: "#0e9384" },
  salary: { icon: Banknote, color: "#12b76a" },
  "dividend income": { icon: Coins, color: "#06aed4" },
  investments: { icon: ChartLine, color: "#65a30d" },
  transfer: { icon: ArrowLeftRight, color: "#2e90fa" },
  emi: { icon: CalendarClock, color: "#f79009" },
  insurance: { icon: ShieldCheck, color: "#b54708" },
  education: { icon: GraduationCap, color: "#667085" },
  travel: { icon: Plane, color: "#0e9384" },
  "banking fees": { icon: Percent, color: "#9e9e9e" },
  "credit card payment": { icon: CreditCard, color: "#9e9e9e" },
  subscription: { icon: RefreshCw, color: "#f23e94" },
  lending: { icon: HandCoins, color: "#ff692e" },
  other: { icon: Tag, color: "#9e9e9e" },
  uncategorized: { icon: CircleDashed, color: "#9e9e9e" },
};

function keyOf(name: string | null | undefined): string {
  return (name ?? "Uncategorized").trim().toLowerCase();
}

function hashColor(key: string): string {
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) | 0;
  return RAMP[Math.abs(hash) % RAMP.length];
}

export function categoryColor(name: string | null | undefined): string {
  const key = keyOf(name);
  return CATEGORY_META[key]?.color ?? hashColor(key);
}

export function categoryIcon(name: string | null | undefined): LucideIcon {
  return CATEGORY_META[keyOf(name)]?.icon ?? Tag;
}

export function categoryMeta(name: string | null | undefined): CategoryMeta {
  const key = keyOf(name);
  return CATEGORY_META[key] ?? { icon: Tag, color: hashColor(key) };
}

export function categoryColorAt(index: number): string {
  return RAMP[Math.abs(index) % RAMP.length];
}

export { RAMP as CATEGORY_COLOR_RAMP };
