import { useEffect, useState, useSyncExternalStore } from "react";
import { Plus, Pencil, Wallet, Trash2, RefreshCw, X } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { finosApi } from "@/api/client";
import type { HoldingRead, ReconcileResult } from "@/api/types";
import { Modal } from "@/components/ds/Modal";
import { Input, Label } from "@/components/ds/Field";
import { useToast } from "@/components/ds/Toast";
import { HoldingForm } from "./HoldingForm";
import { INSTITUTION_TYPES, type HoldingPayload } from "./holdingModel";

function useInvalidateHoldings() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["holdings"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
    qc.invalidateQueries({ queryKey: ["investments"] });
  };
}

export function AddHoldingButton({
  lockedType,
  label = "Add account",
  initialNickname,
  initialInstitution,
  initialType,
  defaultOpen = false,
  onOpenChange,
}: {
  lockedType?: string;
  label?: string;
  initialNickname?: string;
  initialInstitution?: string;
  initialType?: string;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const invalidate = useInvalidateHoldings();
  const { toast } = useToast();

  useEffect(() => {
    if (defaultOpen) setOpen(true);
  }, [defaultOpen]);

  const setOpenState = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };

  const createMut = useMutation({
    mutationFn: (payload: HoldingPayload) => finosApi.createHolding(payload),
    onSuccess: () => {
      invalidate();
      toast("Account created", "success");
      setOpenState(false);
    },
    onError: (err: Error) => toast(err.message || "Could not create account", "error"),
  });

  return (
    <>
      <button
        type="button"
        onClick={() => setOpenState(true)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-primary text-inverse hover:opacity-90"
      >
        <Plus className="w-3.5 h-3.5" />
        {label}
      </button>
      <Modal
        open={open}
        onClose={() => setOpenState(false)}
        title={lockedType ? `Add ${label}` : "New Account"}
        subtitle="Track balances, metadata, and live valuations"
      >
        <HoldingForm
          lockedType={lockedType ?? initialType}
          onSubmit={async (payload) => {
            await createMut.mutateAsync({
              ...payload,
              nickname: initialNickname && !payload.nickname ? initialNickname : payload.nickname,
              institution:
                initialInstitution && !payload.institution
                  ? initialInstitution
                  : payload.institution,
            });
          }}
          onCancel={() => setOpenState(false)}
        />
      </Modal>
    </>
  );
}

export function EditHoldingButton({
  holding,
  alwaysVisible = false,
}: {
  holding: HoldingRead;
  alwaysVisible?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const invalidate = useInvalidateHoldings();
  const { toast } = useToast();

  const updateMut = useMutation({
    mutationFn: (payload: HoldingPayload) =>
      finosApi.updateHolding(holding.id, {
        nickname: payload.nickname,
        institution: INSTITUTION_TYPES.has(payload.holding_type)
          ? payload.institution
          : (holding.institution ?? null),
        // Preserve metadata fields the edit form doesn't surface (gold purchase
        // lots, NPS nav/asset_class, broker data, etc.).
        metadata: { ...(holding.metadata ?? {}), ...payload.metadata },
      }),
    onSuccess: () => {
      invalidate();
      toast("Account updated", "success");
      setOpen(false);
    },
    onError: (err: Error) => toast(err.message || "Could not update", "error"),
  });

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Edit account"
        className={`p-1.5 rounded-lg text-secondary hover:text-primary hover:bg-container-hover transition-colors ${
          alwaysVisible ? "" : "opacity-0 group-hover:opacity-100 focus:opacity-100"
        }`}
      >
        <Pencil className="w-3.5 h-3.5" />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Edit Account">
        <HoldingForm
          initial={holding}
          editMode
          onSubmit={async (payload) => {
            await updateMut.mutateAsync(payload);
          }}
          onCancel={() => setOpen(false)}
        />
      </Modal>
    </>
  );
}

export function DeleteHoldingButton({
  holding,
  alwaysVisible = false,
}: {
  holding: HoldingRead;
  alwaysVisible?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const invalidate = useInvalidateHoldings();
  const { toast } = useToast();

  const deleteMut = useMutation({
    mutationFn: () => finosApi.deleteHolding(holding.id),
    onSuccess: () => {
      invalidate();
      toast("Account deleted", "success");
      setOpen(false);
    },
    onError: (err: Error) => toast(err.message || "Could not delete", "error"),
  });

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Delete account"
        className={`p-1.5 rounded-lg text-secondary hover:text-destructive hover:bg-destructive/10 transition-colors ${
          alwaysVisible ? "" : "opacity-0 group-hover:opacity-100 focus:opacity-100"
        }`}
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Delete account?" size="sm">
        <p className="text-xs text-secondary leading-relaxed">
          This removes <strong className="text-primary">{holding.nickname}</strong> and its
          valuation history. Imported transactions stay but become account-less. This
          can&apos;t be undone.
        </p>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="px-3 py-1.5 rounded-lg text-xs font-medium text-secondary hover:text-primary"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleteMut.isPending}
            onClick={() => deleteMut.mutate()}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-destructive text-inverse hover:opacity-90 disabled:opacity-50"
          >
            {deleteMut.isPending ? "Deleting..." : "Delete"}
          </button>
        </div>
      </Modal>
    </>
  );
}

export function UpdateBalanceButton({
  holding,
  alwaysVisible = false,
}: {
  holding: HoldingRead;
  alwaysVisible?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [asOf, setAsOf] = useState("");
  const invalidate = useInvalidateHoldings();
  const { toast } = useToast();

  const mut = useMutation({
    mutationFn: () => finosApi.addValuation(holding.id, value, asOf || undefined),
    onSuccess: () => {
      invalidate();
      toast("Balance updated", "success");
      setOpen(false);
      setValue("");
      setAsOf("");
    },
    onError: (err: Error) => toast(err.message || "Could not update balance", "error"),
  });

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Update balance"
        className={`p-1.5 rounded-lg text-secondary hover:text-primary hover:bg-container-hover transition-colors ${
          alwaysVisible ? "" : "opacity-0 group-hover:opacity-100 focus:opacity-100"
        }`}
      >
        <Wallet className="w-3.5 h-3.5" />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Update balance" size="sm">
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>New balance (₹)</Label>
            <Input
              type="number"
              step="0.01"
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="e.g. 152340.50"
            />
          </div>
          <div className="space-y-1.5">
            <Label>As of (optional — defaults to today)</Label>
            <Input type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} />
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="px-3 py-1.5 rounded-lg text-xs font-medium text-secondary hover:text-primary"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!value || mut.isPending}
            onClick={() => mut.mutate()}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-primary text-inverse hover:opacity-90 disabled:opacity-50"
          >
            {mut.isPending ? "Saving..." : "Save balance"}
          </button>
        </div>
      </Modal>
    </>
  );
}

interface ReconcileJobState {
  running: boolean;
  progress: ReconcileResult | null;
  result: ReconcileResult | null;
  error: string | null;
}

let reconcileJobState: ReconcileJobState = {
  running: false,
  progress: null,
  result: null,
  error: null,
};

const reconcileListeners = new Set<() => void>();

function emitReconcile() {
  for (const listener of reconcileListeners) listener();
}

function subscribeReconcile(listener: () => void) {
  reconcileListeners.add(listener);
  return () => {
    reconcileListeners.delete(listener);
  };
}

function getReconcileSnapshot() {
  return reconcileJobState;
}

function dismissReconcileStatus() {
  reconcileJobState = {
    ...reconcileJobState,
    result: null,
    error: null,
  };
  emitReconcile();
}

async function runReconcileJob(
  onSuccess: (res: ReconcileResult) => void,
  onError: (err: Error) => void
) {
  if (reconcileJobState.running) return;
  reconcileJobState = {
    running: true,
    progress: null,
    result: null,
    error: null,
  };
  emitReconcile();

  try {
    const details = new Set<string>();
    const agg: ReconcileResult = {
      recovered: 0,
      still_skipped: 0,
      errors: 0,
      remaining: 0,
      sms_recovered: 0,
      sms_still_skipped: 0,
      sms_errors: 0,
      error_details: [],
    };
    let offset = 0;
    let hasMore = true;
    while (hasMore) {
      const res = await finosApi.reconcileIngest({
        limit: 25,
        offset,
        include_sms: offset === 0,
      });
      agg.recovered += res.recovered;
      agg.still_skipped += res.still_skipped;
      agg.errors += res.errors;
      agg.sms_recovered = (agg.sms_recovered ?? 0) + (res.sms_recovered ?? 0);
      if (offset === 0) {
        agg.sms_still_skipped = res.sms_still_skipped ?? 0;
        agg.sms_errors = res.sms_errors ?? 0;
      }
      agg.remaining = res.remaining ?? 0;
      for (const d of res.error_details ?? []) {
        if (details.size < 5) details.add(d);
      }
      agg.error_details = Array.from(details);
      reconcileJobState = {
        ...reconcileJobState,
        progress: { ...agg },
      };
      emitReconcile();
      const advanced = res.recovered + res.still_skipped + res.errors;
      offset += advanced;
      hasMore = (res.remaining ?? 0) > 0 && advanced > 0;
    }
    reconcileJobState = {
      running: false,
      progress: null,
      result: agg,
      error: null,
    };
    emitReconcile();
    onSuccess(agg);
  } catch (err) {
    const e = err instanceof Error ? err : new Error("Reconcile failed");
    reconcileJobState = {
      running: false,
      progress: null,
      result: null,
      error: e.message || "Reconcile failed",
    };
    emitReconcile();
    onError(e);
  }
}

export function ReconcileButton({ label = "Reconcile" }: { label?: string } = {}) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { running, progress, result, error } = useSyncExternalStore(
    subscribeReconcile,
    getReconcileSnapshot,
    getReconcileSnapshot
  );

  function handleClick() {
    void runReconcileJob(
      (res) => {
        qc.invalidateQueries({ queryKey: ["holdings"] });
        qc.invalidateQueries({ queryKey: ["dashboard"] });
        qc.invalidateQueries({ queryKey: ["investments"] });
        qc.invalidateQueries({ queryKey: ["transactions"] });
        qc.invalidateQueries({ queryKey: ["ingest"] });
        toast(
          res.errors > 0
            ? `Reconciled: ${res.recovered} recovered, ${res.still_skipped} skipped, ${res.errors} error(s)${res.error_details?.[0] ? ` — ${res.error_details[0]}` : ""}`
            : `Reconciled: ${res.recovered} recovered (${res.sms_recovered ?? 0} SMS), ${res.still_skipped} still skipped`,
          res.errors > 0 ? "error" : "success"
        );
      },
      (err) => toast(err.message || "Reconcile failed", "error")
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={running}
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-container shadow-border-xs text-primary hover:bg-container-hover disabled:opacity-50"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${running ? "animate-spin" : ""}`} />
        {running
          ? `Reconciling…${
              progress
                ? ` (${progress.recovered} recovered${progress.remaining ? `, ${progress.remaining} left` : ""})`
                : ""
            }`
          : label}
      </button>
      {result && (
        <div className="flex flex-col items-end gap-0.5 text-right max-w-md">
          <div className="flex items-center gap-1.5 text-[11px] text-secondary">
            <span>
              Recovered {result.recovered} ({result.sms_recovered ?? 0} SMS), still skipped{" "}
              {result.still_skipped}
              {result.errors > 0
                ? `, ${result.errors} error${result.errors === 1 ? "" : "s"}`
                : ""}
            </span>
            <button
              type="button"
              onClick={dismissReconcileStatus}
              className="text-secondary hover:text-primary"
              aria-label="Dismiss reconcile summary"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
          {result.errors > 0 && result.error_details && result.error_details.length > 0 && (
            <ul className="text-[11px] text-destructive space-y-0.5 max-w-md">
              {result.error_details.map((d, i) => (
                <li key={i} className="truncate" title={d}>
                  {d}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-1.5 text-[11px] text-destructive">
          <span>{error}</span>
          <button
            type="button"
            onClick={dismissReconcileStatus}
            className="text-destructive/80 hover:text-destructive"
            aria-label="Dismiss reconcile error"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}
    </div>
  );
}
