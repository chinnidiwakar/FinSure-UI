import { useState } from "react";
import { ChevronDown, ChevronUp, GitMerge } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { finosApi } from "@/api/client";
import type { TransactionRead } from "@/api/types";
import { Card } from "@/components/ds/Card";
import { Badge } from "@/components/ds/Badge";
import { Button } from "@/components/ds/Button";
import { useToast } from "@/components/ds/Toast";
import { formatCurrency } from "@/lib/format";

function TxnSide({
  txn,
  suggested,
  onKeep,
  busy,
}: {
  txn: TransactionRead;
  suggested: boolean;
  onKeep: () => void;
  busy: boolean;
}) {
  return (
    <div className="p-3 rounded-xl bg-container-inset border border-divider space-y-2 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <span className="text-micro uppercase tracking-wide text-secondary">
          {txn.source}
          {txn.is_pending ? " · pending" : ""}
        </span>
        {suggested && (
          <Badge variant="success" className="text-micro py-0">
            Suggested keep
          </Badge>
        )}
      </div>
      <p className="text-sm font-medium truncate">{txn.merchant_clean || txn.description_raw}</p>
      <div className="flex items-center justify-between text-xs">
        <span className="text-secondary">{txn.txn_date}</span>
        <span className="font-semibold tabular-nums">{formatCurrency(Number(txn.amount))}</span>
      </div>
      {txn.txn_ref && (
        <p className="text-micro font-mono text-subdued truncate">Ref: {txn.txn_ref}</p>
      )}
      <Button
        variant={suggested ? "primary" : "secondary"}
        size="sm"
        disabled={busy}
        onClick={onKeep}
        className="w-full"
      >
        Keep this & merge
      </Button>
    </div>
  );
}

export function DuplicatesBanner() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  const { data: pairs = [] } = useQuery({
    queryKey: ["transaction-duplicates"],
    queryFn: () => finosApi.duplicateTransactions(50),
  });

  const mergeMut = useMutation({
    mutationFn: ({ keepId, dropId }: { keepId: string; dropId: string }) =>
      finosApi.mergeDuplicateTransaction(keepId, dropId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["transaction-duplicates"] });
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast("Merged duplicate — metadata & references preserved", "success");
    },
    onError: (err: Error) => toast(err.message || "Merge failed", "error"),
  });

  const dismissMut = useMutation({
    mutationFn: ({ a, b }: { a: string; b: string }) => finosApi.dismissDuplicatePair(a, b),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["transaction-duplicates"] });
      toast("Marked as separate transactions", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed to dismiss", "error"),
  });

  if (pairs.length === 0) return null;

  const busy = mergeMut.isPending || dismissMut.isPending;

  return (
    <Card className="p-4 space-y-3 border-warning/30 bg-warning/5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-3 text-left"
      >
        <div className="flex items-center gap-2">
          <GitMerge className="w-4 h-4 text-warning" />
          <span className="text-sm font-medium">
            {pairs.length} possible duplicate{pairs.length === 1 ? "" : "s"} to review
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
          {pairs.map((p) => (
            <div key={p.id} className="p-3 rounded-xl bg-container border border-divider space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-mini">
                <span className="text-secondary">{p.reason}</span>
                <div className="flex items-center gap-2">
                  <Badge variant={p.confidence === "high" ? "warning" : "neutral"} className="text-micro py-0">
                    {p.confidence}
                  </Badge>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => dismissMut.mutate({ a: p.keep.id, b: p.drop.id })}
                    className="text-mini text-secondary hover:text-primary underline-offset-2 hover:underline"
                  >
                    Keep both
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <TxnSide
                  txn={p.keep}
                  suggested
                  busy={busy}
                  onKeep={() => mergeMut.mutate({ keepId: p.keep.id, dropId: p.drop.id })}
                />
                <TxnSide
                  txn={p.drop}
                  suggested={false}
                  busy={busy}
                  onKeep={() => mergeMut.mutate({ keepId: p.drop.id, dropId: p.keep.id })}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
