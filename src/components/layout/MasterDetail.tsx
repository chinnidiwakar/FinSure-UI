import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Side-by-side master/detail layout for wide screens.
 * The detail pane mounts only when something is selected — no empty reserved column.
 * Below the wide breakpoint, consumers keep their existing Drawer.
 */
export function MasterDetail({
  master,
  detail,
  hasSelection = false,
  className,
}: {
  master: ReactNode;
  detail?: ReactNode;
  hasSelection?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 items-start",
        hasSelection && "xl:grid-cols-[minmax(0,1fr)_var(--detail-pane-w)] xl:gap-6",
        className
      )}
    >
      <div className="min-w-0">{master}</div>
      {hasSelection && (
        <aside
          className="hidden min-w-0 xl:block xl:sticky xl:top-[calc(var(--app-header-h)_+_1rem)] xl:max-h-[calc(100dvh_-_var(--app-header-h)_-_2rem)] xl:overflow-y-auto xl:overscroll-contain"
          aria-label="Details"
        >
          {detail}
        </aside>
      )}
    </div>
  );
}
