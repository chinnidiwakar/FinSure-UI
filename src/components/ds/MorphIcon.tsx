import React from "react";
import { cn } from "@/lib/cn";

/**
 * Cross-fades and gently scales between two icons (e.g. Copy ↔ Check, Eye ↔ EyeOff).
 * Pure CSS transform + opacity transition — no layout shift, zero dependencies.
 */
export function MorphIcon({
  active,
  activeIcon,
  inactiveIcon,
  className,
}: {
  active: boolean;
  activeIcon: React.ReactNode;
  inactiveIcon: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={cn("relative inline-flex items-center justify-center", className)}>
      <span
        aria-hidden={active}
        className={cn(
          "inline-flex items-center justify-center transition-[transform,opacity] duration-150",
          active ? "scale-75 opacity-0" : "scale-100 opacity-100"
        )}
      >
        {inactiveIcon}
      </span>
      <span
        aria-hidden={!active}
        className={cn(
          "absolute inset-0 inline-flex items-center justify-center transition-[transform,opacity] duration-150",
          active ? "scale-100 opacity-100" : "scale-75 opacity-0"
        )}
      >
        {activeIcon}
      </span>
    </span>
  );
}
