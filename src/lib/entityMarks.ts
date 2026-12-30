/**
 * Labels and holding types that used to collapse to a letter or monogram.
 * Known brand logos still win; these helpers pick a proper icon when no logo
 * is available.
 */

export type MetalKind = "gold" | "silver";

export type InstitutionKind =
  | "cash"
  | "gold"
  | "silver"
  | "mfcentral"
  | "scapia"
  | "pluxee"
  | "card"
  | "wallet"
  | "landmark";

export type HoldingMarkKind =
  | "gold"
  | "silver"
  | "stock"
  | "fund"
  | "ppf"
  | "nps"
  | "epf"
  | "landmark";

function normalize(label: string | null | undefined): string {
  return (label ?? "").trim().toLowerCase();
}

export function isCashEntityLabel(label: string | null | undefined): boolean {
  const value = normalize(label);
  if (!value) return false;
  if (value === "wallet" || value === "cash" || value === "cash wallet") return true;
  return /\bcash\b/.test(value);
}

export function isUpiEntityLabel(label: string | null | undefined): boolean {
  const value = (label ?? "").trim();
  if (!value) return false;
  return /(^|[^a-z0-9])upi([^a-z0-9]|$)/i.test(value) || /^upi/i.test(value);
}

export function metalKindFromLabel(
  label: string | null | undefined,
  metal?: string | null
): MetalKind | null {
  const metalValue = normalize(metal);
  if (metalValue === "silver") return "silver";
  if (metalValue === "gold") return "gold";
  const value = normalize(label);
  if (!value) return null;
  if (/\bsilver\b/.test(value)) return "silver";
  if (/\bgold\b/.test(value) || /\bmmtc\b/.test(value) || /\bpamp\b/.test(value)) return "gold";
  return null;
}

export function isMfCentralLabel(label: string | null | undefined): boolean {
  const value = normalize(label);
  return value.includes("mfcentral") || value.includes("mf central") || value === "mfc";
}

export function isScapiaLabel(label: string | null | undefined): boolean {
  return normalize(label).includes("scapia");
}

export function isPluxeeLabel(label: string | null | undefined): boolean {
  const value = normalize(label);
  return value.includes("pluxee") || value.includes("sodexo");
}

export function institutionKind(
  institution?: string | null,
  nickname?: string | null,
  holdingType?: string | null
): InstitutionKind {
  const labels = [institution, nickname];
  if (labels.some((label) => isCashEntityLabel(label))) return "cash";
  const metal = labels.map((label) => metalKindFromLabel(label)).find(Boolean);
  if (metal) return metal;
  if (holdingType === "gold") return "gold";
  if (labels.some((label) => isMfCentralLabel(label))) return "mfcentral";
  if (labels.some((label) => isScapiaLabel(label))) return "scapia";
  if (labels.some((label) => isPluxeeLabel(label))) return "pluxee";
  if (holdingType === "credit_card") return "card";
  if (holdingType === "wallet") return "wallet";
  const joined = labels.map(normalize).join(" ");
  if (/\b(card|visa|mastercard|amex|rupay)\b/.test(joined)) return "card";
  if (/\b(wallet|paytm|phonepe)\b/.test(joined)) return "wallet";
  return "landmark";
}

export function holdingMarkKind(
  holdingType?: string | null,
  label?: string | null,
  metal?: string | null
): HoldingMarkKind {
  const metalKind = metalKindFromLabel(label, metal);
  if (holdingType === "gold" || metalKind) return metalKind ?? "gold";
  if (holdingType === "mutual_fund") return "fund";
  if (holdingType === "ppf") return "ppf";
  if (holdingType === "nps") return "nps";
  if (holdingType === "epf") return "epf";
  if (holdingType === "stock" || holdingType === "etf" || holdingType === "us_stock") return "stock";
  if (isMfCentralLabel(label)) return "fund";
  return "stock";
}
