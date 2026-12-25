import { useEffect, useRef, useState } from "react";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Smoothly animates a numeric KPI figure from its previous value to the next
 * using requestAnimationFrame with a cubic ease-out curve. Zero dependencies,
 * respects `prefers-reduced-motion`, and never loops continuously on static data.
 */
export function AnimatedNumber({
  value,
  format,
  durationMs = 380,
  className,
  "data-privacy": dataPrivacy,
}: {
  value: number;
  format: (n: number) => string;
  durationMs?: number;
  className?: string;
  "data-privacy"?: string | boolean;
}) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const startVal = prevRef.current;
    const endVal = value;
    if (startVal === endVal) return;

    if (prefersReducedMotion() || !Number.isFinite(startVal) || !Number.isFinite(endVal)) {
      prevRef.current = endVal;
      setDisplay(endVal);
      return;
    }

    const startTime = performance.now();
    const delta = endVal - startVal;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = startVal + delta * eased;
      setDisplay(current);
      if (t < 1) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        prevRef.current = endVal;
        setDisplay(endVal);
        rafRef.current = null;
      }
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      prevRef.current = endVal;
    };
  }, [value, durationMs]);

  return (
    <span className={className} data-privacy={dataPrivacy === false ? "off" : ""}>
      {format(display)}
    </span>
  );
}
