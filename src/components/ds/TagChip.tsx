import type { ButtonHTMLAttributes, MouseEvent } from "react";
import { cn } from "@/lib/cn";
import { resolveTagColor, tagChipStyle } from "@/lib/tagColor";

interface TagChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "color"> {
  name: string;
  color?: string | null;
  active?: boolean;
  interactive?: boolean;
  onRemove?: () => void;
}

export function TagChip({
  name,
  color,
  active = false,
  interactive = false,
  onRemove,
  className,
  onClick,
  ...rest
}: TagChipProps) {
  const hex = resolveTagColor(color);
  const style = active || hex ? tagChipStyle(color, active) : undefined;
  const base = cn(
    "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-micro leading-none max-w-full",
    active
      ? "border-primary/40 bg-primary/10 text-primary"
      : "border-divider bg-container-inset text-secondary",
    (interactive || onClick) && "hover:text-primary transition-colors cursor-pointer",
    className
  );
  const content = (
    <>
      {hex && (
        <span
          className="w-1.5 h-1.5 rounded-full shrink-0"
          style={{ backgroundColor: hex }}
          aria-hidden="true"
        />
      )}
      <span className="truncate">#{name}</span>
      {onRemove && (
        <span
          role="button"
          tabIndex={0}
          aria-label={`Remove ${name}`}
          onClick={(e: MouseEvent) => {
            e.stopPropagation();
            onRemove();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              e.stopPropagation();
              onRemove();
            }
          }}
          className="ml-0.5 text-subdued hover:text-destructive"
        >
          ×
        </span>
      )}
    </>
  );

  if (onClick || interactive) {
    return (
      <button type="button" onClick={onClick} className={base} style={style} {...rest}>
        {content}
      </button>
    );
  }
  return (
    <span className={base} style={style}>
      {content}
    </span>
  );
}
