import { CheckCircle2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Category confidence at a glance. User-set categories get a quiet check;
 * uncategorized rows get an alert. Auto-assigned categories are the normal
 * case, so they render nothing — a mark on every row reads as constant alarm.
 */
export function ConfidenceIcon({
  userSet,
  autoSet,
  className,
}: {
  userSet: boolean;
  autoSet: boolean;
  className?: string;
}) {
  if (userSet) {
    return (
      <CheckCircle2
        className={cn("h-3.5 w-3.5 text-success shrink-0", className)}
        aria-label="Category set by you"
      />
    );
  }
  if (autoSet) {
    return null;
  }
  return (
    <AlertCircle
      className={cn("h-3.5 w-3.5 text-warning shrink-0", className)}
      aria-label="Uncategorized"
    />
  );
}
