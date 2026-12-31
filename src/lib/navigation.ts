import {
  PieChart,
  CreditCard,
  Receipt,
  CalendarClock,
  BarChart3,
  TrendingUp,
  Landmark,
  ShieldCheck,
  Settings,
  User,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  hue: string;
}

// Each destination carries its own hue so the rail reads as a set of distinct,
// recognisable places rather than a row of identical glyphs. Hues are drawn from
// the shared chart ramp to stay harmonious with category colours elsewhere.
export const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Home", icon: PieChart, end: true, hue: "#12b76a" },
  { to: "/transactions", label: "Transactions", icon: CreditCard, hue: "#2e90fa" },
  { to: "/spend", label: "Spend", icon: Receipt, hue: "#ff692e" },
  { to: "/bills", label: "Bills", icon: CalendarClock, hue: "#f79009" },
  { to: "/reports", label: "Reports", icon: BarChart3, hue: "#f23e94" },
  { to: "/portfolio", label: "Portfolio", icon: TrendingUp, hue: "#06aed4" },
  { to: "/accounts", label: "Accounts", icon: Landmark, hue: "#0e9384" },
  { to: "/insurance", label: "Insurance", icon: ShieldCheck, hue: "#10b981" },
  { to: "/settings", label: "Settings", icon: Settings, hue: "#737373" },
  // New user‑specific settings shortcut at the bottom of the nav rail
  { to: "/settings?tab=user", label: "My Account", icon: User, hue: "#5b21b6" },
];

// First five stay in the mobile tab bar; the rest are reachable via "More".
export const MOBILE_PRIMARY = new Set(["/", "/transactions", "/spend", "/bills", "/reports"]);
