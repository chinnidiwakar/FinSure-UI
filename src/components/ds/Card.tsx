import React, { useState } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { bankLogoSrc, resolveBank, resolveBrandLogo } from "@/lib/banks";

/**
 * Surface card. A single container tone + hairline ring carries the edge; no
 * border + shadow stacking. Hover lift is opt-in via `interactive`, and subtle
 * cursor spotlight (Light & Dark) is opt-in via `spotlight`.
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
  open: controlledOpen,
  onOpenChange,
  spotlight = false,
  children,
  className,
}: {
  title: string;
  action?: React.ReactNode;
  controls?: React.ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  spotlight?: boolean;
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
 * Sure's signature Inset Well Table:
 * Soft inset outer well with a small uppercase header bar + unified inner sheet
 * with hairline dividers.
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
        "bg-container-inset rounded-xl p-1.5 border border-border-subdued",
        className
      )}
    >
      {header && (
        <div className="px-3.5 py-2 text-micro font-semibold uppercase tracking-[0.08em] text-subdued">
          {header}
        </div>
      )}
      <div className="bg-container rounded-xl border border-border-subdued divide-y divide-divider overflow-hidden">
        {children}
      </div>
    </div>
  );
}

// Curated, vivid but harmonious — derived from the same chart ramp so avatars,
// donuts and category bars stay one color language.
const AVATAR_PALETTE = [
  "#6172f3", // indigo
  "#12b76a", // green
  "#2e90fa", // blue
  "#f79009", // amber
  "#f23e94", // pink
  "#875bf7", // violet
  "#06aed4", // cyan
];

export function PastelAvatar({
  label,
  size = "md",
  className,
}: {
  label: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const clean = (label || "?").trim();
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash * 31 + clean.charCodeAt(i)) | 0;
  }
  const color = AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
  const initial = clean.charAt(0).toUpperCase() || "?";

  return (
    <div
      className={cn(
        "rounded-full flex items-center justify-center font-semibold shrink-0",
        size === "sm" ? "w-6 h-6 text-micro" : "w-7 h-7 text-mini",
        className
      )}
      style={{ backgroundColor: `${color}24`, color }}
    >
      {initial}
    </div>
  );
}

/**
 * Renders the real bank/institution logo from /banks/<id>.<ext> when available,
 * a brand-colored badge for known logo-less institutions, or PastelAvatar fallback.
 */
export function InstitutionAvatar({
  institution,
  nickname,
  size = "sm",
  className,
}: {
  institution?: string | null;
  nickname: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const [imgError, setImgError] = useState(false);
  const bank = resolveBank(institution, nickname);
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

  if (bank?.color && bank?.abbr) {
    return (
      <div
        className={cn(
          "rounded-full text-white flex items-center justify-center font-bold tracking-tight shrink-0",
          size === "lg" ? "w-9 h-9 text-micro" : size === "md" ? "w-7 h-7 text-micro" : "w-6 h-6 text-micro",
          bank.color,
          className
        )}
        title={bank.name}
      >
        {bank.abbr.slice(0, 3)}
      </div>
    );
  }

  return (
    <PastelAvatar
      label={institution || nickname}
      size={size === "lg" ? "md" : size}
      className={className}
    />
  );
}

/**
 * Renders a merchant/brand logo from /brands/* (or bank logo fallback) when matched,
 * otherwise falls back cleanly to PastelAvatar.
 */
export function BrandAvatar({
  label,
  size = "sm",
  className,
}: {
  label: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const [imgError, setImgError] = useState(false);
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

  return <PastelAvatar label={label} size={size} className={className} />;
}
