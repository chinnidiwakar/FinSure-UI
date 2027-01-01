import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Upload, KeyRound, Eye, EyeOff, Copy, Check } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { finosApi } from "@/api/client";
import { Card } from "@/components/ds/Card";
import { Badge } from "@/components/ds/Badge";
import { Input, Label, Select } from "@/components/ds/Field";
import { Button } from "@/components/ds/Button";
import { ScrollHint } from "@/components/ds/EmptyState";
import { useToast } from "@/components/ds/Toast";
import { formatHoldingType } from "@/api/adapters";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/cn";

const BANK_FORMATS = [
  { bank: "Axis Bank", type: "Savings", format: "PDF", note: "Net Banking download" },
  { bank: "Axis Bank", type: "Savings", format: "CSV", note: "Net Banking → Download as CSV" },
  { bank: "Axis Bank", type: "Credit Card", format: "XLSX", note: "Net Banking → Monthly Statement" },
  { bank: "HDFC Bank", type: "Savings", format: "TXT", note: "Net Banking → View/Download → TXT" },
  { bank: "HDFC Bank", type: "Credit Card", format: "CSV", note: "SmartPay / NeuCoins export" },
  { bank: "HDFC Bank", type: "Savings", format: "PDF", note: "Combined Email Statement — password is your Customer ID" },
  { bank: "SBI", type: "Savings", format: "PDF", note: "Net Banking → Account Statement (password-protected)" },
  { bank: "UCO Bank", type: "Savings", format: "PDF", note: "Net Banking → Account Statement" },
  { bank: "Kotak Mahindra Bank", type: "Savings", format: "PDF", note: "Net Banking → Account Statement" },
  { bank: "IDBI Bank", type: "Savings", format: "PDF", note: "Net Banking / Email Statement" },
];

export function SmsWebhookCard() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);

  const { data: status } = useQuery({
    queryKey: ["ingest", "smsStatus"],
    queryFn: finosApi.smsStatus,
  });
  const { data: tokenData } = useQuery({
    queryKey: ["ingest", "smsToken"],
    queryFn: finosApi.smsToken,
  });

  const rotateMut = useMutation({
    mutationFn: finosApi.rotateSmsToken,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ingest", "smsToken"] });
      setRevealed(true);
      toast("SMS key regenerated — update your phone forwarder", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  const token = tokenData?.token ?? null;
  const masked = token
    ? `${token.slice(0, 4)}${"•".repeat(Math.max(token.length - 8, 4))}${token.slice(-4)}`
    : "";

  const handleCopy = async () => {
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
      toast("SMS API key copied", "success");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast("Could not copy to clipboard", "error");
    }
  };

  return (
    <Card className="p-5 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium">SMS Webhook</h2>
        <Badge variant={status?.has_token ? "success" : "neutral"}>
          {status?.has_token ? "Key ready" : "Not configured"}
        </Badge>
      </div>
      <p className="text-xs text-secondary">
        Point your bank-alert SMS forwarder at this endpoint with your personal key.
      </p>
      <div className="rounded-lg bg-container-inset px-3 py-2 text-mini font-mono text-secondary break-all">
        POST /api/v1/ingest/sms
      </div>
      <div className="flex items-center gap-2">
        <code className="flex-1 rounded-lg bg-container-inset px-3 py-2 text-mini font-mono break-all">
          X-API-Key: {token ? (revealed ? token : masked) : "—"}
        </code>
        {token && (
          <>
            <button
              type="button"
              onClick={() => setRevealed((v) => !v)}
              aria-label={revealed ? "Hide key" : "Reveal key"}
              className="p-1.5 rounded-lg text-secondary hover:text-primary hover:bg-container-inset"
            >
              {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => void handleCopy()}
              aria-label="Copy key"
              className="p-1.5 rounded-lg text-secondary hover:text-primary hover:bg-container-inset"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </>
        )}
      </div>
      <div className="flex items-center justify-between pt-1 text-mini">
        <Link to="/activity?channel=sms" className="text-info finos-link">
          View SMS ingest activity →
        </Link>
        <button
          type="button"
          onClick={() => {
            if (window.confirm("Regenerate SMS API key? Any device using the old key will stop forwarding until updated.")) {
              rotateMut.mutate();
            }
          }}
          disabled={rotateMut.isPending}
          className="text-secondary hover:text-primary disabled:opacity-50"
        >
          {rotateMut.isPending ? "Regenerating…" : "Regenerate key"}
        </button>
      </div>
    </Card>
  );
}

export function StatementUploadCard() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<"statement" | "ppf">("statement");
  const [holdingId, setHoldingId] = useState("");
  const [password, setPassword] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const { data: holdings = [] } = useQuery({
    queryKey: ["holdings", "accounts"],
    queryFn: () => finosApi.holdings(true),
  });

  const uploadMut = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("Pick a file first");
      if (mode === "ppf") {
        const res = await finosApi.syncPpfStatement(file, password || undefined);
        return `Synced ${res.rows_synced} PPF row(s). Closing ${formatCurrency(res.closing_balance)} as of ${res.as_of}.`;
      }
      if (!holdingId) throw new Error("Select an account");
      const res = await finosApi.uploadStatement(holdingId, file, password || undefined);
      return `Imported ${res.inserted} new transactions (${res.skipped} duplicates skipped) via ${res.parser}.`;
    },
    onSuccess: (msg) => {
      toast(msg, "success");
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["holdings"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      setFile(null);
      setPassword("");
      if (fileRef.current) fileRef.current.value = "";
    },
    onError: (err: Error) => toast(err.message || "Upload failed", "error"),
  });

  const showPassword = !!file && (mode === "ppf" || /\.(pdf|xlsx)$/i.test(file.name));

  return (
    <Card className="p-5 space-y-4">
      <div>
        <h2 className="text-sm font-medium">Upload Statement</h2>
        <p className="text-xs text-secondary mt-0.5">
          Import transactions from a bank/card statement, or backfill an HDFC PPF balance.
        </p>
      </div>

      <div className="flex rounded-lg border border-border-secondary overflow-hidden text-xs">
        {(["statement", "ppf"] as const).map((m, i) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setMode(m);
              setFile(null);
              setPassword("");
              if (fileRef.current) fileRef.current.value = "";
            }}
            className={cn(
              "flex-1 px-4 py-2 transition-colors",
              i > 0 && "border-l border-border-secondary",
              mode === m
                ? "bg-primary text-inverse font-medium"
                : "hover:bg-container-hover text-secondary"
            )}
          >
            {m === "statement" ? "Bank Statement" : "PPF Statement"}
          </button>
        ))}
      </div>

      {mode === "statement" && (
        <div className="space-y-1.5">
          <Label>Account</Label>
          <Select value={holdingId} onChange={(e) => setHoldingId(e.target.value)}>
            <option value="">Select an account…</option>
            {(
              [
                { label: "Bank Accounts", types: ["savings_account", "current_account"] },
                { label: "Credit Cards", types: ["credit_card"] },
                { label: "Wallets", types: ["wallet"] },
                {
                  label: "Other",
                  types: [] as string[],
                },
              ] as const
            ).map((grp) => {
              const items = holdings.filter((h) =>
                grp.types.length > 0
                  ? (grp.types as readonly string[]).includes(h.holding_type)
                  : !["savings_account", "current_account", "credit_card", "wallet"].includes(
                      h.holding_type
                    )
              );
              if (items.length === 0) return null;
              return (
                <optgroup key={grp.label} label={grp.label}>
                  {items.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.nickname} · {formatHoldingType(h.holding_type)}
                    </option>
                  ))}
                </optgroup>
              );
            })}
          </Select>
        </div>
      )}

      {mode === "ppf" && (
        <p className="text-xs text-secondary">
          HDFC PPF statement only (Net Banking → PPF → Statement → PDF). Matched by
          account number, created automatically if none exists.
        </p>
      )}

      <div className="space-y-1.5">
        <Label>Statement file</Label>
        <div
          onClick={() => fileRef.current?.click()}
          className="flex flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border-primary p-6 cursor-pointer hover:bg-container-hover transition-colors"
        >
          <Upload className="w-5 h-5 text-secondary" />
          {file ? (
            <p className="text-sm font-medium">{file.name}</p>
          ) : (
            <p className="text-xs text-secondary">Click to select a file</p>
          )}
          <p className="text-micro text-subdued">
            {mode === "ppf" ? "PDF" : "PDF · CSV · XLSX · TXT"}
          </p>
        </div>
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          accept={mode === "ppf" ? ".pdf" : ".pdf,.csv,.xlsx,.txt"}
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            setPassword("");
          }}
        />
      </div>

      {showPassword && (
        <div className="space-y-1.5">
          <Label>
            <span className="inline-flex items-center gap-1">
              <KeyRound className="w-3 h-3" /> Password (if protected)
            </span>
          </Label>
          <Input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={mode === "ppf" ? "Usually none for HDFC" : "e.g. NAME01011990"}
            autoComplete="off"
          />
          <p className="text-mini text-subdued">
            Leave blank to auto-unlock using your saved Statement DOB and card/account last-4 digits.
          </p>
        </div>
      )}

      <Button
        className="w-full"
        disabled={!file || (mode === "statement" && !holdingId) || uploadMut.isPending}
        onClick={() => uploadMut.mutate()}
      >
        {uploadMut.isPending
          ? "Uploading…"
          : mode === "ppf"
            ? "Sync PPF Balance"
            : "Import Transactions"}
      </Button>

      <div className="pt-2 border-t border-divider space-y-1.5">
        <p className="text-xs font-medium">Supported formats</p>
        <ScrollHint />
        <div className="overflow-x-auto">
          <table className="w-full text-mini min-w-[480px]">
            <thead>
              <tr className="text-secondary border-b border-divider">
                <th className="py-1.5 text-left font-medium">Bank</th>
                <th className="py-1.5 text-left font-medium">Type</th>
                <th className="py-1.5 text-left font-medium">Format</th>
                <th className="py-1.5 text-left font-medium">How</th>
              </tr>
            </thead>
            <tbody>
              {BANK_FORMATS.map((f, i) => (
                <tr key={i} className="border-b border-divider last:border-0">
                  <td className="py-1.5 pr-3 font-medium whitespace-nowrap">{f.bank}</td>
                  <td className="py-1.5 pr-3 text-secondary whitespace-nowrap">{f.type}</td>
                  <td className="py-1.5 pr-3">
                    <Badge variant="neutral" className="font-mono">{f.format}</Badge>
                  </td>
                  <td className="py-1.5 text-secondary">{f.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Card>
  );
}

export function CsvImportCard() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [holdingId, setHoldingId] = useState("");
  const [csvText, setCsvText] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<Record<string, string | null>>({});
  const [dateFormat, setDateFormat] = useState("YYYY-MM-DD");
  const [amountMode, setAmountMode] = useState("signed");
  const [rows, setRows] = useState<Array<Record<string, string | null>>>([]);

  const { data: holdings = [] } = useQuery({
    queryKey: ["holdings", "accounts"],
    queryFn: () => finosApi.holdings(true),
  });

  const previewMut = useMutation({
    mutationFn: async (file: File) => {
      const text = await file.text();
      const preview = await finosApi.previewCsvImport(file);
      return { text, preview };
    },
    onSuccess: ({ text, preview }) => {
      setCsvText(text);
      setHeaders(preview.headers);
      setMapping(preview.suggested_mapping);
      setDateFormat(preview.date_format);
      setAmountMode(preview.amount_mode);
      setRows([]);
    },
    onError: (err: Error) => toast(err.message || "Could not read CSV", "error"),
  });

  const parseMut = useMutation({
    mutationFn: () => finosApi.parseCsvImport({
      csv_text: csvText,
      mapping,
      date_format: dateFormat,
      amount_mode: amountMode,
    }),
    onSuccess: (res) => {
      setRows(res.rows);
      if (res.errors.length) toast(`${res.errors.length} row(s) could not be parsed`, "error");
    },
    onError: (err: Error) => toast(err.message || "Could not parse CSV", "error"),
  });

  const commitMut = useMutation({
    mutationFn: () => finosApi.commitCsvImport(holdingId, rows),
    onSuccess: (res) => {
      toast(`Imported ${res.inserted} transaction(s), skipped ${res.skipped}`, "success");
      qc.invalidateQueries({ queryKey: ["transactions"] });
      setRows([]);
      setCsvText("");
      if (fileRef.current) fileRef.current.value = "";
    },
    onError: (err: Error) => toast(err.message || "Import failed", "error"),
  });

  return (
    <Card className="p-5 space-y-4">
      <div>
        <h2 className="text-sm font-medium">Import CSV</h2>
        <p className="text-xs text-secondary mt-0.5">
          Map columns, review the parsed rows, then confirm the import.
        </p>
      </div>
      <Select value={holdingId} onChange={(e) => setHoldingId(e.target.value)}>
        <option value="">Select account</option>
        {holdings.map((h) => (
          <option key={h.id} value={h.id}>{h.nickname}</option>
        ))}
      </Select>
      <input
        ref={fileRef}
        type="file"
        accept=".csv,text/csv"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) previewMut.mutate(file);
        }}
      />
      {csvText && (
        <div className="grid grid-cols-2 gap-2">
          {(["date", "description", "amount", "debit", "credit", "merchant", "category", "notes"] as const).map((key) => (
            <label key={key} className="text-xs text-secondary space-y-1">
              <span className="capitalize">{key}</span>
              <Select
                value={mapping[key] ?? ""}
                onChange={(e) => setMapping((m) => ({ ...m, [key]: e.target.value || null }))}
              >
                <option value="">Not mapped</option>
                {headers.map((header) => (
                  <option key={header} value={header}>{header}</option>
                ))}
              </Select>
            </label>
          ))}
          <Select value={dateFormat} onChange={(e) => setDateFormat(e.target.value)}>
            <option value="YYYY-MM-DD">YYYY-MM-DD</option>
            <option value="DD/MM/YYYY">DD/MM/YYYY</option>
            <option value="DD-MM-YYYY">DD-MM-YYYY</option>
            <option value="MM/DD/YYYY">MM/DD/YYYY</option>
            <option value="DD/MM/YY">DD/MM/YY</option>
          </Select>
          <Select value={amountMode} onChange={(e) => setAmountMode(e.target.value)}>
            <option value="signed">Signed amount</option>
            <option value="debit_credit">Debit / credit columns</option>
          </Select>
          <Button type="button" onClick={() => parseMut.mutate()} disabled={parseMut.isPending}>
            {parseMut.isPending ? "Parsing…" : "Review rows"}
          </Button>
        </div>
      )}
      {rows.length > 0 && (
        <div className="space-y-2">
          <div className="max-h-56 overflow-auto text-xs space-y-1">
            {rows.map((row, idx) => (
              <div key={`${row.txn_date}-${idx}`} className="grid grid-cols-3 gap-2">
                <Input
                  value={row.txn_date ?? ""}
                  onChange={(e) => setRows((cur) => cur.map((r, i) => i === idx ? { ...r, txn_date: e.target.value } : r))}
                />
                <Input
                  value={row.description ?? ""}
                  onChange={(e) => setRows((cur) => cur.map((r, i) => i === idx ? { ...r, description: e.target.value } : r))}
                />
                <Input
                  value={row.amount ?? ""}
                  onChange={(e) => setRows((cur) => cur.map((r, i) => i === idx ? { ...r, amount: e.target.value } : r))}
                />
              </div>
            ))}
          </div>
          <Button
            type="button"
            disabled={!holdingId || commitMut.isPending}
            onClick={() => commitMut.mutate()}
          >
            {commitMut.isPending ? "Importing…" : `Confirm ${rows.length} row(s)`}
          </Button>
        </div>
      )}
    </Card>
  );
}
