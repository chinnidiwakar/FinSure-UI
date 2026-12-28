import React from "react";
import { cn } from "@/lib/cn";

export function SettingRow({
  id,
  title,
  hint,
  control,
  className,
}: {
  id?: string;
  title: React.ReactNode;
  hint?: React.ReactNode;
  control: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      id={id}
      className={cn(
        "px-3.5 py-2.5 flex items-center justify-between gap-4 text-xs scroll-mt-24",
        className
      )}
    >
      <div className="min-w-0">
        <div className="font-medium text-primary flex items-center gap-1.5">{title}</div>
        {hint && <div className="text-mini text-subdued mt-0.5">{hint}</div>}
      </div>
      <div className="shrink-0">{control}</div>
    </div>
  );
}
