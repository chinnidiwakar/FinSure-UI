import { ArrowUpRight, ArrowDownRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { PRIVACY_MASK } from "@/lib/privacy";

/** Direction-aware percent delta badge (hides tiny/sub-0.5% moves and missing baselines). */
export function KpiDelta({
  current,
  prev,
  higherIsBetter = false,
  masked = false,
  className,
}: {
  current: number;
  prev: number;
  higherIsBetter?: boolean;
  masked?: boolean;
  className?: string;
}) {
  if (!prev) return null;
  const pct = ((current - prev) / prev) * 100;
  if (Math.abs(pct) < 0.5) return null;
  if (masked) {
    return (
      <span className={cn("inline-flex items-center gap-0.5 text-mini font-medium text-subdued", className)}>
        {PRIVACY_MASK}
      </span>
    );
  }
  const up = pct > 0;
  const good = higherIsBetter ? up : !up;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 text-mini font-medium",
        good ? "text-success" : "text-destructive",
        className
      )}
    >
      <Icon className="w-3 h-3" />
      {Math.abs(pct).toFixed(0)}%
    </span>
  );
}
