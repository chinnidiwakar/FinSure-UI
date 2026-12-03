import React from "react";
import { cn } from "@/lib/cn";

type BadgeVariant = "neutral" | "success" | "destructive" | "warning" | "info";

const VARIANTS: Record<BadgeVariant, string> = {
  neutral: "bg-container-inset text-secondary border-border-subdued",
  success: "bg-emerald-500/10 text-success border-emerald-500/20",
  destructive: "bg-red-500/10 text-destructive border-red-500/20",
  warning: "bg-amber-500/10 text-warning border-amber-500/20",
  info: "bg-blue-500/10 text-info border-blue-500/20",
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
