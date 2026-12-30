import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ChartLine,
  CreditCard,
  Landmark,
  PieChart,
  Shield,
  Store,
  Wallet,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { categoryMeta } from "@/lib/categories";
import type { HoldingMarkKind, InstitutionKind } from "@/lib/entityMarks";

type MarkSize = "sm" | "md" | "lg";
type MarkShape = "circle" | "badge";

const CIRCLE_BOX: Record<MarkSize, string> = {
  sm: "w-6 h-6",
  md: "w-7 h-7",
  lg: "w-9 h-9",
};

const BADGE_BOX: Record<"sm" | "md", string> = {
  sm: "h-5 w-5 rounded-md",
  md: "h-7 w-7 rounded-md",
};

const GLYPH: Record<MarkSize, string> = {
  sm: "w-3.5 h-3.5",
  md: "w-4 h-4",
  lg: "w-[18px] h-[18px]",
};

function MarkShell({
  size = "md",
  shape = "circle",
  color,
  title,
  mark,
  className,
  children,
}: {
  size?: MarkSize;
  shape?: MarkShape;
  color: string;
  title: string;
  mark: string;
  className?: string;
  children: ReactNode;
}) {
  const box =
    shape === "badge"
      ? BADGE_BOX[size === "lg" ? "md" : size]
      : cn("rounded-full", CIRCLE_BOX[size]);

  return (
    <span
      className={cn("inline-flex items-center justify-center shrink-0", box, className)}
      style={{ backgroundColor: `${color}24`, color }}
      title={title}
      aria-label={title}
      data-entity-mark={mark}
    >
      {children}
    </span>
  );
}

function Glyph({ icon: Icon, size }: { icon: LucideIcon; size: MarkSize }) {
  return <Icon className={GLYPH[size]} strokeWidth={2} aria-hidden="true" />;
}

export function CashMark({
  size = "md",
  shape = "circle",
  className,
}: {
  size?: MarkSize;
  shape?: MarkShape;
  className?: string;
}) {
  return (
    <MarkShell size={size} shape={shape} color="#0e9384" title="Cash" mark="cash" className={className}>
      <Glyph icon={Wallet} size={size} />
    </MarkShell>
  );
}

export function UpiMark({
  size = "md",
  className,
}: {
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "rounded-full bg-white border border-border-subdued shadow-border-xs flex items-center justify-center overflow-hidden shrink-0",
        size === "sm" ? "w-6 h-6" : "w-7 h-7",
        className
      )}
      title="UPI"
      aria-label="UPI"
      data-entity-mark="upi"
    >
      <svg
        viewBox="0 0 24 24"
        className={size === "sm" ? "w-4 h-4" : "w-[18px] h-[18px]"}
        aria-hidden="true"
      >
        <path d="M5 4.5 L19.5 12 L5 12 Z" fill="#F47920" />
        <path d="M5 12 L19.5 12 L5 19.5 Z" fill="#008C44" />
      </svg>
    </span>
  );
}

function MetalGlyph({ kind, size }: { kind: "gold" | "silver"; size: MarkSize }) {
  const fill = kind === "gold" ? "#d4a017" : "#94a3b8";
  const stroke = kind === "gold" ? "#a16207" : "#64748b";
  return (
    <svg viewBox="0 0 24 24" className={GLYPH[size]} aria-hidden="true">
      <ellipse cx="12" cy="16.5" rx="7.5" ry="3.2" fill={fill} stroke={stroke} strokeWidth="1.2" />
      <ellipse cx="12" cy="12.2" rx="7.5" ry="3.2" fill={fill} stroke={stroke} strokeWidth="1.2" />
      <ellipse cx="12" cy="8" rx="7.5" ry="3.2" fill={kind === "gold" ? "#f5d76e" : "#e2e8f0"} stroke={stroke} strokeWidth="1.2" />
    </svg>
  );
}

export function MetalMark({
  kind,
  size = "md",
  shape = "circle",
  className,
}: {
  kind: "gold" | "silver";
  size?: MarkSize;
  shape?: MarkShape;
  className?: string;
}) {
  const color = kind === "gold" ? "#b45309" : "#64748b";
  const title = kind === "gold" ? "Gold" : "Silver";
  return (
    <MarkShell size={size} shape={shape} color={color} title={title} mark={kind} className={className}>
      <MetalGlyph kind={kind} size={size} />
    </MarkShell>
  );
}

const INSTITUTION_ICON: Record<Exclude<InstitutionKind, "cash" | "gold" | "silver">, { icon: LucideIcon; color: string; title: string }> = {
  mfcentral: { icon: PieChart, color: "#2e90fa", title: "MFCentral" },
  scapia: { icon: CreditCard, color: "#ff5733", title: "Scapia" },
  pluxee: { icon: Wallet, color: "#0f9b8e", title: "Pluxee" },
  card: { icon: CreditCard, color: "#334155", title: "Card" },
  wallet: { icon: Wallet, color: "#0e9384", title: "Wallet" },
  landmark: { icon: Landmark, color: "#0f766e", title: "Institution" },
};

export function InstitutionMark({
  kind,
  size = "md",
  shape = "circle",
  className,
}: {
  kind: InstitutionKind;
  size?: MarkSize;
  shape?: MarkShape;
  className?: string;
}) {
  if (kind === "cash") return <CashMark size={size} shape={shape} className={className} />;
  if (kind === "gold" || kind === "silver") {
    return <MetalMark kind={kind} size={size} shape={shape} className={className} />;
  }
  const meta = INSTITUTION_ICON[kind];
  return (
    <MarkShell
      size={size}
      shape={shape}
      color={meta.color}
      title={meta.title}
      mark={kind}
      className={className}
    >
      <Glyph icon={meta.icon} size={size} />
    </MarkShell>
  );
}

const HOLDING_ICON: Record<Exclude<HoldingMarkKind, "gold" | "silver">, { icon: LucideIcon; color: string; title: string }> = {
  stock: { icon: ChartLine, color: "#0e9384", title: "Stock" },
  fund: { icon: PieChart, color: "#2e90fa", title: "Mutual fund" },
  ppf: { icon: Landmark, color: "#0d7a53", title: "PPF" },
  nps: { icon: Shield, color: "#0e9384", title: "NPS" },
  epf: { icon: Landmark, color: "#b45309", title: "EPF" },
  landmark: { icon: Landmark, color: "#0f766e", title: "Holding" },
};

export function HoldingMark({
  kind,
  size = "sm",
  className,
}: {
  kind: HoldingMarkKind;
  size?: MarkSize;
  className?: string;
}) {
  if (kind === "gold" || kind === "silver") {
    return <MetalMark kind={kind} size={size} className={className} />;
  }
  const meta = HOLDING_ICON[kind];
  return (
    <MarkShell size={size} color={meta.color} title={meta.title} mark={kind} className={className}>
      <Glyph icon={meta.icon} size={size} />
    </MarkShell>
  );
}

export function MerchantMark({
  label,
  category,
  size = "md",
  className,
}: {
  label: string;
  category?: string | null;
  size?: "sm" | "md";
  className?: string;
}) {
  const meta = category ? categoryMeta(category) : null;
  const Icon = meta?.icon ?? Store;
  const color = meta?.color ?? "#667085";
  return (
    <MarkShell
      size={size}
      color={color}
      title={label || "Merchant"}
      mark={category ? "category" : "merchant"}
      className={className}
    >
      <Glyph icon={Icon} size={size} />
    </MarkShell>
  );
}
