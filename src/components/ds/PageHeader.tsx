import React from "react";
import { cn } from "@/lib/cn";

/**
 * Standard page header. Every screen shares one type scale and spacing rhythm
 * so the app reads as a single product rather than a set of screens.
 */
export function PageHeader({
  title,
  description,
  actions,
  aside,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  aside?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between",
        className
      )}
    >
      <div className="min-w-0">
        <h1 className="text-display leading-[1.15] font-semibold tracking-[-0.025em] text-primary">
          {title}
        </h1>
        {description && (
          <p className="text-sm text-secondary mt-1 max-w-xl leading-relaxed">{description}</p>
        )}
        {aside}
      </div>
      {actions && (
        <div className="flex flex-wrap items-start justify-end gap-2 min-w-0 max-w-full self-start">{actions}</div>
      )}
    </div>
  );
}
