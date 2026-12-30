import { useState } from "react";
import { cn } from "@/lib/cn";
import { bankLogoSrc, resolveBank } from "@/lib/banks";
import { institutionKind, isMfCentralLabel } from "@/lib/entityMarks";
import { InstitutionMark } from "@/components/ds/EntityMark";

/**
 * FinOS ships ~80 bank logo SVGs. When a logo is unavailable we render a
 * type-aware icon (cash, metals, card, wallet, landmark) instead of a letter
 * monogram, so unknown institutions still read as accounts.
 */
export function BankBadge({
  institution,
  fallbackLabel,
  holdingType,
  metal,
  size = "md",
  className,
}: {
  institution: string | null | undefined;
  fallbackLabel?: string | null;
  holdingType?: string | null;
  metal?: string | null;
  size?: "sm" | "md";
  className?: string;
}) {
  const [imgError, setImgError] = useState(false);
  const label = (institution ?? "").trim() || (fallbackLabel ?? "").trim();

  if (!label) {
    return (
      <InstitutionMark
        kind={institutionKind(null, fallbackLabel, holdingType)}
        size={size}
        shape="badge"
        className={className}
      />
    );
  }

  const localKind =
    isMfCentralLabel(label) || isMfCentralLabel(fallbackLabel) ? "mfcentral" : null;
  const bank = localKind ? null : resolveBank(label);
  const logo = bankLogoSrc(bank);
  if (logo && !imgError) {
    return (
      <span
        className={cn(
          "inline-flex items-center justify-center rounded-md bg-white border border-border-subdued shadow-border-xs overflow-hidden shrink-0",
          size === "sm" ? "h-5 w-5" : "h-7 w-7",
          className
        )}
        title={bank?.name ?? label}
        aria-label={bank?.name ?? label}
      >
        <img
          src={logo}
          alt={bank?.name ?? label}
          onError={() => setImgError(true)}
          className="w-full h-full object-contain p-0.5"
        />
      </span>
    );
  }

  const kind = localKind ?? institutionKind(institution, fallbackLabel, holdingType);
  const metalKind = metal === "silver" || metal === "gold" ? metal : null;
  return (
    <InstitutionMark
      kind={metalKind ?? kind}
      size={size}
      shape="badge"
      className={className}
    />
  );
}
