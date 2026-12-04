import { AlertCircle, ChevronRight } from "lucide-react";
import type { CategorySpend } from "@/api/types";
import { formatCurrency, toNumber } from "@/lib/format";
import { categoryColor as colorFor } from "@/lib/categories";
import { cn } from "@/lib/cn";

function MomChip({ current, prev }: { current: number; prev: number }) {
  if (!prev) return null;
  const pct = ((current - prev) / prev) * 100;
  if (Math.abs(pct) < 1) return null;
  const up = pct > 0;
  return (
    <span
      className={cn(
        "text-[10px] font-medium shrink-0",
        up ? "text-destructive" : "text-success"
      )}
    >
      {up ? "▲" : "▼"}
      {Math.abs(pct).toFixed(0)}%
    </span>
  );
}

export function CategoryBarList({
  categories,
  selected,
  onSelect,
  emptyLabel,
}: {
  categories: CategorySpend[];
  selected: string | null;
  onSelect: (category: string) => void;
  emptyLabel: string;
}) {
  if (categories.length === 0) {
    return (
      <div className="py-8 text-center text-xs text-secondary">{emptyLabel}</div>
    );
  }

  const max = Math.max(...categories.map((c) => toNumber(c.total)), 1);

  return (
    <div className="space-y-0.5">
      {categories.map((cat) => {
        const amount = toNumber(cat.total);
        const barPct = max > 0 ? (amount / max) * 100 : 0;
        const color = colorFor(cat.category);
        const hasUnconfirmed = cat.user_set_count < cat.txn_count;
        const isSelected = selected === cat.category;

        return (
          <button
            key={cat.category}
            type="button"
            onClick={() => onSelect(cat.category)}
            className={cn(
              "group w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors",
              isSelected ? "bg-container-inset" : "hover:bg-container-hover"
            )}
          >
            <span
              className="w-3 h-3 rounded-sm shrink-0"
              style={{ backgroundColor: color }}
            />
            <span className="flex-1 min-w-0">
              <span className="flex items-center justify-between gap-3 mb-1.5">
                <span className="flex items-center gap-1.5 min-w-0">
                  <span className="text-sm font-medium truncate">{cat.category}</span>
                  {hasUnconfirmed && (
                    <span className="text-[10px] text-warning shrink-0">●</span>
                  )}
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  <MomChip current={amount} prev={toNumber(cat.prev_total)} />
                  <span className="text-sm font-semibold tabular-nums" data-privacy>
                    {formatCurrency(amount)}
                  </span>
                  <span className="text-[11px] text-subdued w-8 text-right">
                    {cat.pct.toFixed(0)}%
                  </span>
                </span>
              </span>
              <span className="block h-1.5 rounded-full bg-container-inset overflow-hidden">
                <span
                  className="block h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${barPct}%`,
                    backgroundColor: color,
                    opacity: isSelected ? 1 : 0.7,
                  }}
                />
              </span>
            </span>
            <ChevronRight
              className={cn(
                "w-3.5 h-3.5 shrink-0 transition-colors",
                isSelected
                  ? "text-primary"
                  : "text-subdued/50 group-hover:text-secondary"
              )}
            />
          </button>
        );
      })}
    </div>
  );
}

export function ReviewChip({
  count,
  active,
  onClick,
}: {
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  if (count <= 0) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
        active
          ? "border-transparent bg-amber-500 text-white"
          : "border-amber-500/40 text-warning hover:bg-amber-500/10"
      )}
    >
      <AlertCircle className="w-3.5 h-3.5" />
      Review {count}
    </button>
  );
}
