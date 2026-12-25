import { useLayoutEffect, useRef, useState } from "react";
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
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [indicator, setIndicator] = useState({ left: 4, width: 0 });

  useLayoutEffect(() => {
    const updateIndicator = () => {
      const index = items.findIndex((item) => item.id === value);
      const activeButton = buttonRefs.current[index];
      const container = containerRef.current;
      if (!activeButton || !container) return;
      setIndicator({ left: activeButton.offsetLeft, width: activeButton.offsetWidth });
    };

    updateIndicator();
    const observer = typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(updateIndicator)
      : null;
    if (containerRef.current && observer) observer.observe(containerRef.current);
    window.addEventListener("resize", updateIndicator);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateIndicator);
    };
  }, [items, value, fullWidth]);

  return (
    <div
      ref={containerRef}
      role="tablist"
      className={cn(
        "relative rounded-xl bg-surface-inset p-1 border border-border-subdued",
        fullWidth ? "grid w-full gap-1" : "inline-flex items-center gap-0.5",
        className
      )}
      style={
        fullWidth
          ? { gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }
          : undefined
      }
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-1 bottom-1 rounded-lg bg-container border border-border-subdued shadow-border-sm transition-[transform,width] duration-200 ease-[cubic-bezier(.2,.75,.25,1)] will-change-transform"
        style={{
          transform: `translate3d(${indicator.left}px, 0, 0)`,
          width: indicator.width,
        }}
      />
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            ref={(node) => { buttonRefs.current[items.findIndex((entry) => entry.id === item.id)] = node; }}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={cn(
              // Added transition duration and ease for smooth animation
              "relative z-[1] rounded-lg transition-colors duration-200 flex items-center justify-center gap-1.5 select-none",
              size === "xs" ? "px-2.5 py-1.5 text-xs" : "px-3 py-1.5 text-xs",
              active
                ? "text-primary font-semibold"
                : "text-secondary hover:text-primary font-medium"
            )}
          >
            <span>{item.label}</span>
            {item.count !== undefined && (
              <span
                className={cn(
                  "text-micro tabular-nums px-1.5 py-0.5 rounded-full",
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