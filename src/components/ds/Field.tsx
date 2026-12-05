import React, { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

export function Label({
  children,
  htmlFor,
  className,
}: {
  children: React.ReactNode;
  htmlFor?: string;
  className?: string;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn("block text-xs font-medium text-secondary", className)}
    >
      {children}
    </label>
  );
}

/**
 * Sure form-field recipe: container surface, hairline border, and an always-on
 * soft halo (ring-4 at low alpha) that intensifies on focus. The halo is a
 * resting decoration, not a keyboard-only focus ring.
 */
const FIELD_BASE =
  "w-full rounded-lg bg-container border border-border-secondary px-3 py-2 text-sm text-primary shadow-xs " +
  "placeholder:text-subdued transition-[box-shadow,border-color] duration-300 " +
  "focus:outline-none focus:border-border-secondary focus:shadow-none " +
  "focus:ring-4 focus:ring-alpha-black-200 dark:focus:ring-alpha-white-300 " +
  "disabled:opacity-50";

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(FIELD_BASE, className)} {...props} />;
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(FIELD_BASE, "resize-y", className)} {...props} />;
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(FIELD_BASE, "cursor-pointer", className)} {...props}>
      {children}
    </select>
  );
}

export function Checkbox({
  checked,
  onChange,
  label,
  className,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("inline-flex items-center gap-2 cursor-pointer select-none", className)}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-3.5 w-3.5 rounded border-border-primary accent-[color:var(--color-text-primary)]"
      />
      <span className="text-xs text-primary">{label}</span>
    </label>
  );
}

export function Switch({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 disabled:opacity-50",
        checked ? "bg-success" : "bg-gray-200 dark:bg-gray-700"
      )}
    >
      <span
        className={cn(
          "inline-block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform duration-200",
          checked ? "translate-x-[18px]" : "translate-x-[3px]"
        )}
      />
    </button>
  );
}

export function Progress({
  value,
  max = 100,
  tone = "auto",
  className,
}: {
  value: number;
  max?: number;
  tone?: "auto" | "success" | "warning" | "destructive";
  className?: string;
}) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  const resolved =
    tone === "auto"
      ? pct > 80
        ? "destructive"
        : pct > 50
          ? "warning"
          : "success"
      : tone;
  const bar =
    resolved === "destructive"
      ? "bg-destructive"
      : resolved === "warning"
        ? "bg-warning"
        : "bg-success";
  return (
    <div className={cn("h-1.5 rounded-full bg-container-inset overflow-hidden", className)}>
      <div
        className={cn("h-full rounded-full transition-[width] duration-300", bar)}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function Tooltip({
  content,
  children,
  side = "top",
}: {
  content: React.ReactNode;
  children: React.ReactNode;
  side?: "top" | "bottom";
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener("scroll", close, true);
    return () => window.removeEventListener("scroll", close, true);
  }, [open]);

  return (
    <span
      ref={ref}
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      {open && (
        <span
          role="tooltip"
          className={cn(
            "absolute left-1/2 -translate-x-1/2 z-40 w-max max-w-[240px] rounded-lg bg-container text-primary",
            "border border-border-subdued px-2.5 py-1.5 text-[11px] leading-snug shadow-border-md finos-dropdown",
            side === "top" ? "bottom-full mb-1.5" : "top-full mt-1.5"
          )}
        >
          {content}
        </span>
      )}
    </span>
  );
}
