import React, { useState } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { bankLogoSrc, resolveBank, resolveBrandLogo } from "@/lib/banks";
import {
  holdingMarkKind,
  institutionKind,
  isCashEntityLabel,
  isMfCentralLabel,
  isPluxeeLabel,
  isScapiaLabel,
  isUpiEntityLabel,
} from "@/lib/entityMarks";
import {
  CashMark,
  HoldingMark,
  InstitutionMark,
  MerchantMark,
  UpiMark,
} from "@/components/ds/EntityMark";

/**
 * Surface card. A single container tone + hairline ring carries the edge; no
 * border + shadow stacking. Hover lift is opt-in via `interactive`: linked or
 * selectable cards rise 2px with a darker hairline and a soft shadow.
 */
export function Card({
  children,
  className,
  interactive = false,
  spotlight = false,
  onPointerMove,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { interactive?: boolean; spotlight?: boolean }) {
  const handlePointerMove = spotlight
    ? (e: React.PointerEvent<HTMLDivElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
        e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
        onPointerMove?.(e);
      }
    : onPointerMove;

  return (
    <div
      className={cn(
        "bg-container rounded-xl shadow-border-sm",
        interactive && "finos-card finos-card-interactive finos-lift",
        spotlight && "finos-spotlight",
        className
      )}
      onPointerMove={handlePointerMove}
      {...props}
    >
      {children}
    </div>
  );
}

export function CollapsibleCard({
  title,
  action,
  controls,
  defaultOpen = true,
  spotlight = false,
  open: controlledOpen,
  onOpenChange,
  children,
  className,
}: {
  title: string;
  action?: React.ReactNode;
  controls?: React.ReactNode;
  defaultOpen?: boolean;
  spotlight?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: React.ReactNode;
  className?: string;
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const open = controlledOpen ?? uncontrolledOpen;
  const setOpen = (next: boolean) => {
    if (controlledOpen === undefined) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };
  return (
    <Card spotlight={spotlight} className={cn("group p-5 sm:p-6", className)}>
      <div
        className="relative flex items-center justify-between gap-3"
        style={{ zIndex: 30 }}
      >
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:text-secondary transition-colors finos-press text-left"
        >
          <ChevronRight
            className={cn(
              "w-4 h-4 text-subdued transition-transform duration-200 shrink-0",
              open && "rotate-90"
            )}
          />
          <span>{title}</span>
        </button>
        <div className="flex items-center gap-1.5 shrink-0">
          {action}
          {controls}
        </div>
      </div>
      <div className="finos-collapse" data-open={open ? "true" : "false"}>
        <div>
          <div className="mt-4">{children}</div>
        </div>
      </div>
    </Card>
  );
}

export function InsetWell({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "bg-container-inset rounded-xl p-1.5 border border-border-subdued",
        className
      )}
    >
      {children}
    </div>
  );
}

export function InsetCard({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("bg-container rounded-lg border border-border-subdued", className)}>
      {children}
    </div>
  );
}

/**
 * One-box table: a single bordered sheet with a quiet header strip and hairline
 * dividers. No nested well-inside-a-card ring.
 */
export function SureWellTable({
  header,
  children,
  className,
}: {
  header?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "bg-container rounded-xl border border-border-subdued overflow-hidden",
        className
      )}
    >
      {header && (
        <div className="border-b border-divider bg-container-inset/40 px-4 py-2.5 text-mini font-medium text-secondary">
          {header}
        </div>
      )}
      <div className="divide-y divide-divider overflow-x-auto">{children}</div>
    </div>
  );
}

export function PastelAvatar({
  label,
  size = "md",
  className,
  holdingType,
  metal,
  category,
}: {
  label: string;
  size?: "sm" | "md";
  className?: string;
  holdingType?: string | null;
  metal?: string | null;
  category?: string | null;
}) {
  if (holdingType || metal) {
    return (
      <HoldingMark
        kind={holdingMarkKind(holdingType, label, metal)}
        size={size}
        className={className}
      />
    );
  }
  if (isUpiEntityLabel(label)) {
    return <UpiMark size={size} className={className} />;
  }
  return <MerchantMark label={label} category={category} size={size} className={className} />;
}

/**
 * Renders the real bank/institution logo from /banks/<id>.<ext> when available,
 * otherwise a type-aware icon (cash, metals, card, wallet, landmark).
 */
export function InstitutionAvatar({
  institution,
  nickname,
  holdingType,
  metal,
  size = "sm",
  className,
}: {
  institution?: string | null;
  nickname: string;
  holdingType?: string | null;
  metal?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const [imgError, setImgError] = useState(false);
  const localKind =
    isMfCentralLabel(institution) || isMfCentralLabel(nickname) ? "mfcentral" : null;
  const bank = localKind ? null : resolveBank(institution, nickname);
  const logo = bankLogoSrc(bank);

  const dims =
    size === "lg"
      ? "w-9 h-9"
      : size === "md"
        ? "w-7 h-7"
        : "w-6 h-6";

  if (logo && !imgError) {
    return (
      <div
        className={cn(
          "rounded-full bg-white border border-border-subdued shadow-border-xs flex items-center justify-center overflow-hidden shrink-0",
          dims,
          className
        )}
        title={bank?.name ?? institution ?? nickname}
      >
        <img
          src={logo}
          alt={bank?.name ?? nickname}
          onError={() => setImgError(true)}
          className="w-full h-full object-contain p-1"
        />
      </div>
    );
  }

  const kind = localKind ?? institutionKind(institution, nickname, holdingType);
  const metalKind = metal === "silver" || metal === "gold" ? metal : null;
  return (
    <InstitutionMark
      kind={metalKind ?? kind}
      size={size}
      className={className}
    />
  );
}

/**
 * Renders a merchant/brand logo from /brands/* (or bank logo fallback) when matched,
 * a UPI rail mark for unmatched UPI labels, otherwise a category or store icon.
 */
export function BrandAvatar({
  label,
  category,
  size = "sm",
  className,
}: {
  label: string;
  category?: string | null;
  size?: "sm" | "md";
  className?: string;
}) {
  const [imgError, setImgError] = useState(false);
  if (isMfCentralLabel(label)) {
    return <InstitutionMark kind="mfcentral" size={size} className={className} />;
  }
  const brand = resolveBrandLogo(label);

  if (brand && !imgError) {
    return (
      <div
        className={cn(
          "rounded-full bg-white border border-border-subdued shadow-border-xs flex items-center justify-center overflow-hidden shrink-0",
          size === "sm" ? "w-6 h-6" : "w-7 h-7",
          className
        )}
        title={brand.name}
      >
        <img
          src={brand.src}
          alt={brand.name}
          onError={() => setImgError(true)}
          className="w-full h-full object-contain p-1"
        />
      </div>
    );
  }

  if (isUpiEntityLabel(label)) {
    return <UpiMark size={size} className={className} />;
  }
  if (isCashEntityLabel(label)) {
    return <CashMark size={size} className={className} />;
  }
  if (isScapiaLabel(label)) {
    return <InstitutionMark kind="scapia" size={size} className={className} />;
  }
  if (isPluxeeLabel(label)) {
    return <InstitutionMark kind="pluxee" size={size} className={className} />;
  }

  return <MerchantMark label={label} category={category} size={size} className={className} />;
}
