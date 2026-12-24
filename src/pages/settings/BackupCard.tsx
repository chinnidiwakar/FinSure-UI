import { useRef, useState } from "react";
import { Archive, Download, Upload } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { finosApi } from "@/api/client";
import { Card } from "@/components/ds/Card";
import { Button } from "@/components/ds/Button";
import { useToast } from "@/components/ds/Toast";

export function BackupCard() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);

  const handleImport = async (file: File) => {
    setImporting(true);
    try {
      const res = await finosApi.importBackupZip(file);
      qc.invalidateQueries();
      toast(
        `Restored ${res.accounts_imported} accounts, ${res.investments_imported} investments, ${res.transactions_imported} txns (${res.transactions_skipped} skipped), ${res.bills_imported} bills, ${res.rules_imported} rules.`,
        "success"
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : "Backup import failed", "error");
    } finally {
      setImporting(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <Card className="p-5 space-y-3">
      <div className="flex items-center gap-2">
        <Archive className="w-4 h-4 text-secondary" />
        <h2 className="text-sm font-medium">Data Backup & Restore</h2>
      </div>
      <p className="text-mini text-secondary">
        Download a complete ZIP backup of your accounts, investments, transactions, bills, recurring series, and category rules — or restore it on a fresh FinSure server. Passwords and OAuth tokens are never included.
      </p>
      <div className="flex flex-wrap gap-2">
        <a
          href={finosApi.exportBackupZipUrl()}
          download
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium bg-container-inset hover:bg-container-inset-hover transition-colors"
        >
          <Download className="w-4 h-4" />
          Download ZIP backup
        </a>
        <Button
          variant="secondary"
          size="sm"
          disabled={importing}
          onClick={() => inputRef.current?.click()}
          className="flex items-center gap-1.5"
        >
          <Upload className="w-4 h-4" />
          {importing ? "Restoring…" : "Restore from ZIP"}
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept=".zip,application/zip"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleImport(f);
          }}
        />
      </div>
    </Card>
  );
}
