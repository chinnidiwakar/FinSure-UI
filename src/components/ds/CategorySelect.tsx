import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search } from "lucide-react";
import { CategoryIcon } from "@/components/ds/CategoryIcon";
import { cn } from "@/lib/cn";

const MENU_WIDTH = 240;
const MENU_MAX_HEIGHT = 280;
const GAP = 8;

export function CategorySelect({
  value,
  options,
  onChange,
  variant = "pill",
  placeholder = "All Categories",
  allowEmpty = false,
  className,
}: {
  value: string;
  options: string[];
  onChange: (val: string) => void;
  variant?: "pill" | "field";
  placeholder?: string;
  allowEmpty?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left: number }>({
    left: 0,
  });
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // Anchor the portaled menu to the trigger so it escapes any clipping ancestor
  // (`SureWellTable` rows use overflow-hidden) and flips up when space is short.
  const reposition = () => {
    const el = containerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - r.bottom;
    const openUp = spaceBelow < MENU_MAX_HEIGHT + GAP && r.top > spaceBelow;
    const left = Math.min(r.left, window.innerWidth - MENU_WIDTH - GAP);
    setPos({
      ...(openUp
        ? { bottom: window.innerHeight - r.top + GAP }
        : { top: r.bottom + GAP }),
      left: Math.max(GAP, left),
    });
  };

  useLayoutEffect(() => {
    if (open) reposition();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setTimeout(() => searchRef.current?.focus(), 0);

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current && !containerRef.current.contains(target) &&
        menuRef.current && !menuRef.current.contains(target)
      ) {
        setOpen(false);
        setQuery("");
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        e.preventDefault();
        setOpen(false);
        setQuery("");
      }
    };
    const handleReflow = () => reposition();
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKey);
    window.addEventListener("scroll", handleReflow, true);
    window.addEventListener("resize", handleReflow);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKey);
      window.removeEventListener("scroll", handleReflow, true);
      window.removeEventListener("resize", handleReflow);
    };
  }, [open]);

  const allOptions = useMemo(() => {
    const set = new Set(options);
    if (value && value !== "Uncategorized" && !set.has(value)) {
      return [value, ...options];
    }
    return options;
  }, [options, value]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allOptions;
    return allOptions.filter((o) => o.toLowerCase().includes(q));
  }, [allOptions, query]);

  const isUncat = !value || value === "Uncategorized";

  const menu = open
    ? createPortal(
        <div
          ref={menuRef}
          className="finos-dropdown fixed z-[60] rounded-2xl bg-container shadow-border-md border border-border-secondary overflow-hidden"
          style={{
            top: pos.top,
            bottom: pos.bottom,
            left: pos.left,
            width: MENU_WIDTH,
            transformOrigin: pos.bottom !== undefined ? "bottom" : "top",
          }}
        >
          <div className="p-2 border-b border-divider">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-subdued absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search category..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-container border border-border-secondary text-xs text-primary placeholder:text-subdued transition-[box-shadow,border-color] duration-300 focus:outline-none focus:border-border-secondary focus:ring-4 focus:ring-[color:var(--color-focus-halo)]"
              />
            </div>
          </div>

          <div className="overflow-y-auto p-1 space-y-0.5" style={{ maxHeight: MENU_MAX_HEIGHT }}>
            {allowEmpty && (
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                  setQuery("");
                }}
                className={cn(
                  "w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors text-left",
                  value === ""
                    ? "bg-surface-inset text-primary font-medium"
                    : "text-secondary hover:bg-surface-hover hover:text-primary"
                )}
              >
                <span>{placeholder}</span>
                {value === "" && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
              </button>
            )}

            {filtered.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-subdued">
                No matching categories
              </div>
            ) : (
              filtered.map((cat) => {
                const selected = cat === value;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      onChange(cat);
                      setOpen(false);
                      setQuery("");
                    }}
                    className={cn(
                      "w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors text-left",
                      selected
                        ? "bg-surface-inset text-primary font-medium"
                        : "text-primary hover:bg-surface-hover"
                    )}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <CategoryIcon category={cat} size="sm" />
                      <span className="truncate">{cat}</span>
                    </span>
                    {selected && <Check className="w-3.5 h-3.5 text-success shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>,
        document.body
      )
    : null;

  return (
    <div ref={containerRef} className={cn("relative inline-block", className)}>
      {variant === "pill" ? (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-mini font-semibold border transition-all duration-200 max-w-full finos-interactive",
            isUncat
              ? "bg-transparent border-dashed border-border-primary text-secondary hover:text-primary hover:bg-surface-hover"
              : "bg-container-inset border-border-secondary text-primary hover:bg-surface-hover"
          )}
        >
          <CategoryIcon category={value || "Uncategorized"} size="sm" />
          <span className="truncate">{value || "Uncategorized"}</span>
          <ChevronDown className="w-3 h-3 text-subdued shrink-0" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="w-full flex items-center justify-between gap-2 rounded-xl bg-container border border-border-secondary px-3 py-2.5 text-xs font-medium text-primary hover:bg-container-hover transition-colors finos-interactive"
        >
          <span className="flex items-center gap-2 truncate">
            {value ? (
              <>
                <CategoryIcon category={value} size="sm" />
                <span className="truncate">{value}</span>
              </>
            ) : (
              <span className="text-secondary">{placeholder}</span>
            )}
          </span>
          <ChevronDown className="w-3.5 h-3.5 text-subdued shrink-0" />
        </button>
      )}

      {menu}
    </div>
  );
}
