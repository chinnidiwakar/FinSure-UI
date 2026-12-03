import { cn } from "@/lib/cn";

export interface TabItem<T extends string> {
  id: T;
  label: string;
  count?: number;
}

export function SegmentedTabs<T extends string>({
  items,
  value,
  onChange,
  size = "sm",
  fullWidth = false,
  className,
}: {
  items: TabItem<T>[];
  value: T;
  onChange: (v: T) => void;
  size?: "xs" | "sm";
  fullWidth?: boolean;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn(
        "rounded-xl bg-black/[0.045] dark:bg-white/[0.06] p-1 border border-border-subdued",
        fullWidth ? "grid w-full gap-1" : "inline-flex items-center gap-0.5",
        className
      )}
      style={
        fullWidth
          ? { gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }
          : undefined
      }
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={cn(
              // Added transition duration and ease for smooth animation
              "rounded-[7px] transition-all duration-200 ease-in-out flex items-center justify-center gap-1.5 select-none",
              size === "xs" ? "px-2.5 py-1.5 text-xs" : "px-3 py-1.5 text-xs",
              active
                ? "bg-container text-primary font-semibold shadow-border-xs scale-[1.02]" // Subtle scale on active
                : "text-secondary hover:text-primary font-medium hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors duration-200" // Added explicit transitions
            )}
          >
            <span>{item.label}</span>
            {item.count !== undefined && (
              <span
                className={cn(
                  "text-[10px] tabular-nums px-1.5 py-0.2 rounded-full",
                  active ? "bg-surface-inset text-primary" : "text-subdued"
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}