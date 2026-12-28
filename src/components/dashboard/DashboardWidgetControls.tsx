import { useEffect, useRef, useState } from "react";
import { EyeOff, GripVertical, SlidersHorizontal } from "lucide-react";
import {
  HEIGHT_PRESET_WIDGETS,
  type WidgetConfig,
  type WidgetHeight,
  type WidgetWidth,
} from "@/lib/dashboardLayout";
import { cn } from "@/lib/cn";

const WIDTH_OPTIONS: { value: WidgetWidth; label: string }[] = [
  { value: "half", label: "Half" },
  { value: "full", label: "Full" },
];

const HEIGHT_OPTIONS: { value: WidgetHeight; label: string }[] = [
  { value: "compact", label: "Compact" },
  { value: "standard", label: "Standard" },
  { value: "tall", label: "Tall" },
];

export function DashboardWidgetControls({
  widget,
  onWidthChange,
  onHeightChange,
  onHide,
  customize,
}: {
  widget: WidgetConfig;
  onWidthChange: (width: WidgetWidth) => void;
  onHeightChange: (height: WidgetHeight) => void;
  onHide: () => void;
  customize: boolean;
}) {
  const [open, setOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("touchstart", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("touchstart", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const iconButton =
    "w-6 h-6 rounded-md flex items-center justify-center text-secondary hover:text-primary hover:bg-container-inset-hover transition-colors";
  const segmentButton = (active: boolean) =>
    cn(
      "px-2 py-1 rounded-md text-micro font-medium transition-colors",
      active
        ? "bg-container text-primary shadow-border-xs"
        : "text-secondary hover:text-primary"
    );

  return (
    <div
      ref={popoverRef}
      onClick={(e) => e.stopPropagation()}
      className={cn(
        "relative flex items-center gap-0.5 transition-opacity",
        customize
          ? "opacity-100"
          : "opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100"
      )}
    >
      {customize && (
        <GripVertical
          className="hidden lg:block w-3.5 h-3.5 text-subdued cursor-grab"
          aria-hidden="true"
        />
      )}
      {customize && (
        <button
          type="button"
          onClick={onHide}
          className={iconButton}
          aria-label={`Hide ${widget.label}`}
          title={`Hide ${widget.label}`}
        >
          <EyeOff className="w-3.5 h-3.5" />
        </button>
      )}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Widget size for ${widget.label}`}
        aria-expanded={open}
        title="Widget size"
        className={iconButton}
      >
        <SlidersHorizontal className="w-3.5 h-3.5" />
      </button>

      {open && (
        <div className="absolute right-0 top-full z-30 mt-1.5 w-48 space-y-2.5 rounded-xl border border-border-subdued bg-container p-2.5 shadow-border-md">
          <div className="space-y-1.5">
            <p className="text-micro font-medium text-secondary">Width</p>
            <div
              role="group"
              aria-label={`${widget.label} width`}
              className="grid grid-cols-2 gap-1 rounded-lg bg-container-inset p-1"
            >
              {WIDTH_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={widget.width === opt.value}
                  onClick={() => onWidthChange(opt.value)}
                  className={segmentButton(widget.width === opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {HEIGHT_PRESET_WIDGETS.has(widget.id) && (
            <div className="space-y-1.5">
              <p className="text-micro font-medium text-secondary">Height</p>
              <div
                role="group"
                aria-label={`${widget.label} height`}
                className="grid grid-cols-3 gap-1 rounded-lg bg-container-inset p-1"
              >
                {HEIGHT_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={widget.height === opt.value}
                    onClick={() => onHeightChange(opt.value)}
                    className={segmentButton(widget.height === opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

        </div>
      )}
    </div>
  );
}
