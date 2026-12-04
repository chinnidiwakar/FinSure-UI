import React, { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

export function Card({
  children,
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "finos-card bg-container rounded-2xl",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CollapsibleCard({
  title,
  action,
  defaultOpen = true,
  children,
  className,
}: {
  title: string;
  action?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Card className={cn("p-5 sm:p-6", className)}>
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:opacity-80 transition-opacity"
        >
          {open ? (
            <ChevronDown className="w-4 h-4 text-subdued" />
          ) : (
            <ChevronRight className="w-4 h-4 text-subdued" />
          )}
          <span>{title}</span>
        </button>
        {action}
      </div>
      {open && <div className="mt-4 animate-[finsure-enter_180ms_ease-out_both]">{children}</div>}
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
        "bg-container-inset rounded-2xl p-1.5 border border-border-subdued",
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
    <div className={cn("bg-container rounded-xl border border-border-subdued", className)}>
      {children}
    </div>
  );
}

/**
 * Sure's signature Inset Well Table:
 * Soft #FAFAFA outer well with 11px uppercase header bar + unified white inner sheet with hairline dividers.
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
        "bg-container-inset rounded-2xl p-1.5 border border-border-subdued",
        className
      )}
    >
      {header && (
        <div className="px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-subdued">
          {header}
        </div>
      )}
      <div className="bg-container rounded-[11px] border border-border-subdued divide-y divide-divider overflow-hidden">
        {children}
      </div>
    </div>
  );
}

const PASTEL_PALETTES = [
  "bg-indigo-500/10 text-indigo-600 dark:text-indigo-300",
  "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  "bg-sky-500/10 text-sky-600 dark:text-sky-300",
  "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  "bg-rose-500/10 text-rose-600 dark:text-rose-300",
  "bg-violet-500/10 text-violet-600 dark:text-violet-300",
  "bg-teal-500/10 text-teal-600 dark:text-teal-300",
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
  const palette = PASTEL_PALETTES[Math.abs(hash) % PASTEL_PALETTES.length];
  const initial = clean.charAt(0).toUpperCase() || "?";

  return (
    <div
      className={cn(
        "rounded-full flex items-center justify-center font-semibold shrink-0",
        size === "sm" ? "w-6 h-6 text-[10px]" : "w-7 h-7 text-[11px]",
        palette,
        className
      )}
    >
      {initial}
    </div>
  );
}
