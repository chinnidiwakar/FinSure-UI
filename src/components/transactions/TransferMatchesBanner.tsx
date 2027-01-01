import { useState } from "react";
import { ArrowLeftRight, ChevronDown, ChevronUp } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { finosApi } from "@/api/client";
import type { TransferLeg, TransferMatchRead } from "@/api/types";
import { Card } from "@/components/ds/Card";
import { Badge } from "@/components/ds/Badge";
import { Button } from "@/components/ds/Button";
import { TxnAmount } from "@/components/ds/TxnAmount";
import { useToast } from "@/components/ds/Toast";

export const TRANSFER_KIND_LABELS: Record<string, string> = {
  funds_movement: "Own-account transfer",
  cc_payment: "Credit card payment",
  investment_contribution: "Investment contribution",
  loan_payment: "Loan payment",
};

export function transferMatchKey(m: Pick<TransferMatchRead, "debit" | "credit">): string {
  return `${m.debit.id}:${m.credit.id}`;
}

function legTitle(leg: TransferLeg): string {
  return leg.merchant_clean || leg.description_raw || "Transaction";
}

function TransferLegCard({ leg, label }: { leg: TransferLeg; label: string }) {
  const showSign = Number(leg.amount) > 0;
  return (
    <div className="p-3 rounded-xl bg-container-inset border border-divider space-y-1 min-w-0">
      <div className="text-mini text-secondary">
        {label} · {leg.txn_date}
      </div>
      <p className="text-sm font-medium truncate">{legTitle(leg)}</p>
      <p className="text-xs text-secondary truncate">{leg.account_label}</p>
      <div className="text-sm font-semibold tabular-nums" data-privacy>
        <TxnAmount amount={leg.amount} showSign={showSign} />
      </div>
    </div>
  );
}

export function TransferMatchesBanner() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [kinds, setKinds] = useState<Record<string, string>>({});

  const { data: matches = [] } = useQuery({
    queryKey: ["transfer-matches"],
    queryFn: () => finosApi.transferMatches(50),
  });

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ["transfer-matches"] });
    qc.invalidateQueries({ queryKey: ["transactions"] });
    qc.invalidateQueries({ queryKey: ["transaction-duplicates"] });
    qc.invalidateQueries({ queryKey: ["spend"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
    qc.invalidateQueries({ queryKey: ["reconciliation"] });
  };

  const confirmMut = useMutation({
    mutationFn: (p: { debitId: string; creditId: string; kind: string }) =>
      finosApi.confirmTransferMatch(p.debitId, p.creditId, p.kind),
    onSuccess: () => {
      invalidateAll();
      toast("Transfer linked", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed to link transfer", "error"),
  });

  const rejectMut = useMutation({
    mutationFn: (p: { a: string; b: string }) => finosApi.rejectTransferMatch(p.a, p.b),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["transfer-matches"] });
      toast("Not a transfer — suggestion dismissed", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed to dismiss", "error"),
  });

  if (matches.length === 0) return null;

  const busy = confirmMut.isPending || rejectMut.isPending;

  return (
    <Card className="p-4 space-y-3 border-info/30 bg-info/5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-3 text-left"
      >
        <div className="flex items-center gap-2">
          <ArrowLeftRight className="w-4 h-4 text-info" />
          <span className="text-sm font-medium">
            {matches.length} possible transfer{matches.length === 1 ? "" : "s"} to confirm
          </span>
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 text-secondary" />
        ) : (
          <ChevronDown className="w-4 h-4 text-secondary" />
        )}
      </button>

      {open && (
        <div className="space-y-3 pt-1">
          {matches.map((m) => {
            const key = transferMatchKey(m);
            const selectedKind = kinds[key] ?? m.suggested_kind;
            return (
              <div key={key} className="p-3 rounded-xl bg-container border border-divider space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-mini flex-wrap">
                  <span className="text-secondary">{m.reason}</span>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        m.confidence === "high"
                          ? "success"
                          : m.confidence === "medium"
                            ? "warning"
                            : "neutral"
                      }
                      className="text-micro py-0"
                    >
                      {m.confidence}
                    </Badge>
                    <label className="flex items-center gap-1.5 text-mini text-secondary">
                      <span className="sr-only">Transfer kind</span>
                      <select
                        value={selectedKind}
                        disabled={busy}
                        onChange={(e) =>
                          setKinds((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                        className="rounded-lg bg-container-inset border border-border-secondary px-2 py-1 text-mini"
                      >
                        {Object.entries(TRANSFER_KIND_LABELS).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  <TransferLegCard leg={m.debit} label="Outflow" />
                  <TransferLegCard leg={m.credit} label="Inflow" />
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => rejectMut.mutate({ a: m.debit.id, b: m.credit.id })}
                    className="text-mini text-secondary hover:text-primary finos-link"
                  >
                    Not a transfer
                  </button>
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      confirmMut.mutate({
                        debitId: m.debit.id,
                        creditId: m.credit.id,
                        kind: selectedKind,
                      })
                    }
                  >
                    Confirm transfer
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
