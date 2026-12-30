import { X } from "lucide-react";
import { displayMerchant, effectiveCategory } from "@/api/adapters";
import type { TransactionRead } from "@/api/types";
import { BrandAvatar, Card } from "@/components/ds/Card";
import { CategorySelect } from "@/components/ds/CategorySelect";
import { TxnAmount } from "@/components/ds/TxnAmount";
import { TxnExtrasPanel } from "@/components/TxnExtrasPanel";
import { formatDate, toNumber } from "@/lib/format";
import { cn } from "@/lib/cn";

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
}) {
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
        <button
          type="button"
          disabled={notesPending}
          onClick={onSaveNotes}
          className="px-2.5 py-1.5 rounded-lg bg-primary text-inverse text-xs font-medium hover:opacity-90 disabled:opacity-50"
        >
          {notesPending ? "Saving..." : "Save note"}
        </button>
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
        <div className="space-y-1">
          <span className="text-secondary">Raw Description</span>
          <div className="p-2.5 rounded-lg bg-container-inset font-mono text-mini break-all">
            {txn.description_raw}
          </div>
        </div>
        {txn.source === "manual" && (
          <div className="pt-3 border-t border-divider">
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
