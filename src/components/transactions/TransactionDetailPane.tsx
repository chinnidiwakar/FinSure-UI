import { useState } from "react";
import { X } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { displayMerchant, effectiveCategory } from "@/api/adapters";
import { finosApi } from "@/api/client";
import type { TransactionRead } from "@/api/types";
import { BrandAvatar, Card } from "@/components/ds/Card";
import { CategorySelect } from "@/components/ds/CategorySelect";
import { TxnAmount } from "@/components/ds/TxnAmount";
import { TxnExtrasPanel } from "@/components/TxnExtrasPanel";
import { Button } from "@/components/ds/Button";
import { Input, Select } from "@/components/ds/Field";
import { useToast } from "@/components/ds/Toast";
import { formatDate, toNumber } from "@/lib/format";
import { cn } from "@/lib/cn";

function ManualEditForm({ txn }: { txn: TransactionRead }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [txnDate, setTxnDate] = useState(txn.txn_date);
  const [amount, setAmount] = useState(String(Math.abs(toNumber(txn.amount))));
  const [direction, setDirection] = useState<"debit" | "credit">(
    toNumber(txn.amount) < 0 ? "debit" : "credit"
  );
  const [description, setDescription] = useState(txn.description_raw);
  const [merchant, setMerchant] = useState(txn.merchant_clean ?? "");
  const [notes, setNotes] = useState(txn.notes ?? "");
  const [feeAmount, setFeeAmount] = useState(txn.fee_amount ?? "");
  const [fxRate, setFxRate] = useState(txn.fx_rate ?? "");

  const suggestionsQuery = useQuery({
    queryKey: ["name-suggestions", merchant, txn.account_id],
    queryFn: () => finosApi.nameSuggestions(merchant, txn.account_id),
    enabled: merchant.trim().length >= 2,
    staleTime: 60_000,
  });

  const saveMut = useMutation({
    mutationFn: () => {
      const mag = Number(amount);
      if (!Number.isFinite(mag) || mag <= 0) throw new Error("Enter a valid amount");
      if (!description.trim()) throw new Error("Description is required");
      return finosApi.updateTransaction(txn.id, {
        txn_date: txnDate,
        amount: mag,
        direction,
        description: description.trim(),
        merchant: merchant.trim() || null,
        notes: notes.trim() || null,
        fee_amount: feeAmount.trim() ? Number(feeAmount) : null,
        fx_rate: fxRate.trim() ? Number(fxRate) : null,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["transactions"] });
      toast("Transaction updated", "success");
    },
    onError: (err: Error) => toast(err.message || "Could not update transaction", "error"),
  });

  return (
    <form
      className="space-y-2 rounded-xl border border-divider p-3 bg-container-inset"
      onSubmit={(e) => {
        e.preventDefault();
        saveMut.mutate();
      }}
    >
      <div className="grid grid-cols-2 gap-2">
        <Input type="date" value={txnDate} onChange={(e) => setTxnDate(e.target.value)} />
        <Input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount" inputMode="decimal" />
      </div>
      <Select value={direction} onChange={(e) => setDirection(e.target.value as "debit" | "credit")}>
        <option value="debit">Expense / debit</option>
        <option value="credit">Income / credit</option>
      </Select>
      <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" />
      <div>
        <Input
          value={merchant}
          onChange={(e) => setMerchant(e.target.value)}
          placeholder="Clean merchant"
          list={`merchant-suggestions-${txn.id}`}
        />
        <datalist id={`merchant-suggestions-${txn.id}`}>
          {(suggestionsQuery.data ?? []).map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </div>
      <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes" />
      <div className="grid grid-cols-2 gap-2">
        <Input value={feeAmount} onChange={(e) => setFeeAmount(e.target.value)} placeholder="Transfer fee" inputMode="decimal" />
        <Input value={fxRate} onChange={(e) => setFxRate(e.target.value)} placeholder="FX rate" inputMode="decimal" />
      </div>
      <Button type="submit" size="sm" disabled={saveMut.isPending}>
        {saveMut.isPending ? "Saving…" : "Save transaction"}
      </Button>
    </form>
  );
}

export function TransactionDetailBody({
  txn,
  categories,
  counterparties,
  accountName,
  notesDraft,
  onNotesDraftChange,
  onCategoryChange,
  onNatureChange,
  onSaveNotes,
  notesPending,
  onDelete,
  deletePending,
  transferCandidates = [],
  onLinkTransfer,
  onUnlinkTransfer,
  linkPending,
}: {
  txn: TransactionRead;
  categories: string[];
  counterparties: { id: string; name: string }[];
  accountName: string;
  notesDraft: string;
  onNotesDraftChange: (value: string) => void;
  onCategoryChange: (category: string) => void;
  onNatureChange: (payload: {
    nature: string | null;
    counterparty_id: string | null;
  }) => void;
  onSaveNotes: () => void;
  notesPending: boolean;
  onDelete: () => void;
  deletePending: boolean;
  transferCandidates?: TransactionRead[];
  onLinkTransfer?: (counterTxnId: string) => void;
  onUnlinkTransfer?: () => void;
  linkPending?: boolean;
}) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [editingManual, setEditingManual] = useState(false);
  const reconciledMut = useMutation({
    mutationFn: (reconciled: boolean) => finosApi.setTransactionReconciled(txn.id, reconciled),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["transactions"] }),
    onError: (err: Error) => toast(err.message || "Could not update reconciled state", "error"),
  });
  const recurringMut = useMutation({
    mutationFn: (action: "mark" | "unmark") =>
      action === "mark"
        ? finosApi.markTransactionRecurring(txn.id)
        : finosApi.unmarkTransactionRecurring(txn.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["recurring"] });
    },
    onError: (err: Error) => toast(err.message || "Could not update recurring state", "error"),
  });
  return (
    <div className="space-y-4">
      <div className="p-4 rounded-xl bg-container-inset border border-border-subdued flex items-center justify-between">
        <span className="text-xs text-secondary">Amount</span>
        <span
          className={cn(
            "text-2xl font-semibold tabular-nums",
            toNumber(txn.amount) > 0 ? "text-success" : "text-destructive"
          )}
          data-privacy
        >
          <TxnAmount
            amount={txn.amount}
            fxCurrency={txn.fx_currency}
            fxAmount={txn.fx_amount}
            fxInrAmount={txn.fx_inr_amount}
            showSign={toNumber(txn.amount) > 0}
            className="text-2xl font-semibold tabular-nums"
          />
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-mini">
        <label className="inline-flex items-center gap-1.5 text-secondary">
          <input
            type="checkbox"
            checked={!!txn.reconciled_at}
            disabled={reconciledMut.isPending}
            onChange={(e) => reconciledMut.mutate(e.target.checked)}
          />
          Reconciled
        </label>
        {txn.recurring_series_id ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-divider px-2 py-0.5">
            <span className="text-secondary">Recurring</span>
            <button
              type="button"
              disabled={recurringMut.isPending}
              onClick={() => recurringMut.mutate("unmark")}
              className="text-mini text-secondary hover:text-destructive"
            >
              Unlink
            </button>
          </span>
        ) : (
          <button
            type="button"
            disabled={recurringMut.isPending}
            onClick={() => recurringMut.mutate("mark")}
            className="text-mini text-secondary hover:text-primary rounded-full border border-divider px-2 py-0.5"
          >
            Mark as recurring
          </button>
        )}
        {(txn.locked_fields?.length ?? 0) > 0 && (
          <span className="text-micro text-subdued" title="Fields you edited — sync merges preserve them">
            Edited: {txn.locked_fields!.join(", ")}
          </span>
        )}
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-medium text-secondary">Category</label>
        <CategorySelect
          variant="field"
          value={effectiveCategory(txn)}
          options={categories}
          onChange={onCategoryChange}
          className="w-full"
        />
      </div>

      <div className="space-y-2 p-3 rounded-xl bg-container-inset border border-border-subdued">
        <label className="text-xs font-medium text-secondary block">
          Money Nature (&ldquo;Not my money&rdquo;)
        </label>
        <select
          value={txn.nature ?? ""}
          onChange={(e) => {
            const nextNature = e.target.value || null;
            onNatureChange({
              nature: nextNature,
              counterparty_id: nextNature ? txn.counterparty_id ?? null : null,
            });
          }}
          className="w-full rounded-lg bg-surface border border-border-secondary px-3 py-2 text-xs font-medium"
        >
          <option value="">Standard (My money)</option>
          <option value="lending">Lending (They owe me)</option>
          <option value="reimbursement">Reimbursement</option>
          <option value="custody">Custody (Held for someone)</option>
          <option value="borrowing">Borrowing (I owe them)</option>
          <option value="pass_through">Pass-through</option>
        </select>
        {txn.nature && (
          <select
            value={txn.counterparty_id ?? ""}
            onChange={(e) => {
              const cid = e.target.value || null;
              onNatureChange({
                nature: txn.nature ?? null,
                counterparty_id: cid,
              });
            }}
            className="w-full rounded-lg bg-surface border border-border-secondary px-3 py-2 text-xs"
          >
            <option value="">Select counterparty (optional)</option>
            {counterparties.map((cp) => (
              <option key={cp.id} value={cp.id}>
                {cp.name}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-medium text-secondary">Notes</label>
        <textarea
          rows={3}
          value={notesDraft}
          onChange={(e) => onNotesDraftChange(e.target.value)}
          placeholder="Add a note..."
          className="w-full rounded-lg bg-surface border border-border-secondary px-3 py-2 text-sm"
        />
        <Button disabled={notesPending} onClick={onSaveNotes}>
          {notesPending ? "Saving..." : "Save note"}
        </Button>
      </div>

      <div className="space-y-2 pt-3 border-t border-divider text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-secondary">Transfer link</span>
          {txn.transfer_pair_id ? (
            <button
              type="button"
              disabled={linkPending}
              onClick={onUnlinkTransfer}
              className="text-mini font-medium text-destructive hover:underline disabled:opacity-50"
            >
              Unlink
            </button>
          ) : (
            <span className="text-mini text-subdued">Not linked</span>
          )}
        </div>
        {!txn.transfer_pair_id && transferCandidates.length > 0 && (
          <div className="space-y-1">
            {transferCandidates.map((candidate) => (
              <button
                key={candidate.id}
                type="button"
                disabled={linkPending}
                onClick={() => onLinkTransfer?.(candidate.id)}
                className="w-full rounded-lg bg-container-inset px-2.5 py-2 text-left text-mini hover:bg-container-hover disabled:opacity-50"
              >
                Link {candidate.txn_date} · {candidate.merchant_clean || candidate.description_raw} · {candidate.amount}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-2 pt-3 border-t border-divider text-xs">
        <div className="flex justify-between">
          <span className="text-secondary">Account</span>
          <span className="font-medium">{accountName}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-secondary">Type</span>
          <span className="font-medium">{txn.txn_type}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-secondary">Source</span>
          <span className="font-medium">{txn.source}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-secondary">Confidence</span>
          <span className="font-medium">{txn.confidence}</span>
        </div>
        {txn.fee_amount && (
          <div className="flex justify-between">
            <span className="text-secondary">Transfer fee</span>
            <span className="font-medium tabular-nums" data-privacy>{txn.fee_amount}</span>
          </div>
        )}
        {txn.fx_rate && (
          <div className="flex justify-between">
            <span className="text-secondary">FX rate</span>
            <span className="font-medium tabular-nums">{txn.fx_rate}</span>
          </div>
        )}
        <div className="space-y-1">
          <span className="text-secondary">Raw Description</span>
          <div className="p-2.5 rounded-lg bg-container-inset font-mono text-mini break-all">
            {txn.description_raw}
          </div>
        </div>
        {txn.source === "manual" && (
          <div className="pt-3 border-t border-divider space-y-2">
            <Button variant="outline" size="sm" onClick={() => setEditingManual((v) => !v)}>
              {editingManual ? "Close edit" : "Edit transaction"}
            </Button>
            {editingManual && <ManualEditForm txn={txn} />}
            <button
              type="button"
              disabled={deletePending}
              onClick={onDelete}
              className="w-full px-3 py-2 rounded-lg border border-destructive/30 text-destructive text-xs font-medium hover:bg-destructive/10 disabled:opacity-50 transition-colors"
            >
              {deletePending ? "Deleting..." : "Delete manual transaction"}
            </button>
          </div>
        )}
        <TxnExtrasPanel key={txn.id} txn={txn} />
      </div>
    </div>
  );
}

export function TransactionDetailPane({
  txn,
  onClose,
  ...bodyProps
}: {
  txn: TransactionRead;
  onClose: () => void;
} & Omit<Parameters<typeof TransactionDetailBody>[0], "txn">) {
  return (
    <Card className="overflow-hidden p-0">
      <div className="flex items-center justify-between gap-3 border-b border-divider px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <BrandAvatar
            label={displayMerchant(txn)}
            category={effectiveCategory(txn)}
            size="md"
          />
          <div className="min-w-0">
            <h2 className="truncate text-sm font-medium">{displayMerchant(txn)}</h2>
            <p className="text-mini text-secondary">{formatDate(txn.txn_date)}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close details"
          className="shrink-0 rounded-lg p-1.5 text-secondary hover:text-primary"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="p-4">
        <TransactionDetailBody txn={txn} {...bodyProps} />
      </div>
    </Card>
  );
}
