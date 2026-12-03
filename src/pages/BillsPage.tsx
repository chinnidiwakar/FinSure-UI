import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, RefreshCw, Plus, X } from "lucide-react";
import { finosApi } from "@/api/client";
import { Card, InsetWell, InsetCard } from "@/components/ds/Card";
import { SegmentedTabs } from "@/components/ds/Tabs";
import { Badge } from "@/components/ds/Badge";
import { formatCurrency, formatDate } from "@/lib/format";

export function BillsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"bills" | "recurring">("bills");
  const [showNew, setShowNew] = useState(false);

  const [biller, setBiller] = useState("");
  const [kind, setKind] = useState("utility");
  const [amountDue, setAmountDue] = useState("");
  const [dueDate, setDueDate] = useState("");

  const { data: bills = [], isLoading: loadingBills } = useQuery({
    queryKey: ["bills"],
    queryFn: () => finosApi.bills(),
  });

  const { data: recurringData, isLoading: loadingRecurring } = useQuery({
    queryKey: ["recurring"],
    queryFn: finosApi.recurring,
  });

  const billStatusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "paid" | "dismissed" }) =>
      finosApi.updateBillStatus(id, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["bills"] }),
  });

  const createBillMut = useMutation({
    mutationFn: () =>
      finosApi.createBill({ biller, kind, amount_due: amountDue, due_date: dueDate }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bills"] });
      setShowNew(false);
      setBiller("");
      setAmountDue("");
      setDueDate("");
    },
  });

  const syncRecurringMut = useMutation({
    mutationFn: () => finosApi.recurringSync(true),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["recurring"] }),
  });

  const recurringMut = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: "active" | "confirmed" | "rejected" | "dismissed";
    }) => finosApi.updateRecurringStatus(id, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["recurring"] }),
  });

  const openBills = bills.filter((b) => b.status === "open");
  const closedBills = bills.filter((b) => b.status !== "open");

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!biller || !amountDue || !dueDate) return;
    createBillMut.mutate();
  };

  return (
    <div className="space-y-6 finos-page-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium tracking-tight">Bills & Recurring</h1>
          <p className="text-sm text-secondary">
            Track upcoming bills, credit card dues, and detected subscriptions
          </p>
        </div>

        <div className="flex items-center gap-2">
          <SegmentedTabs
            value={tab}
            onChange={setTab}
            items={[
              { id: "bills", label: "Bills", count: openBills.length },
              {
                id: "recurring",
                label: "Recurring",
                count: recurringData?.active.length ?? 0,
              },
            ]}
          />
          {tab === "bills" ? (
            <button
              type="button"
              onClick={() => setShowNew(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-primary text-inverse hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" />
              Add bill
            </button>
          ) : (
            <button
              type="button"
              disabled={syncRecurringMut.isPending}
              onClick={() => syncRecurringMut.mutate()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-container shadow-border-xs text-primary hover:bg-container-hover disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${syncRecurringMut.isPending ? "animate-spin" : ""}`}
              />
              Detect recurring
            </button>
          )}
        </div>
      </div>

      {tab === "bills" ? (
        <div className="space-y-4">
          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-medium">Open Bills</h2>
            {loadingBills ? (
              <div className="h-32 rounded-xl bg-container-inset animate-pulse finos-skeleton" />
            ) : openBills.length === 0 ? (
              <div className="py-8 text-center text-xs text-secondary bg-container-inset rounded-xl">
                No open bills right now.
              </div>
            ) : (
              <InsetWell className="space-y-0.5">
                {openBills.map((b) => (
                  <InsetCard
                    key={b.id}
                    className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-primary truncate">{b.biller}</span>
                        <Badge
                          variant={
                            b.display_status === "overdue"
                              ? "destructive"
                              : b.display_status === "due_soon"
                                ? "warning"
                                : "neutral"
                          }
                        >
                          {b.display_status.replace("_", " ")}
                        </Badge>
                      </div>
                      <div className="text-[11px] text-subdued mt-0.5">
                        Due {formatDate(b.due_date)} ({b.days_until_due}d) · {b.kind}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-sm font-medium tabular-nums" data-privacy>
                        {formatCurrency(b.amount_due)}
                      </span>
                      <button
                        type="button"
                        onClick={() => billStatusMut.mutate({ id: b.id, status: "paid" })}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-primary text-inverse text-[11px] font-medium hover:opacity-90"
                      >
                        <Check className="w-3 h-3" />
                        Mark paid
                      </button>
                    </div>
                  </InsetCard>
                ))}
              </InsetWell>
            )}
          </Card>

          {closedBills.length > 0 && (
            <Card className="p-5 space-y-3">
              <h2 className="text-sm font-medium text-secondary">History</h2>
              <InsetWell className="space-y-0.5">
                {closedBills.slice(0, 10).map((b) => (
                  <InsetCard
                    key={b.id}
                    className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs opacity-75"
                  >
                    <div>
                      <span className="font-medium">{b.biller}</span>
                      <span className="text-subdued ml-2">{formatDate(b.due_date, "short")}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={b.status === "paid" ? "success" : "neutral"}>
                        {b.status}
                      </Badge>
                      <span className="tabular-nums font-medium" data-privacy>
                        {formatCurrency(b.amount_due)}
                      </span>
                    </div>
                  </InsetCard>
                ))}
              </InsetWell>
            </Card>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {loadingRecurring ? (
            <div className="h-40 rounded-xl bg-container shadow-border-xs animate-pulse finos-skeleton" />
          ) : (
            <>
              {(recurringData?.candidates ?? []).length > 0 && (
                <Card className="p-5 space-y-3">
                  <h2 className="text-sm font-medium">
                    Suggested Recurring ({recurringData!.candidates.length})
                  </h2>
                  <InsetWell className="space-y-0.5">
                    {recurringData!.candidates.map((r) => (
                      <InsetCard
                        key={r.id}
                        className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-primary truncate">
                            {r.merchant_label}
                          </div>
                          <div className="text-[11px] text-subdued">
                            {r.cadence} · {r.occurrences} occurrences
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-medium tabular-nums mr-2" data-privacy>
                            {formatCurrency(r.typical_amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              recurringMut.mutate({ id: r.id, status: "confirmed" })
                            }
                            className="px-2.5 py-1 rounded-md bg-primary text-inverse text-[11px] font-medium"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              recurringMut.mutate({ id: r.id, status: "rejected" })
                            }
                            className="px-2 py-1 rounded-md text-secondary hover:text-destructive text-[11px]"
                          >
                            Dismiss
                          </button>
                        </div>
                      </InsetCard>
                    ))}
                  </InsetWell>
                </Card>
              )}

              <Card className="p-5 space-y-3">
                <h2 className="text-sm font-medium">
                  Active Subscriptions & Recurring ({recurringData?.active.length ?? 0})
                </h2>
                <InsetWell className="space-y-0.5">
                  {(recurringData?.active ?? []).length === 0 ? (
                    <div className="py-8 text-center text-xs text-secondary">
                      No active recurring series yet. Click "Detect recurring" above.
                    </div>
                  ) : (
                    recurringData!.active.map((r) => (
                      <InsetCard
                        key={r.id}
                        className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-primary truncate">
                              {r.merchant_label}
                            </span>
                            <Badge variant="neutral">{r.cadence}</Badge>
                          </div>
                          <div className="text-[11px] text-subdued mt-0.5">
                            {r.next_expected
                              ? `Next expected ${formatDate(r.next_expected, "short")}`
                              : "Active"}
                            {r.suggested_category ? ` · ${r.suggested_category}` : ""}
                          </div>
                        </div>
                        <span className="text-sm font-medium tabular-nums" data-privacy>
                          {formatCurrency(r.typical_amount)}
                        </span>
                      </InsetCard>
                    ))
                  )}
                </InsetWell>
              </Card>
            </>
          )}
        </div>
      )}

      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setShowNew(false)}
          />
          <Card className="relative z-10 w-full max-w-md p-6 space-y-4 shadow-border-md">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-medium">Add Bill</h2>
              <button
                type="button"
                onClick={() => setShowNew(false)}
                className="p-1 rounded-lg text-secondary hover:text-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3 text-sm">
              <div className="space-y-1">
                <label className="text-xs font-medium text-secondary">Biller</label>
                <input
                  type="text"
                  required
                  value={biller}
                  onChange={(e) => setBiller(e.target.value)}
                  placeholder="e.g. BESCOM Electricity"
                  className="w-full rounded-lg bg-surface border border-border-secondary px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-secondary">Amount</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={amountDue}
                    onChange={(e) => setAmountDue(e.target.value)}
                    className="w-full rounded-lg bg-surface border border-border-secondary px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-secondary">Due Date</label>
                  <input
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full rounded-lg bg-surface border border-border-secondary px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-secondary">Kind</label>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value)}
                  className="w-full rounded-lg bg-surface border border-border-secondary px-3 py-2 text-sm"
                >
                  <option value="utility">Utility</option>
                  <option value="credit_card">Credit Card</option>
                  <option value="rent">Rent</option>
                  <option value="subscription">Subscription</option>
                  <option value="insurance">Insurance</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNew(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createBillMut.isPending}
                  className="px-4 py-1.5 rounded-lg text-xs font-medium bg-primary text-inverse"
                >
                  {createBillMut.isPending ? "Saving..." : "Save bill"}
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
