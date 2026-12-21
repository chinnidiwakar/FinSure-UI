import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from "lucide-react";
import { cn } from "@/lib/cn";

type ToastVariant = "success" | "error" | "info" | "warning";

interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
  durationMs: number;
}

interface ToastContextValue {
  toast: (message: string, variant?: ToastVariant) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const ICONS = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
  warning: AlertTriangle,
} as const;

const STYLES: Record<ToastVariant, { card: string; icon: string }> = {
  success: {
    card: "border-success/50 border-l-4 border-l-success bg-container",
    icon: "text-success",
  },
  error: {
    card: "border-destructive/50 border-l-4 border-l-destructive bg-container",
    icon: "text-destructive",
  },
  info: {
    card: "border-info/50 border-l-4 border-l-info bg-container",
    icon: "text-info",
  },
  warning: {
    card: "border-warning/50 border-l-4 border-l-warning bg-container",
    icon: "text-warning",
  },
};

let nextId = 1;

function ToastCard({
  item,
  onDismiss,
}: {
  item: ToastItem;
  onDismiss: (id: number) => void;
}) {
  const Icon = ICONS[item.variant];
  const style = STYLES[item.variant];
  const [paused, setPaused] = useState(false);
  const remainingRef = useRef(item.durationMs);
  const startedRef = useRef(Date.now());

  useEffect(() => {
    if (paused) return;
    startedRef.current = Date.now();
    const timer = window.setTimeout(() => {
      onDismiss(item.id);
    }, Math.max(remainingRef.current, 0));
    return () => {
      window.clearTimeout(timer);
      remainingRef.current -= Date.now() - startedRef.current;
    };
  }, [paused, item.id, onDismiss]);

  return (
    <div
      role="status"
      aria-live={item.variant === "error" ? "assertive" : "polite"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={cn(
        "pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-xl finos-dropdown",
        style.card
      )}
    >
      <Icon className={cn("w-4 h-4 shrink-0 mt-0.5", style.icon)} />
      <span className="text-primary font-medium leading-snug flex-1">{item.message}</span>
      <button
        type="button"
        onClick={() => onDismiss(item.id)}
        aria-label="Dismiss notification"
        className="text-secondary hover:text-primary shrink-0 -mr-1 -mt-0.5 p-0.5 rounded"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback((message: string, variant: ToastVariant = "success") => {
    const id = nextId++;
    const durationMs = variant === "error" ? 10000 : 6000;
    setItems((prev) => [...prev, { id, message, variant, durationMs }]);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="fixed bottom-20 lg:bottom-6 right-4 z-[60] flex flex-col gap-2.5 w-[min(24rem,calc(100vw-2rem))] pointer-events-none">
        {items.map((item) => (
          <ToastCard key={item.id} item={item} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    // Fail soft: callers outside the provider (e.g. tests) get a no-op.
    return { toast: () => {} };
  }
  return ctx;
}
