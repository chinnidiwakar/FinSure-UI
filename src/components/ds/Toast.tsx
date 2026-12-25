import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from "lucide-react";
import { cn } from "@/lib/cn";

type ToastVariant = "success" | "error" | "info" | "warning";

interface ToastAction {
  label: string;
  onClick: () => void;
}

interface ToastOptions {
  action?: ToastAction;
  durationMs?: number;
}

interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
  durationMs: number;
  action?: ToastAction;
}

interface ToastContextValue {
  toast: (message: string, variant?: ToastVariant, opts?: ToastOptions) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const ICONS = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
  warning: AlertTriangle,
} as const;

const STYLES: Record<ToastVariant, { card: string; icon: string; bar: string }> = {
  success: {
    card: "border-success/50 border-l-4 border-l-success bg-container",
    icon: "text-success",
    bar: "bg-success/60",
  },
  error: {
    card: "border-destructive/50 border-l-4 border-l-destructive bg-container",
    icon: "text-destructive",
    bar: "bg-destructive/60",
  },
  info: {
    card: "border-info/50 border-l-4 border-l-info bg-container",
    icon: "text-info",
    bar: "bg-info/60",
  },
  warning: {
    card: "border-warning/50 border-l-4 border-l-warning bg-container",
    icon: "text-warning",
    bar: "bg-warning/60",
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
        "pointer-events-auto relative overflow-hidden flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-xl finos-dropdown",
        paused && "finos-toast-paused",
        style.card
      )}
    >
      <Icon className={cn("w-4 h-4 shrink-0 mt-0.5", style.icon)} />
      <span className="text-primary font-medium leading-snug flex-1">{item.message}</span>
      {item.action && (
        <button
          type="button"
          onClick={() => {
            item.action?.onClick();
            onDismiss(item.id);
          }}
          className="text-xs font-semibold text-info hover:underline shrink-0 px-1.5 py-0.5 rounded finos-press"
        >
          {item.action.label}
        </button>
      )}
      <button
        type="button"
        onClick={() => onDismiss(item.id)}
        aria-label="Dismiss notification"
        className="text-secondary hover:text-primary shrink-0 -mr-1 -mt-0.5 p-0.5 rounded finos-press"
      >
        <X className="w-3.5 h-3.5" />
      </button>
      <div
        aria-hidden="true"
        className={cn("absolute left-0 right-0 bottom-0 h-[2px] finos-toast-bar", style.bar)}
        style={{ animationDuration: `${item.durationMs}ms` }}
      />
    </div>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (message: string, variant: ToastVariant = "success", opts?: ToastOptions) => {
      const id = nextId++;
      const durationMs = opts?.durationMs ?? (variant === "error" ? 10000 : 6000);
      setItems((prev) => [...prev, { id, message, variant, durationMs, action: opts?.action }]);
    },
    []
  );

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
