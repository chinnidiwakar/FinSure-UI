import React from "react";
import { cn } from "@/lib/cn";

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-xl bg-container-inset px-6 py-10 text-center",
        className
      )}
    >
      {icon && <div className="text-subdued mb-0.5">{icon}</div>}
      <p className="text-sm font-medium text-primary">{title}</p>
      {description && (
        <p className="max-w-sm text-xs text-secondary leading-relaxed">{description}</p>
      )}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

/**
 * Mobile-only affordance hinting a table can scroll horizontally.
 */
export function ScrollHint({ className }: { className?: string }) {
  return (
    <p className={cn("sm:hidden text-[10px] text-subdued text-right pr-1 mb-1", className)}>
      Swipe to see more →
    </p>
  );
}
