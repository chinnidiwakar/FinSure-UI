import { useState } from "react";
import { Copy, Check, Eye, EyeOff } from "lucide-react";
import { Card } from "@/components/ds/Card";

export function TokenCard({
  title,
  description,
  token,
  onRotate,
  rotating,
  endpoint,
  configTemplate,
  footer,
}: {
  title: string;
  description: string;
  token: string | null;
  onRotate?: () => void;
  rotating?: boolean;
  endpoint?: string;
  configTemplate?: (revealed: boolean) => string;
  footer?: React.ReactNode;
}) {
  const [reveal, setReveal] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!token) return null;

  const masked = `${token.slice(0, 4)}${"•".repeat(Math.max(token.length - 8, 4))}${token.slice(-4)}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <Card className="p-5 space-y-3">
      <div>
        <h2 className="text-sm font-medium">{title}</h2>
        <p className="text-xs text-secondary mt-0.5">{description}</p>
      </div>

      {endpoint && (
        <div className="rounded-lg bg-container-inset px-3 py-2 text-[11px] font-mono text-secondary break-all">
          {endpoint}
        </div>
      )}

      <div className="flex items-center gap-2">
        <code className="flex-1 rounded-lg bg-container-inset px-3 py-2 text-[11px] font-mono break-all">
          {reveal ? token : masked}
        </code>
        <button
          type="button"
          onClick={() => setReveal((v) => !v)}
          title={reveal ? "Hide" : "Reveal"}
          className="p-2 rounded-lg bg-container-inset hover:bg-container-inset-hover text-secondary hover:text-primary shrink-0"
        >
          {reveal ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
        </button>
        <button
          type="button"
          onClick={copy}
          title="Copy"
          className="p-2 rounded-lg bg-container-inset hover:bg-container-inset-hover text-secondary hover:text-primary shrink-0"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
      </div>

      {configTemplate && (
        <pre className="rounded-lg bg-container-inset px-3 py-2 text-[10px] font-mono overflow-x-auto whitespace-pre text-secondary">
          {configTemplate(reveal)}
        </pre>
      )}

      <div className="flex items-center justify-between pt-1">
        {onRotate ? (
          <button
            type="button"
            onClick={onRotate}
            disabled={rotating}
            className="text-[11px] text-secondary hover:text-primary disabled:opacity-50"
          >
            {rotating ? "Regenerating…" : "Regenerate key"}
          </button>
        ) : (
          <span />
        )}
        {footer}
      </div>
    </Card>
  );
}
