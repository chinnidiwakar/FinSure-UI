import React from "react";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "outline" | "destructive" | "accent";
export type ButtonSize = "sm" | "md";

const VARIANTS: Record<ButtonVariant, string> = {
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

const SIZES: Record<ButtonSize, string> = {
  // Sure md is the default action rail: 14px type, 12×8 padding, 10px radius.
  sm: "px-2.5 py-1.5 text-sm gap-1.5",
  md: "px-3 py-2 text-sm gap-1.5",
};

const BASE =
  "inline-flex items-center justify-center rounded-lg font-medium whitespace-nowrap finos-press " +
  "disabled:opacity-40 disabled:pointer-events-none " +
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[color:var(--color-focus-ring)]";

/** Shared class recipe for `<button>`, `<a>`, and `<label>` actions. */
export function buttonClassName({
  variant = "primary",
  size = "md",
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}) {
  return cn(BASE, SIZES[size], VARIANTS[variant], className);
}

export function Button({
  variant = "primary",
  size = "md",
  type = "button",
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return (
    <button
      type={type}
      className={buttonClassName({ variant, size, className })}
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
        "inline-flex items-center justify-center rounded-lg p-1.5 text-secondary finos-press finos-press-icon",
        "hover:text-primary hover:bg-surface-hover",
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
