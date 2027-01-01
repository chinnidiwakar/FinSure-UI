import { formatMonthKey } from "@/lib/format";

/** Screen-hidden title block printed above the report (see `.print-only` in index.css). */
export function ReportPrintHeader({
  tabLabel,
  month,
  rangeLabel,
}: {
  tabLabel: string;
  month: string;
  rangeLabel?: string;
}) {
  const generated = new Date().toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  return (
    <div className="print-only mb-4 border-b border-divider pb-3">
      <div className="text-lg font-semibold">FinSure — {tabLabel} Report</div>
      <div className="text-xs text-secondary">
        {rangeLabel ?? formatMonthKey(month)} · Generated {generated}
      </div>
    </div>
  );
}
