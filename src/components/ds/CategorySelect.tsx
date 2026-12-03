import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, CircleDashed } from "lucide-react";
import { cn } from "@/lib/cn";

const DOT_COLORS = [
  "#2E90FA",
  "#12B76A",
  "#F79009",
  "#7A5AF8",
  "#EE46BC",
  "#06AED4",
  "#EF4444",
  "#14B8A6",
];

function categoryColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return DOT_COLORS[Math.abs(hash) % DOT_COLORS.length];
}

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
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setTimeout(() => searchRef.current?.focus(), 0);

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKey);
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
  const color = isUncat ? undefined : categoryColor(value);

  return (
    <div ref={containerRef} className={cn("relative inline-block", className)}>
      {variant === "pill" ? (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold border transition-all duration-200 max-w-full finos-interactive",
            isUncat
              ? "bg-transparent border-dashed border-border-primary text-secondary hover:text-primary hover:bg-surface-hover"
              : "bg-container-inset border-border-secondary text-primary hover:bg-surface-hover"
          )}
        >
          {isUncat ? (
            <CircleDashed className="w-3 h-3 text-subdued shrink-0" />
          ) : (
            <span
              className="w-2 h-2 rounded-lg shrink-0"
              style={{ backgroundColor: color }}
            />
          )}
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
                <span
                  className="w-2 h-2 rounded-lg shrink-0"
                  style={{ backgroundColor: color }}
                />
                <span className="truncate">{value}</span>
              </>
            ) : (
              <span className="text-secondary">{placeholder}</span>
            )}
          </span>
          <ChevronDown className="w-3.5 h-3.5 text-subdued shrink-0" />
        </button>
      )}

      {open && (
        <div className="finos-dropdown absolute left-0 mt-2 w-60 rounded-2xl bg-container shadow-border-md border border-border-secondary z-50 overflow-hidden">
          <div className="p-2 border-b border-divider">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-subdued absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search category..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-surface border border-border-subdued text-xs text-primary placeholder:text-subdued focus:outline-none focus:ring-1 focus:ring-primary/25"
              />
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto p-1 space-y-0.5">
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
                const dot = categoryColor(cat);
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
                      <span
                        className="w-2 h-2 rounded-lg shrink-0"
                        style={{ backgroundColor: dot }}
                      />
                      <span className="truncate">{cat}</span>
                    </span>
                    {selected && <Check className="w-3.5 h-3.5 text-success shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
