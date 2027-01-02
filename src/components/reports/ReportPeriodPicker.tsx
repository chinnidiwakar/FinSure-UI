import type { PeriodOption } from "@/context/AppContext";
import { SegmentedTabs } from "@/components/ds/Tabs";

export const REPORT_PERIOD_OPTIONS: { id: PeriodOption; label: string }[] = [
  { id: "1M", label: "1M" },
  { id: "3M", label: "3M" },
  { id: "6M", label: "6M" },
  { id: "YTD", label: "YTD" },
  { id: "1Y", label: "1Y" },
  { id: "ALL", label: "ALL" },
];

export function ReportPeriodPicker({
  value,
  onChange,
}: {
  value: PeriodOption;
  onChange: (p: PeriodOption) => void;
}) {
  return (
    <SegmentedTabs<PeriodOption>
      value={value}
      onChange={onChange}
      items={REPORT_PERIOD_OPTIONS}
      size="xs"
    />
  );
}
