import { useState } from "react";
import { cn } from "@/lib/cn";
import { bankLogoSrc, resolveBank } from "@/lib/banks";

/**
 * FinOS ships ~80 bank logo SVGs. Rather than vendoring those assets (they're
 * licensed "all rights reserved"), we render a brand-coloured monogram derived
 * deterministically from the institution name — it reads as bank-branded, sits
 * on-theme in both light and dark, and needs no network or assets.
 */

const BRAND_COLORS: Record<string, string> = {
  hdfc: "#004c8f",
  icici: "#ae282e",
  axis: "#97144d",
  sbi: "#22409a",
  kotak: "#ed1c24",
  idfc: "#9c1d26",
  yes: "#00518f",
  indusind: "#98272a",
  federal: "#00437b",
  rbl: "#e4002b",
  bandhan: "#003b70",
  au: "#7c2b83",
  citi: "#056dae",
  hsbc: "#db0011",
  amex: "#016fd0",
  dbs: "#e60028",
  paytm: "#00b9f1",
  phonepe: "#5f259f",
  amazon: "#ff9900",
  airtel: "#e40000",
  zerodha: "#387ed1",
  groww: "#00b386",
  mfcentral: "#4a3aff",
  indmoney: "#2f6bff",
  ppf: "#0d7a53",
  nps: "#7a3ea1",
  mfc: "#4a3aff",
};

const NEUTRAL_PALETTE = [
  "#0f766e",
  "#7c3aed",
  "#b45309",
  "#be123c",
  "#1d4ed8",
  "#047857",
  "#a16207",
  "#9333ea",
];

function hashString(s: string): number {
  let hash = 0;
  for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(hash);
}

export function bankBrandColor(institution: string | null | undefined): string {
  const value = (institution ?? "").trim().toLowerCase();
  if (!value) return NEUTRAL_PALETTE[0];
  for (const [key, color] of Object.entries(BRAND_COLORS)) {
    if (value.includes(key)) return color;
  }
  return NEUTRAL_PALETTE[hashString(value) % NEUTRAL_PALETTE.length];
}

function initials(institution: string): string {
  const cleaned = institution
    .replace(/bank|ltd|limited|pvt|private|services|financial/gi, " ")
    .trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 0) return institution.slice(0, 2).toUpperCase();
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function BankBadge({
  institution,
  size = "md",
  className,
}: {
  institution: string | null | undefined;
  size?: "sm" | "md";
  className?: string;
}) {
  const [imgError, setImgError] = useState(false);

  if (!institution) {
    return (
      <span
        className={cn(
          "inline-flex items-center justify-center rounded-md bg-container-inset text-subdued font-semibold shrink-0",
          size === "sm" ? "h-4 w-4 text-[8px]" : "h-6 w-6 text-[9px]",
          className
        )}
        aria-hidden="true"
      >
        —
      </span>
    );
  }

  const bank = resolveBank(institution);
  const logo = bankLogoSrc(bank);
  if (logo && !imgError) {
    return (
      <span
        className={cn(
          "inline-flex items-center justify-center rounded-md bg-white border border-border-subdued shadow-border-xs overflow-hidden shrink-0",
          size === "sm" ? "h-5 w-5" : "h-7 w-7",
          className
        )}
        title={bank?.name ?? institution}
        aria-label={bank?.name ?? institution}
      >
        <img
          src={logo}
          alt={bank?.name ?? institution}
          onError={() => setImgError(true)}
          className="w-full h-full object-contain p-0.5"
        />
      </span>
    );
  }

  const color = bankBrandColor(institution);

  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-md font-semibold shrink-0 ring-1 ring-inset",
        size === "sm" ? "h-5 w-5 text-[8px]" : "h-7 w-7 text-[10px]",
        className
      )}
      style={{
        backgroundColor: `${color}18`,
        color,
        ["--tw-ring-color" as string]: `${color}33`,
      }}
      title={institution}
      aria-label={institution}
    >
      {initials(institution)}
    </span>
  );
}
