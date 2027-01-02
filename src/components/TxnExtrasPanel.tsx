import { useRef, useState } from "react";
import { Download, Paperclip, Plus, Scissors, Tag, Trash2, Upload } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { finosApi } from "@/api/client";
import type { TransactionRead } from "@/api/types";
import { Button } from "@/components/ds/Button";
import { TagChip } from "@/components/ds/TagChip";
import { useToast } from "@/components/ds/Toast";
import { cn } from "@/lib/cn";
import { toNumber } from "@/lib/format";
import { TAG_COLOR_OPTIONS } from "@/lib/tagColor";

export function TxnExtrasPanel({ txn }: { txn: TransactionRead }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  // #3 Tags
  const [newTagName, setNewTagName] = useState("");
  const [newTagColor, setNewTagColor] = useState<string | null>(TAG_COLOR_OPTIONS[0].hex);
  const { data: allTags = [] } = useQuery({ queryKey: ["tags"], queryFn: finosApi.tags });
  const { data: txnTags = [] } = useQuery({
    queryKey: ["txn-tags", txn.id],
    queryFn: () => finosApi.transactionTags(txn.id),
  });

  const createTagMut = useMutation({
    mutationFn: () => finosApi.createTag({ name: newTagName, color: newTagColor }),
    onSuccess: async (created) => {
      setNewTagName("");
      qc.invalidateQueries({ queryKey: ["tags"] });
      const nextIds = Array.from(new Set([...txnTags.map((t) => t.id), created.id]));
      await finosApi.setTransactionTags(txn.id, nextIds);
      qc.invalidateQueries({ queryKey: ["txn-tags", txn.id] });
      qc.invalidateQueries({ queryKey: ["transactions"] });
      toast(`Tagged #${created.name}`, "success");
    },
    onError: (err: Error) => toast(err.message || "Failed to add tag", "error"),
  });

  const toggleTagMut = useMutation({
    mutationFn: (tagId: string) => {
      const exists = txnTags.some((t) => t.id === tagId);
      const nextIds = exists
        ? txnTags.filter((t) => t.id !== tagId).map((t) => t.id)
        : [...txnTags.map((t) => t.id), tagId];
      return finosApi.setTransactionTags(txn.id, nextIds);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["txn-tags", txn.id] });
      qc.invalidateQueries({ queryKey: ["transactions"] });
    },
  });

  // #4 Splits
  const totalAmt = Math.abs(toNumber(txn.amount));
  const { data: existingSplits = [] } = useQuery({
    queryKey: ["txn-splits", txn.id],
    queryFn: () => finosApi.transactionSplits(txn.id),
  });
  const [editingSplits, setEditingSplits] = useState(false);
  const [splitRows, setSplitRows] = useState<Array<{ amount: string; category: string }>>([
    { amount: (totalAmt / 2).toFixed(2), category: txn.user_category || txn.category || "Shopping" },
    { amount: (totalAmt / 2).toFixed(2), category: "Groceries" },
  ]);

  const saveSplitsMut = useMutation({
    mutationFn: () =>
      finosApi.replaceTransactionSplits(
        txn.id,
        splitRows.map((r) => ({ amount: Number(r.amount), category: r.category.trim() }))
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["txn-splits", txn.id] });
      setEditingSplits(false);
      toast("Transaction split saved", "success");
    },
    onError: (err: Error) => toast(err.message || "Split amounts must match total", "error"),
  });

  const clearSplitsMut = useMutation({
    mutationFn: () => finosApi.clearTransactionSplits(txn.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["txn-splits", txn.id] });
      toast("Splits cleared", "success");
    },
  });

  // #5 Attachments
  const { data: attachments = [] } = useQuery({
    queryKey: ["txn-attachments", txn.id],
    queryFn: () => finosApi.transactionAttachments(txn.id),
  });
  const uploadMut = useMutation({
    mutationFn: (file: File) => finosApi.uploadTransactionAttachment(txn.id, file),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["txn-attachments", txn.id] });
      toast("Receipt attached", "success");
    },
    onError: (err: Error) => toast(err.message || "Upload failed", "error"),
  });
  const delAttMut = useMutation({
    mutationFn: (attId: string) => finosApi.deleteTransactionAttachment(txn.id, attId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["txn-attachments", txn.id] }),
  });

  return (
    <div className="space-y-4 pt-3 border-t border-divider">
      {/* Tags */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-mini font-medium text-secondary">
          <Tag className="w-3.5 h-3.5" />
          Tags
        </div>
        <div className="flex flex-wrap gap-1.5">
          {allTags.map((t) => {
            const active = txnTags.some((x) => x.id === t.id);
            return (
              <TagChip
                key={t.id}
                name={t.name}
                color={t.color}
                active={active}
                interactive
                onClick={() => toggleTagMut.mutate(t.id)}
              />
            );
          })}
        </div>
        {txnTags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {txnTags.map((t) => (
              <TagChip
                key={`selected-${t.id}`}
                name={t.name}
                color={t.color}
                active
                interactive
                onRemove={() => toggleTagMut.mutate(t.id)}
                title="Click × to remove · rename in Settings → Categories → Tags"
              />
            ))}
          </div>
        )}
        <div className="flex gap-1.5 items-center">
          <input
            value={newTagName}
            onChange={(e) => setNewTagName(e.target.value)}
            placeholder="New tag (e.g. trip, reimbursable)"
            className="flex-1 px-2.5 py-1 rounded-lg text-xs bg-container-inset border border-divider"
          />
          <div className="flex items-center gap-1">
            <button
              type="button"
              title="No colour"
              onClick={() => setNewTagColor(null)}
              className={cn(
                "w-4 h-4 rounded-full border border-divider bg-container-inset",
                !newTagColor && "ring-2 ring-primary/50"
              )}
            />
            {TAG_COLOR_OPTIONS.map((c) => (
              <button
                key={c.hex}
                type="button"
                title={c.name}
                onClick={() => setNewTagColor(c.hex)}
                className={cn(
                  "w-4 h-4 rounded-full border border-transparent",
                  newTagColor === c.hex && "ring-2 ring-primary/60"
                )}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
          <Button
            size="sm"
            variant="secondary"
            disabled={!newTagName.trim() || createTagMut.isPending}
            onClick={() => createTagMut.mutate()}
          >
            <Plus className="w-3 h-3 mr-1" />
            Add
          </Button>
        </div>
      </div>

      {/* Splits */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-mini font-medium text-secondary">
            <Scissors className="w-3.5 h-3.5" />
            Split Categories
          </div>
          <div className="flex items-center gap-2">
            {existingSplits.length > 0 && !editingSplits && (
              <button
                type="button"
                onClick={() => clearSplitsMut.mutate()}
                className="text-micro text-destructive finos-link"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (!editingSplits) {
                  setSplitRows(
                    existingSplits.length > 0
                      ? existingSplits.map((s) => ({
                          amount: String(s.amount),
                          category: s.category,
                        }))
                      : [
                          {
                            amount: (totalAmt / 2).toFixed(2),
                            category: txn.user_category || txn.category || "Shopping",
                          },
                          { amount: (totalAmt / 2).toFixed(2), category: "Groceries" },
                        ]
                  );
                }
                setEditingSplits((v) => !v);
              }}
              className="text-micro text-primary finos-link"
            >
              {editingSplits ? "Cancel" : existingSplits.length > 0 ? "Edit" : "Split"}
            </button>
          </div>
        </div>
        {!editingSplits && existingSplits.length > 0 && (
          <div className="space-y-1 text-xs">
            {existingSplits.map((s) => (
              <div key={s.id} className="flex justify-between px-2.5 py-1 rounded-lg bg-container-inset">
                <span>{s.category}</span>
                <span className="tabular-nums">₹{Number(s.amount).toFixed(2)}</span>
              </div>
            ))}
          </div>
        )}
        {editingSplits && (
          <div className="space-y-2 p-2.5 rounded-xl bg-container-inset border border-divider">
            {splitRows.map((row, idx) => (
              <div key={idx} className="flex gap-1.5">
                <input
                  value={row.category}
                  onChange={(e) => {
                    const next = [...splitRows];
                    next[idx] = { ...next[idx], category: e.target.value };
                    setSplitRows(next);
                  }}
                  placeholder="Category"
                  className="flex-1 px-2 py-1 rounded-lg text-xs bg-container border border-divider"
                />
                <input
                  type="number"
                  value={row.amount}
                  onChange={(e) => {
                    const next = [...splitRows];
                    next[idx] = { ...next[idx], amount: e.target.value };
                    setSplitRows(next);
                  }}
                  className="w-24 px-2 py-1 rounded-lg text-xs bg-container border border-divider tabular-nums"
                />
              </div>
            ))}
            <div className="flex justify-between items-center pt-1">
              <button
                type="button"
                onClick={() => setSplitRows([...splitRows, { amount: "0", category: "Other" }])}
                className="text-micro text-secondary hover:text-primary"
              >
                + Add row
              </button>
              <Button size="sm" disabled={saveSplitsMut.isPending} onClick={() => saveSplitsMut.mutate()}>
                Save split (<span data-privacy>₹{totalAmt.toFixed(2)}</span>)
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Attachments */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-mini font-medium text-secondary">
            <Paperclip className="w-3.5 h-3.5" />
            Receipts &amp; Attachments
          </div>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploadMut.isPending}
            className="inline-flex items-center gap-1 text-micro text-primary finos-link"
          >
            <Upload className="w-3 h-3" />
            {uploadMut.isPending ? "Uploading…" : "Attach file"}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp,.txt"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) uploadMut.mutate(f);
              if (fileRef.current) fileRef.current.value = "";
            }}
          />
        </div>
        {attachments.length > 0 && (
          <div className="space-y-1">
            {attachments.map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-container-inset text-xs">
                <a
                  href={finosApi.attachmentDownloadUrl(txn.id, a.id)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 truncate finos-link"
                >
                  <Download className="w-3 h-3 shrink-0" />
                  <span className="truncate">{a.filename}</span>
                </a>
                <button
                  type="button"
                  onClick={() => delAttMut.mutate(a.id)}
                  className="text-secondary hover:text-destructive shrink-0"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
