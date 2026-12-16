import { ChevronLeft, ChevronRight } from "lucide-react";
import { currentMonthKey, formatMonthKey, shiftMonthKey } from "@/lib/format";
import { cn } from "@/lib/cn";

/**
 * The month stepper used on Dashboard, Spend and Reports. One component keeps
 * the affordance, keyboard labels and "can't go past today" rule identical
 * everywhere.
 */
export function MonthStepper({
  month,
  onChange,
  allowFuture = false,
  className,
}: {
  month: string;
  onChange: (next: string) => void;
  allowFuture?: boolean;
  className?: string;
}) {
  const atCurrent = month >= currentMonthKey();
  const nextDisabled = !allowFuture && atCurrent;

  return (
    <div
      className={cn(
        "inline-flex items-center gap-0.5 rounded-lg border border-border-subdued bg-container px-1 py-1",
        className
      )}
    >
      <button
        type="button"
        onClick={() => onChange(shiftMonthKey(month, -1))}
        className="p-1.5 rounded-md text-secondary hover:text-primary hover:bg-surface-hover transition-colors"
        aria-label="Previous month"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
      <span className="text-xs font-medium px-1.5 min-w-[112px] text-center tabular-nums" data-privacy="off">
        {formatMonthKey(month)}
      </span>
      <button
        type="button"
        onClick={() => onChange(shiftMonthKey(month, 1))}
        disabled={nextDisabled}
        className="p-1.5 rounded-md text-secondary hover:text-primary hover:bg-surface-hover transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
        aria-label="Next month"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}
