import { useRef } from "react";
import { RotateCcw } from "lucide-react";
import {
  clampIndex,
  normalizeRange,
  rangeFromPoints,
  type IndexRange,
} from "@/lib/chartUtils";

export function ChartRangeBrush({
  length,
  range,
  onChange,
  labels,
  ariaLabel = "Select chart range",
}: {
  length: number;
  range: IndexRange | null;
  onChange: (range: IndexRange | null) => void;
  labels?: (index: number) => string;
  ariaLabel?: string;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const dragAnchorRef = useRef<number | null>(null);
  const normalized = normalizeRange(range, length);

  if (length < 2) return null;

  const indexFromClientX = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return 0;
    const ratio = (clientX - rect.left) / rect.width;
    return clampIndex(ratio * (length - 1), length);
  };

  const labelText =
    normalized && labels
      ? `${labels(normalized.start)} – ${labels(normalized.end)}`
      : null;
  const leftPct = normalized ? (normalized.start / (length - 1)) * 100 : 0;
  const rightPct = normalized ? (normalized.end / (length - 1)) * 100 : 100;
  const widthPct = Math.max(0, rightPct - leftPct);

  return (
    <div className="mt-3 space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-mini text-secondary">
        <span>{labelText ? `Selected: ${labelText}` : "Drag to select a range"}</span>
        {normalized && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="inline-flex items-center gap-1 text-mini font-medium text-secondary hover:text-primary"
          >
            <RotateCcw className="w-3 h-3" />
            Reset range
          </button>
        )}
      </div>
      <div
        ref={trackRef}
        role="group"
        aria-label={ariaLabel}
        aria-valuetext={labelText ?? "Full range"}
        tabIndex={0}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId);
          const idx = indexFromClientX(e.clientX);
          dragAnchorRef.current = idx;
          onChange(rangeFromPoints(idx, idx, length));
        }}
        onPointerMove={(e) => {
          if (dragAnchorRef.current === null) return;
          const idx = indexFromClientX(e.clientX);
          onChange(rangeFromPoints(dragAnchorRef.current, idx, length));
        }}
        onPointerUp={(e) => {
          e.currentTarget.releasePointerCapture?.(e.pointerId);
          dragAnchorRef.current = null;
        }}
        onPointerCancel={() => {
          dragAnchorRef.current = null;
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            onChange(null);
            return;
          }
          if (e.key === "Home") {
            e.preventDefault();
            onChange({ start: 0, end: length - 1 });
            return;
          }
          if (e.key === "End") {
            e.preventDefault();
            onChange(null);
            return;
          }
          if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            e.preventDefault();
            const delta = e.key === "ArrowLeft" ? -1 : 1;
            if (!normalized) {
              const defaultSpan = Math.max(1, Math.floor((length - 1) / 4));
              const start = delta > 0 ? 0 : Math.max(0, length - 1 - defaultSpan);
              onChange({ start, end: Math.min(length - 1, start + defaultSpan) });
              return;
            }
            const span = normalized.end - normalized.start;
            const start = Math.min(length - 1 - span, Math.max(0, normalized.start + delta));
            onChange({ start, end: start + span });
          }
        }}
        className="relative h-2 touch-none select-none cursor-ew-resize rounded-full border border-border-subdued bg-container-inset focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--color-focus-ring)]"
      >
        {normalized && (
          <>
            <div
              className="absolute inset-y-0 rounded-full border border-primary/30 bg-primary/15"
              style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
            />
            <span
              aria-hidden="true"
              className="absolute top-1/2 h-4 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-border-subdued bg-container shadow-border-xs"
              style={{ left: `${leftPct}%` }}
            />
            <span
              aria-hidden="true"
              className="absolute top-1/2 h-4 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-border-subdued bg-container shadow-border-xs"
              style={{ left: `${rightPct}%` }}
            />
          </>
        )}
      </div>
    </div>
  );
}
