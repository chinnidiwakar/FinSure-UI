import React from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "outline" | "destructive" | "accent";
type Size = "sm" | "md";

const VARIANTS: Record<Variant, string> = {
  // Neutral ink button — the Sure default. Theme-aware text via `text-inverse`.
  primary: "bg-primary text-inverse hover:opacity-90",
  secondary:
    "bg-container-inset text-primary border border-border-subdued hover:bg-container-inset-hover",
  ghost: "text-secondary hover:text-primary hover:bg-surface-hover",
  outline: "border border-border-secondary text-primary hover:bg-surface-hover",
  destructive: "bg-destructive text-inverse hover:opacity-90",
  // The one intentional "fun" CTA — accent green with theme-aware label color.
  accent: "bg-accent text-inverse hover:opacity-90",
};

const SIZES: Record<Size, string> = {
  sm: "px-2.5 py-1.5 text-xs gap-1.5",
  md: "px-3.5 py-2 text-sm gap-1.5",
};

export function Button({
  variant = "primary",
  size = "md",
  type = "button",
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
}) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center rounded-lg font-medium whitespace-nowrap",
        "transition-colors duration-150 disabled:opacity-40 disabled:pointer-events-none",
        "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[color:var(--color-focus-ring)]",
        SIZES[size],
        VARIANTS[variant],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/** Icon-only button with the same hover/focus language as Button. */
export function IconButton({
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex items-center justify-center rounded-lg p-1.5 text-secondary",
        "transition-colors duration-150 hover:text-primary hover:bg-surface-hover",
        "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[color:var(--color-focus-ring)]",
        "disabled:opacity-40 disabled:pointer-events-none",
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
