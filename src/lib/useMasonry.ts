import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { computeMasonrySpan } from "@/lib/dashboardLayout";

const MASONRY_BREAKPOINT = "(min-width: 1024px)";

export function useMasonryLayout(itemsKey: string) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const nodesRef = useRef(new Map<string, HTMLElement>());
  const observerRef = useRef<ResizeObserver | null>(null);
  const [isMasonry, setIsMasonry] = useState(false);
  const [spans, setSpans] = useState<Record<string, number>>({});

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia(MASONRY_BREAKPOINT);
    const update = () => setIsMasonry(mq.matches);
    update();
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", update);
      return () => mq.removeEventListener("change", update);
    }
    mq.addListener(update);
    return () => mq.removeListener(update);
  }, []);

  const measure = useCallback(() => {
    const next: Record<string, number> = {};
    nodesRef.current.forEach((node, id) => {
      if (!node.isConnected) return;
      const height = node.getBoundingClientRect().height;
      next[id] = computeMasonrySpan(height);
    });
    setSpans((prev) => {
      const prevKeys = Object.keys(prev);
      const nextKeys = Object.keys(next);
      if (
        prevKeys.length === nextKeys.length &&
        nextKeys.every((key) => prev[key] === next[key])
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (!isMasonry) {
      setSpans({});
      return;
    }
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observerRef.current = observer;
    nodesRef.current.forEach((node) => observer.observe(node));
    if (containerRef.current) observer.observe(containerRef.current);
    return () => {
      observer.disconnect();
      observerRef.current = null;
    };
  }, [isMasonry, measure, itemsKey]);

  const registerItem = useCallback(
    (id: string) => {
      return (node: HTMLElement | null) => {
        const prev = nodesRef.current.get(id);
        if (prev === node) return;
        if (prev) {
          observerRef.current?.unobserve(prev);
          nodesRef.current.delete(id);
        }
        if (node) {
          nodesRef.current.set(id, node);
          observerRef.current?.observe(node);
          if (typeof requestAnimationFrame !== "undefined") {
            requestAnimationFrame(measure);
          } else {
            measure();
          }
        }
      };
    },
    [measure],
  );

  const getItemStyle = useCallback(
    (id: string): CSSProperties | undefined => {
      if (!isMasonry || !spans[id]) return undefined;
      return { gridRowEnd: `span ${spans[id]}`, alignSelf: "start" };
    },
    [isMasonry, spans],
  );

  return { containerRef, registerItem, isMasonry, getItemStyle };
}
