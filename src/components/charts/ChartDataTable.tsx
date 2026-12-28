import React from "react";
import { ChevronRight } from "lucide-react";
import { usePreviewFeature } from "@/lib/previewFeatures";
import { cn } from "@/lib/cn";

export interface ChartTableColumn<T> {
  key: string;
  label: string;
  align?: "left" | "right";
  render: (row: T) => React.ReactNode;
}

export function ChartDataTable<T>({
  title = "Data table",
  rows,
  columns,
  className,
}: {
  title?: string;
  rows: T[];
  columns: ChartTableColumn<T>[];
  className?: string;
}) {
  const enabled = usePreviewFeature("chartDataTables");
  if (!enabled || rows.length === 0) return null;

  return (
    <details
      className={cn(
        "group mt-3 rounded-lg border border-border-subdued bg-container-inset open:bg-container",
        className
      )}
    >
      <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-lg px-3 py-2 text-mini font-medium text-secondary hover:text-primary [&::-webkit-details-marker]:hidden">
        <ChevronRight className="w-3.5 h-3.5 transition-transform group-open:rotate-90" />
        <span>{title}</span>
        <span className="font-normal text-subdued">· {rows.length} rows</span>
      </summary>
      <div className="max-h-64 overflow-auto border-t border-divider">
        <table className="w-full text-mini">
          <thead className="sticky top-0 bg-container-inset">
            <tr className="border-b border-divider">
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={cn(
                    "px-3 py-2 text-micro font-semibold uppercase tracking-[0.06em] text-subdued whitespace-nowrap",
                    col.align === "right" ? "text-right" : "text-left"
                  )}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-divider">
            {rows.map((row, idx) => (
              <tr key={idx} className="hover:bg-container-hover">
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cn(
                      "px-3 py-1.5 text-primary tabular-nums whitespace-nowrap",
                      col.align === "right" ? "text-right" : "text-left"
                    )}
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
