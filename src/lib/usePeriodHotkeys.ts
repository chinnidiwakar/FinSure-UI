import { useEffect } from "react";
import { isEditableTarget } from "./commandSearch";

export type PeriodHotkeyDirection = -1 | 1;

/** ArrowLeft/ArrowRight move the period; modifiers and inputs are ignored. */
export function periodHotkeyDirection(
  key: string,
  hasModifier: boolean
): PeriodHotkeyDirection | null {
  if (hasModifier) return null;
  if (key === "ArrowLeft") return -1;
  if (key === "ArrowRight") return 1;
  return null;
}

export function usePeriodHotkeys({
  enabled,
  onPrev,
  onNext,
  canPrev = true,
  canNext = true,
}: {
  enabled: boolean;
  onPrev: () => void;
  onNext: () => void;
  canPrev?: boolean;
  canNext?: boolean;
}) {
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const dir = periodHotkeyDirection(e.key, e.metaKey || e.ctrlKey || e.altKey);
      if (!dir || e.defaultPrevented || isEditableTarget(e.target)) return;
      if (dir === -1) {
        if (!canPrev) return;
        e.preventDefault();
        onPrev();
      } else {
        if (!canNext) return;
        e.preventDefault();
        onNext();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled, onPrev, onNext, canPrev, canNext]);
}
