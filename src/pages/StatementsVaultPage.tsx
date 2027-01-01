import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FileText, Trash2, Upload } from "lucide-react";
import { finosApi } from "@/api/client";
import type { StatementDocumentRead } from "@/api/types";
import { Card, SureWellTable } from "@/components/ds/Card";
import { PageHeader } from "@/components/ds/PageHeader";
import { Badge } from "@/components/ds/Badge";
import { Button, buttonClassName } from "@/components/ds/Button";
import { EmptyState } from "@/components/ds/EmptyState";
import { Input, Label, Select } from "@/components/ds/Field";
import { useToast } from "@/components/ds/Toast";
import { formatDate } from "@/lib/format";

const STATUS_FILTERS: { id: string; label: string }[] = [
  { id: "all", label: "All" },
  { id: "needs_account", label: "Needs account" },
  { id: "needs_review", label: "Needs review" },
  { id: "parsed", label: "Parsed" },
  { id: "unsupported", label: "Unsupported" },
  { id: "failed", label: "Failed" },
];

function statusVariant(status: string): "success" | "warning" | "neutral" | "destructive" {
  if (status === "parsed") return "success";
  if (status === "failed") return "destructive";
  if (status === "needs_account" || status === "needs_review") return "warning";
  return "neutral";
}

const STATUS_LABELS: Record<string, string> = {
  parsed: "Parsed",
  needs_account: "Needs account",
  needs_review: "Needs review",
  unsupported: "Unsupported",
  failed: "Failed",
};

function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(0)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export function StatementsVaultPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [filter, setFilter] = useState("all");
  const [assignHolding, setAssignHolding] = useState<Record<string, string>>({});
  const [assignPassword, setAssignPassword] = useState<Record<string, string>>({});

  const { data: docs = [], isLoading } = useQuery({
    queryKey: ["statements", "vault"],
    queryFn: () => finosApi.statementVault(),
  });

  const { data: holdings = [] } = useQuery({
    queryKey: ["holdings", "accounts"],
    queryFn: () => finosApi.holdings(true),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["statements", "vault"] });
    qc.invalidateQueries({ queryKey: ["transactions"] });
    qc.invalidateQueries({ queryKey: ["holdings"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const deleteMut = useMutation({
    mutationFn: (id: string) => finosApi.deleteStatementDocument(id),
    onSuccess: () => {
      invalidate();
      toast("Statement deleted from vault", "success");
    },
    onError: (err: Error) => toast(err.message || "Delete failed", "error"),
  });

  const assignMut = useMutation({
    mutationFn: (doc: StatementDocumentRead) => {
      const holding_id = assignHolding[doc.id];
      if (!holding_id) throw new Error("Select an account first");
      return finosApi.assignStatementDocument(doc.id, {
        holding_id,
        password: assignPassword[doc.id] || undefined,
      });
    },
    onSuccess: (doc) => {
      invalidate();
      toast(
        doc.status === "parsed"
          ? `Assigned to ${doc.holding_nickname || "account"} — ${doc.inserted} new transaction(s)`
          : `Reparse finished (${STATUS_LABELS[doc.status] || doc.status})`,
        "success"
      );
    },
    onError: (err: Error) => toast(err.message || "Could not assign statement", "error"),
  });

  const needsAccount = useMemo(() => docs.filter((d) => d.status === "needs_account"), [docs]);
  const visible = useMemo(
    () => (filter === "all" ? docs : docs.filter((d) => d.status === filter)),
    [docs, filter]
  );

  return (
    <div className="space-y-6 finos-page-enter">
      <PageHeader
        title="Statement Vault"
        description="Every uploaded and emailed statement, kept privately for review and re-download."
        actions={
          <Link to="/settings?tab=ingest" className={buttonClassName({ variant: "secondary", size: "sm" })}>
            <Upload className="w-3.5 h-3.5 mr-1" />
            Upload a statement
          </Link>
        }
      />

      {needsAccount.length > 0 && (
        <Card className="p-5 space-y-3 border-warning/30 bg-warning/5">
          <div>
            <h2 className="text-sm font-medium">{needsAccount.length} statement(s) need an account</h2>
            <p className="text-xs text-secondary mt-0.5">
              Pick the matching account to parse the stored file.
            </p>
          </div>
          <div className="space-y-2">
            {needsAccount.map((doc) => {
              const busy = assignMut.isPending && assignMut.variables?.id === doc.id;
              return (
                <div key={doc.id} className="p-3 rounded-xl bg-container border border-divider space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-secondary shrink-0" />
                      <span className="text-sm font-medium truncate">{doc.filename}</span>
                    </div>
                    <span className="text-mini text-subdued">
                      {doc.source === "email" ? "Email attachment" : "Upload"} · {formatDate(doc.created_at, "short")}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2 items-end">
                    <div className="space-y-1">
                      <Label>Account</Label>
                      <Select
                        value={assignHolding[doc.id] || ""}
                        onChange={(e) =>
                          setAssignHolding((prev) => ({ ...prev, [doc.id]: e.target.value }))
                        }
                      >
                        <option value="">Select account…</option>
                        {holdings.map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.nickname}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>Password (optional)</Label>
                      <Input
                        type="password"
                        value={assignPassword[doc.id] || ""}
                        onChange={(e) =>
                          setAssignPassword((prev) => ({ ...prev, [doc.id]: e.target.value }))
                        }
                        placeholder="If protected"
                        autoComplete="off"
                      />
                    </div>
                    <Button
                      size="sm"
                      disabled={!assignHolding[doc.id] || busy}
                      onClick={() => assignMut.mutate(doc)}
                    >
                      {busy ? "Parsing…" : "Assign & parse"}
                    </Button>
                  </div>
                  {doc.error && <p className="text-mini text-destructive">{doc.error}</p>}
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map((f) => {
            const count =
              f.id === "all" ? docs.length : docs.filter((d) => d.status === f.id).length;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={
                  filter === f.id
                    ? "px-3 py-1.5 rounded-lg text-xs font-medium bg-primary text-inverse"
                    : "px-3 py-1.5 rounded-lg text-xs font-medium bg-container-inset text-secondary hover:text-primary"
                }
              >
                {f.label} · {count}
              </button>
            );
          })}
        </div>

        {isLoading ? (
          <div className="h-40 rounded-xl bg-container-inset finos-skeleton" />
        ) : visible.length === 0 ? (
          <EmptyState
            title="No statements yet"
            description="Upload a statement in Settings → Ingest, or forward statements by email."
          />
        ) : (
          <SureWellTable
            header={
              <div className="grid grid-cols-12 items-center">
                <span className="col-span-4">File</span>
                <span className="col-span-2">Period</span>
                <span className="col-span-3">Account / status</span>
                <span className="col-span-2">Parser</span>
                <span className="col-span-1 text-right">Action</span>
              </div>
            }
          >
            {visible.map((doc) => (
              <div key={doc.id} className="grid grid-cols-12 items-center px-3.5 py-2.5 text-bodySm gap-y-1">
                <div className="col-span-4 min-w-0">
                  <div className="font-medium text-primary truncate" title={doc.filename}>
                    {doc.filename}
                  </div>
                  <div className="text-micro text-subdued">
                    {doc.source === "email" ? "Email" : "Upload"} · {formatBytes(doc.file_size)} ·{" "}
                    {formatDate(doc.created_at, "short")}
                  </div>
                </div>
                <div className="col-span-2 text-xs text-secondary truncate">
                  {doc.statement_period || "—"}
                </div>
                <div className="col-span-3 min-w-0">
                  <div className="text-xs text-secondary truncate">
                    {doc.holding_nickname || "Unassigned"}
                  </div>
                  <Badge variant={statusVariant(doc.status)} className="text-micro py-0 mt-0.5">
                    {STATUS_LABELS[doc.status] || doc.status}
                    {doc.inserted > 0 ? ` · ${doc.inserted} new` : ""}
                  </Badge>
                  {doc.error && (
                    <div className="text-micro text-destructive truncate" title={doc.error}>
                      {doc.error}
                    </div>
                  )}
                </div>
                <div className="col-span-2 text-xs text-secondary truncate">
                  {doc.parser_label || doc.parser_name || "—"}
                </div>
                <div className="col-span-1 flex justify-end items-center gap-1">
                  <a
                    href={finosApi.statementVaultDownloadUrl(doc.id)}
                    className="p-1.5 rounded-lg text-secondary hover:text-primary hover:bg-container-inset"
                    title="Download"
                    aria-label={`Download ${doc.filename}`}
                  >
                    <Download className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    disabled={deleteMut.isPending}
                    onClick={() => {
                      if (window.confirm(`Delete "${doc.filename}" from the vault?`)) {
                        deleteMut.mutate(doc.id);
                      }
                    }}
                    className="p-1.5 rounded-lg text-secondary hover:text-destructive hover:bg-container-inset"
                    title="Delete"
                    aria-label={`Delete ${doc.filename}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </SureWellTable>
        )}
      </Card>
    </div>
  );
}
