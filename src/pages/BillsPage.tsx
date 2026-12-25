import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  RefreshCw,
  Plus,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  EyeOff,
} from "lucide-react";
import { finosApi } from "@/api/client";
import type { BillRead } from "@/api/types";
import { Card, InsetWell, InsetCard } from "@/components/ds/Card";
import { Badge } from "@/components/ds/Badge";
import { SegmentedTabs } from "@/components/ds/Tabs";
import { PageHeader } from "@/components/ds/PageHeader";
import { Modal } from "@/components/ds/Modal";
import { Input, Label, Select } from "@/components/ds/Field";
import { EmptyState } from "@/components/ds/EmptyState";
import { useToast } from "@/components/ds/Toast";
import { formatCurrency, formatDate, toNumber } from "@/lib/format";
import { cn } from "@/lib/cn";

const PAID_VIA_LABEL: Record<string, string> = {
  bank_transaction: "auto-matched to a transaction",
  amazon_pay: "auto-detected via Amazon Pay",
  manual: "marked manually",
};

const BILL_CATEGORIES: { value: string; label: string }[] = [
  { value: "credit_card", label: "Credit Card" },
  { value: "electricity", label: "Electricity" },
  { value: "gas", label: "Gas" },
  { value: "wifi", label: "Wi-Fi / Broadband" },
  { value: "mobile", label: "Mobile" },
  { value: "rent", label: "Rent" },
  { value: "subscription", label: "Subscription" },
  { value: "other", label: "Other" },
];

const STATUS_ORDER: Record<string, number> = {
  overdue: 0,
  due_soon: 1,
  upcoming: 2,
  paid: 3,
  dismissed: 4,
};

function dueLabel(b: BillRead): string {
  const d = b.days_until_due;
  if (d < 0) return `${Math.abs(d)}d overdue`;
  if (d === 0) return "due today";
  if (d === 1) return "due tomorrow";
  return `in ${d}d`;
}

function billCategory(b: BillRead): string {
  if (b.category && BILL_CATEGORIES.some((c) => c.value === b.category)) return b.category;
  if (b.kind === "cc_statement") return "credit_card";
  if (b.kind === "rent") return "rent";
  if (b.kind === "subscription") return "subscription";
  return "other";
}

function kindForCategory(category: string): string {
  if (category === "credit_card") return "cc_statement";
  if (category === "rent") return "rent";
  if (category === "subscription") return "subscription";
  if (category === "other") return "other";
  return "utility";
}

function statusBadge(status: string) {
  const map: Record<string, "destructive" | "warning" | "success" | "neutral"> = {
    overdue: "destructive",
    due_soon: "warning",
    upcoming: "neutral",
    paid: "success",
    dismissed: "neutral",
  };
  return (
    <Badge variant={map[status] ?? "neutral"}>
      {status.replace("_", " ")}
    </Badge>
  );
}

function BillRow({
  bill,
  onPaid,
  onDismiss,
  onUndo,
  onReclassify,
}: {
  bill: BillRead;
  onPaid: (id: string) => void;
  onDismiss: (id: string) => void;
  onUndo?: (id: string) => void;
  onReclassify?: (id: string, category: string) => void;
}) {
  const overdue = bill.display_status === "overdue";
  const open = bill.status === "open";

  // "Biller ••1234567" → name + muted ref
  const match = bill.biller.match(/^(.*?)(\s*••.+)$/);

  return (
    <div
      id={`bill-${bill.id}`}
      className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 px-4"
    >
      <div className="min-w-0">
        <div className="text-sm font-medium truncate">
          {match ? (
            <>
              {match[1]}
              <span className="text-secondary font-normal">{match[2]}</span>
            </>
          ) : (
            bill.biller
          )}
        </div>
        <div className="text-mini text-secondary space-y-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span>
              {bill.statement_period ? `${bill.statement_period} · ` : ""}
              Due {formatDate(bill.due_date)}
              {open && ` · ${dueLabel(bill)}`}
            </span>
            {onReclassify && (
              <select
                aria-label="Bill category"
                value={billCategory(bill)}
                onChange={(e) => onReclassify(bill.id, e.target.value)}
                className="rounded border border-border-subdued bg-container px-1.5 py-0.5 text-[11px] text-secondary hover:text-primary focus:outline-none"
              >
                {BILL_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            )}
          </div>
          {bill.status === "paid" && bill.paid_at && (
            <div className="flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-success shrink-0" />
              Paid {formatDate(bill.paid_at, "short")} ·{" "}
              {PAID_VIA_LABEL[bill.paid_via ?? ""] ?? "marked manually"}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 sm:justify-end sm:gap-4 shrink-0">
        <div className="text-right">
          <div
            className={cn(
              "text-base font-semibold tabular-nums",
              overdue && "text-destructive"
            )}
            data-privacy
          >
            {formatCurrency(bill.amount_due)}
          </div>
          {bill.min_due && (
            <div className="text-micro text-secondary">
              min {formatCurrency(bill.min_due)}
            </div>
          )}
        </div>
        {statusBadge(bill.display_status)}
        {!open && onUndo && (
          <button
            type="button"
            onClick={() => onUndo(bill.id)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border-secondary text-secondary text-mini font-medium hover:text-primary hover:bg-container-hover transition-colors"
            title="Reopen bill"
          >
            Undo
          </button>
        )}
        {open && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onPaid(bill.id)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border-secondary text-primary text-mini font-medium hover:bg-container-hover hover:border-accent/40 transition-colors"
            >
              <Check className="w-3 h-3" />
              Mark paid
            </button>
            <button
              type="button"
              onClick={() => onDismiss(bill.id)}
              title="Dismiss this bill"
              className="p-1.5 rounded-lg text-subdued hover:text-destructive hover:bg-destructive/10 transition-colors"
            >
              <EyeOff className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function CategorySection({
  label,
  count,
  children,
}: {
  label: string;
  count: number;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Card className="p-0 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-container-hover transition-colors"
      >
        <span className="flex items-center gap-2 text-sm font-medium">
          {open ? (
            <ChevronDown className="w-4 h-4 text-secondary" />
          ) : (
            <ChevronRight className="w-4 h-4 text-secondary" />
          )}
          {label}
          <Badge variant="neutral">{count}</Badge>
        </span>
      </button>
      {open && <div className="divide-y divide-divider border-t border-divider">{children}</div>}
    </Card>
  );
}

export function BillsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useState<"bills" | "recurring">(
    searchParams.get("tab") === "recurring" ? "recurring" : "bills"
  );
  const [showNew, setShowNew] = useState(false);

  // Keep the tab in sync with the URL so `/bills?tab=recurring` (and the
  // /recurring redirect) select the recurring tab even when already mounted.
  useEffect(() => {
    const urlTab = searchParams.get("tab");
    if ((urlTab === "recurring" || urlTab === "bills") && urlTab !== tab) setTab(urlTab);
  }, [searchParams]);

  const changeTab = (next: "bills" | "recurring") => {
    setTab(next);
    const params = new URLSearchParams(searchParams);
    params.set("tab", next);
    setSearchParams(params, { replace: true });
  };

  const [biller, setBiller] = useState("");
  const [kind, setKind] = useState("utility");
  const [category, setCategory] = useState("other");
  const [amountDue, setAmountDue] = useState("");
  const [minDue, setMinDue] = useState("");
  const [dueDate, setDueDate] = useState("");

  const { data: bills = [], isLoading: loadingBills } = useQuery({
    queryKey: ["bills"],
    queryFn: () => finosApi.bills(),
  });

  const { data: digest } = useQuery({
    queryKey: ["bills", "digest"],
    queryFn: finosApi.billsDigest,
  });

  const { data: summary } = useQuery({
    queryKey: ["bills", "summary"],
    queryFn: finosApi.billsSummary,
  });
  const { data: priceChanges = [] } = useQuery({
    queryKey: ["recurring", "price-changes"],
    queryFn: finosApi.recurringPriceChanges,
  });
  const overdueTotal = toNumber(summary?.overdue_total ?? 0);
  const dueSoonTotal = toNumber(summary?.due_soon_total ?? 0);

  const { data: recurringData, isLoading: loadingRecurring } = useQuery({
    queryKey: ["recurring"],
    queryFn: finosApi.recurring,
  });

  const billStatusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "paid" | "dismissed" | "open" }) =>
      finosApi.updateBillStatus(id, status),
    onSuccess: (_d, vars) => {
      queryClient.invalidateQueries({ queryKey: ["bills"] });
      const undoStatus = vars.status === "open" ? null : "open";
      toast(
        vars.status === "paid"
          ? "Marked paid"
          : vars.status === "open"
            ? "Bill reopened"
            : "Bill dismissed",
        "success",
        undoStatus
          ? {
              action: {
                label: "Undo",
                onClick: () => billStatusMut.mutate({ id: vars.id, status: undoStatus }),
              },
            }
          : undefined
      );
    },
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  const billReclassifyMut = useMutation({
    mutationFn: ({ id, category }: { id: string; category: string }) =>
      finosApi.updateBill(id, { kind: kindForCategory(category), category }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bills"] });
      toast("Bill category updated", "success");
    },
    onError: (err: Error) => toast(err.message || "Could not update bill", "error"),
  });

  const createBillMut = useMutation({
    mutationFn: () =>
      finosApi.createBill({
        biller,
        kind,
        category,
        amount_due: amountDue,
        min_due: minDue || null,
        due_date: dueDate,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bills"] });
      toast("Bill added", "success");
      setShowNew(false);
      setBiller("");
      setAmountDue("");
      setMinDue("");
      setDueDate("");
    },
    onError: (err: Error) => toast(err.message || "Could not add bill", "error"),
  });

  const syncRecurringMut = useMutation({
    mutationFn: () => finosApi.recurringSync(true),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["recurring"] });
      toast(
        `Detected ${res.detected} series (${res.high} high · ${res.medium} likely · ${res.uncertain} uncertain)`,
        "success"
      );
    },
    onError: (err: Error) => toast(err.message || "Detection failed", "error"),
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
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  useEffect(() => {
    const billId = searchParams.get("bill_id");
    if (!billId) return;
    const target = document.getElementById(`bill-${billId}`);
    target?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [searchParams, bills]);

  const openBills = useMemo(
    () =>
      [...bills.filter((b) => b.status === "open")].sort((a, b) => {
        const so = (STATUS_ORDER[a.display_status] ?? 9) - (STATUS_ORDER[b.display_status] ?? 9);
        if (so !== 0) return so;
        return a.due_date < b.due_date ? -1 : 1;
      }),
    [bills]
  );
  const dueSoonOrCurrentBills = useMemo(
    () => openBills.filter((b) => b.days_until_due <= 60),
    [openBills]
  );
  const laterBills = useMemo(
    () => openBills.filter((b) => b.days_until_due > 60),
    [openBills]
  );
  const overdueCount = openBills.filter((b) => b.display_status === "overdue").length;

  const historical = useMemo(() => bills.filter((b) => b.status !== "open"), [bills]);
  const groupedHistory = useMemo(() => {
    const map = new Map<string, BillRead[]>();
    for (const b of historical) {
      const key = billCategory(b);
      map.set(key, [...(map.get(key) ?? []), b]);
    }
    return map;
  }, [historical]);

  const lastChecked = bills.reduce<string | null>(
    (latest, b) => (!latest || b.updated_at > latest ? b.updated_at : latest),
    null
  );

  return (
    <div className="space-y-6 w-full finos-page-enter">
      <PageHeader
        title="Bills & Reminders"
        description={
          <>
            Settled bills move to their category below.
            {lastChecked && <span className="ml-1">· checked {formatDate(lastChecked, "short")}</span>}
            {digest?.text && (
              <span className="block text-warning mt-1.5 font-medium">{digest.text}</span>
            )}
          </>
        }
        actions={
          <>
            <SegmentedTabs
              value={tab}
              onChange={changeTab}
              items={[
                { id: "bills", label: "Bills", count: openBills.length },
                { id: "recurring", label: "Recurring", count: recurringData?.active.length ?? 0 },
              ]}
            />
            {tab === "bills" ? (
              <button
                type="button"
                onClick={() => setShowNew(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-primary text-inverse hover:opacity-90 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add bill
              </button>
            ) : (
              <button
                type="button"
                disabled={syncRecurringMut.isPending}
                onClick={() => syncRecurringMut.mutate()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-container border border-border-subdued text-primary hover:bg-container-hover disabled:opacity-50 whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncRecurringMut.isPending ? "animate-spin" : ""}`} />
                Detect recurring
              </button>
            )}
          </>
        }
      />

      {tab === "bills" ? (
        <div className="space-y-4">
          {loadingBills ? (
            <div className="h-40 rounded-2xl bg-container shadow-border-xs finos-skeleton" />
          ) : bills.length === 0 ? (
            <Card className="p-6">
              <EmptyState
                title="No bills yet"
                description="Add one manually, or connect Gmail to detect them automatically."
              />
            </Card>
          ) : (
            <>
              <InsetWell className="grid grid-cols-1 sm:grid-cols-3 gap-1">
                <InsetCard className="p-4">
                  <div className="text-mini font-medium text-secondary">Overdue</div>
                  <div className="mt-1 text-lg leading-tight font-semibold tabular-nums text-destructive">
                    {overdueTotal > 0 ? formatCurrency(overdueTotal) : "—"}
                  </div>
                  <div className="text-micro text-subdued mt-0.5">
                    {summary?.overdue_count ?? 0} bill{(summary?.overdue_count ?? 0) === 1 ? "" : "s"}
                  </div>
                </InsetCard>
                <InsetCard className="p-4">
                  <div className="text-mini font-medium text-secondary">Due this week</div>
                  <div className="mt-1 text-lg leading-tight font-semibold tabular-nums text-warning">
                    {dueSoonTotal > 0 ? formatCurrency(dueSoonTotal) : "—"}
                  </div>
                  <div className="text-micro text-subdued mt-0.5">
                    {summary?.due_soon_count ?? 0} bill{(summary?.due_soon_count ?? 0) === 1 ? "" : "s"}
                  </div>
                </InsetCard>
                <InsetCard className="p-4">
                  <div className="text-mini font-medium text-secondary">Open bills</div>
                  <div className="mt-1 text-lg leading-tight font-semibold tabular-nums">
                    {openBills.length}
                  </div>
                  <div className="text-micro text-subdued mt-0.5">Awaiting payment</div>
                </InsetCard>
              </InsetWell>
              {priceChanges.length > 0 && (
                <Card className="p-4 border-warning/30 bg-warning/5 space-y-1.5">
                  <p className="text-xs font-medium text-warning">
                    Recurring price increase{priceChanges.length === 1 ? "" : "s"} detected
                  </p>
                  {priceChanges.map((p) => (
                    <div key={p.series_id} className="flex items-center justify-between gap-2 text-mini">
                      <span className="font-medium truncate">{p.merchant_label}</span>
                      <span className="tabular-nums text-secondary shrink-0">
                        {formatCurrency(toNumber(p.previous_amount))} → {formatCurrency(toNumber(p.latest_amount))} (+{p.delta_pct}%)
                      </span>
                    </div>
                  ))}
                </Card>
              )}

              {dueSoonOrCurrentBills.length > 0 ? (
                <Card className="p-0 overflow-hidden">
                  <div className="flex items-center gap-2 px-4 py-3 border-b border-divider">
                    <AlertTriangle
                      className={cn(
                        "w-4 h-4",
                        overdueCount > 0 ? "text-destructive" : "text-subdued"
                      )}
                    />
                    <span className="text-sm font-medium">Due ({dueSoonOrCurrentBills.length})</span>
                    {overdueCount > 0 && (
                      <Badge variant="destructive" className="ml-auto">
                        {overdueCount} overdue
                      </Badge>
                    )}
                  </div>
                  <div className="divide-y divide-divider">
                    {dueSoonOrCurrentBills.map((b) => (
                      <BillRow
                        key={b.id}
                        bill={b}
                        onPaid={(id) => billStatusMut.mutate({ id, status: "paid" })}
                        onDismiss={(id) => billStatusMut.mutate({ id, status: "dismissed" })}
                        onUndo={(id) => billStatusMut.mutate({ id, status: "open" })}
                        onReclassify={(id, cat) => billReclassifyMut.mutate({ id, category: cat })}
                      />
                    ))}
                  </div>
                </Card>
              ) : (
                <Card className="p-6 flex items-center justify-center gap-2 text-sm text-secondary">
                  <CheckCircle2 className="w-4 h-4 text-success" />
                  All caught up — nothing due in the next 60 days.
                </Card>
              )}

              {laterBills.length > 0 && (
                <CategorySection label="Upcoming later" count={laterBills.length}>
                  {laterBills.map((b) => (
                    <BillRow
                      key={b.id}
                      bill={b}
                      onPaid={(id) => billStatusMut.mutate({ id, status: "paid" })}
                      onDismiss={(id) => billStatusMut.mutate({ id, status: "dismissed" })}
                      onUndo={(id) => billStatusMut.mutate({ id, status: "open" })}
                      onReclassify={(id, cat) => billReclassifyMut.mutate({ id, category: cat })}
                    />
                  ))}
                </CategorySection>
              )}
            </>
          )}

          {BILL_CATEGORIES.map(({ value, label }) => {
            const list = groupedHistory.get(value);
            if (!list || list.length === 0) return null;
            return (
              <CategorySection key={value} label={label} count={list.length}>
                {[...list]
                  .sort((a, b) => (a.due_date < b.due_date ? 1 : -1))
                  .map((b) => (
                    <BillRow
                      key={b.id}
                      bill={b}
                      onPaid={(id) => billStatusMut.mutate({ id, status: "paid" })}
                      onDismiss={(id) => billStatusMut.mutate({ id, status: "dismissed" })}
                      onUndo={(id) => billStatusMut.mutate({ id, status: "open" })}
                      onReclassify={(id, cat) => billReclassifyMut.mutate({ id, category: cat })}
                    />
                  ))}
              </CategorySection>
            );
          })}
        </div>
      ) : (
        <div className="space-y-4">
          {loadingRecurring ? (
            <div className="h-40 rounded-2xl bg-container shadow-border-xs finos-skeleton" />
          ) : (
            <>
              {(recurringData?.candidates ?? []).length > 0 && (
                <Card className="p-5 space-y-3 border-warning/30 bg-warning/[0.04]">
                  <h2 className="text-sm font-medium text-warning">
                    Needs review ({recurringData!.candidates.length})
                  </h2>
                  <p className="text-xs text-secondary -mt-2">
                    These look periodic but we&apos;re not sure. Confirm the ones that recur.
                  </p>
                  <div className="divide-y divide-divider">
                    {recurringData!.candidates.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between gap-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate flex items-center gap-1.5">
                            {r.merchant_label}
                            {r.suggested_category && (
                              <Badge variant="neutral">AI: {r.suggested_category}</Badge>
                            )}
                          </div>
                          <div className="text-mini text-secondary flex flex-wrap gap-1.5">
                            <span className="capitalize">{r.cadence}</span>
                            <span>· seen {r.occurrences}× / {r.months_seen}mo</span>
                            {r.amount_varies && <span className="text-warning">· varies</span>}
                            {r.next_expected && <span>· next ~{formatDate(r.next_expected, "short")}</span>}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-sm font-semibold tabular-nums text-destructive" data-privacy>
                            {formatCurrency(r.typical_amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => recurringMut.mutate({ id: r.id, status: "confirmed" })}
                            className="px-2.5 py-1 rounded-md bg-primary text-inverse text-mini font-medium"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => recurringMut.mutate({ id: r.id, status: "rejected" })}
                            className="px-2 py-1 rounded-md text-secondary hover:text-destructive text-mini"
                          >
                            Dismiss
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              <Card className="p-5 space-y-3">
                <h2 className="text-sm font-medium">
                  Tracked recurring ({recurringData?.active.length ?? 0})
                </h2>
                {(recurringData?.active ?? []).length === 0 ? (
                  <EmptyState
                    title="Nothing tracked yet"
                    description='Click "Detect recurring" to scan your transactions.'
                  />
                ) : (
                  <div className="divide-y divide-divider">
                    {recurringData!.active.map((r) => (
                      <div key={r.id} className="flex items-center justify-between gap-3 py-2.5">
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate flex items-center gap-1.5">
                            {r.merchant_label}
                            <Badge variant="neutral" className="capitalize">{r.cadence}</Badge>
                            {r.status === "confirmed" && <Badge variant="success">confirmed</Badge>}
                            {r.confidence === "high" && r.status !== "confirmed" && (
                              <Badge variant="neutral">auto</Badge>
                            )}
                          </div>
                          <div className="text-mini text-secondary flex flex-wrap gap-1.5">
                            <span>seen {r.occurrences}× / {r.months_seen}mo</span>
                            {r.amount_varies && <span className="text-warning">· varies</span>}
                            {r.next_expected && <span>· next ~{formatDate(r.next_expected, "short")}</span>}
                            {r.suggested_category && <span>· {r.suggested_category}</span>}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-sm font-semibold tabular-nums text-destructive" data-privacy>
                            {formatCurrency(r.typical_amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => recurringMut.mutate({ id: r.id, status: "dismissed" })}
                            title="Stop tracking"
                            className="inline-flex items-center gap-1 text-mini text-secondary hover:text-primary"
                          >
                            <EyeOff className="w-3.5 h-3.5" /> Hide
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </>
          )}
        </div>
      )}

      <Modal open={showNew} onClose={() => setShowNew(false)} title="Add Bill">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (biller && amountDue && dueDate) createBillMut.mutate();
          }}
          className="space-y-3"
        >
          <div className="space-y-1.5">
            <Label>Biller</Label>
            <Input
              required
              value={biller}
              onChange={(e) => setBiller(e.target.value)}
              placeholder="e.g. BESCOM Electricity"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Amount (₹)</Label>
              <Input
                type="number"
                step="0.01"
                required
                value={amountDue}
                onChange={(e) => setAmountDue(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Min due (₹, optional)</Label>
              <Input
                type="number"
                step="0.01"
                value={minDue}
                onChange={(e) => setMinDue(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Due date</Label>
              <Input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                {BILL_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5 col-span-2">
              <Label>Kind</Label>
              <Select value={kind} onChange={(e) => setKind(e.target.value)}>
                <option value="utility">Utility</option>
                <option value="cc_statement">Credit Card Statement</option>
                <option value="rent">Rent</option>
                <option value="subscription">Subscription</option>
                <option value="other">Other</option>
              </Select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowNew(false)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-secondary hover:text-primary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createBillMut.isPending}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-primary text-inverse disabled:opacity-50"
            >
              {createBillMut.isPending ? "Saving..." : "Save bill"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
