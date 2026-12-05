import React from "react";
import { cn } from "@/lib/cn";

type BadgeVariant = "neutral" | "success" | "destructive" | "warning" | "info";

// Tints derive from the semantic tokens at low alpha so pills stay vivid but
// controlled, and read correctly on both themes.
const VARIANTS: Record<BadgeVariant, string> = {
  neutral: "bg-container-inset text-secondary border-border-subdued",
  success: "bg-success/10 text-success border-success/20",
  destructive: "bg-destructive/10 text-destructive border-destructive/20",
  warning: "bg-warning/10 text-warning border-warning/20",
  info: "bg-info/10 text-info border-info/20",
};

export function Badge({
  children,
  variant = "neutral",
  className,
}: {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold leading-4 tracking-[0.01em] whitespace-nowrap transition-colors duration-200",
        VARIANTS[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
