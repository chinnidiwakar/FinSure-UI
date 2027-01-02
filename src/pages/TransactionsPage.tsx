import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Search, X, ChevronLeft, ChevronRight, Filter, Plus, Tag, Trash2 } from "lucide-react";
import { finosApi } from "@/api/client";
import { displayMerchant, effectiveCategory } from "@/api/adapters";
import type { TransactionRead } from "@/api/types";
import { BrandAvatar, Card, InsetWell, InsetCard, SureWellTable } from "@/components/ds/Card";
import { CategorySelect } from "@/components/ds/CategorySelect";
import { Badge } from "@/components/ds/Badge";
import { BankBadge } from "@/components/ds/BankBadge";
import { ConfidenceIcon } from "@/components/ds/ConfidenceIcon";
import { Drawer, Modal } from "@/components/ds/Modal";
import { Input, Label, Select } from "@/components/ds/Field";
import { PageHeader } from "@/components/ds/PageHeader";
import { Button, buttonClassName } from "@/components/ds/Button";
import { SegmentedTabs } from "@/components/ds/Tabs";
import { DuplicatesBanner } from "@/components/DuplicatesBanner";
import { TransferMatchesBanner } from "@/components/transactions/TransferMatchesBanner";
import { TxnAmount } from "@/components/ds/TxnAmount";
import { TagChip } from "@/components/ds/TagChip";
import { useToast } from "@/components/ds/Toast";
import { MasterDetail } from "@/components/layout/MasterDetail";
import {
  TransactionDetailBody,
  TransactionDetailPane,
} from "@/components/transactions/TransactionDetailPane";
import { usePreviewFeatures } from "@/lib/previewFeatures";
import { useIsWideLayout } from "@/lib/wideLayout";
import {
  allSelected as allIdsSelected,
  bulkEditFields,
  groupTransactionsByDate,
  loadTransactionDensity,
  saveTransactionDensity,
  someSelected as someIdsSelected,
  toggleGroupSelection,
  toggleSelection,
  type TransactionDensity,
} from "@/lib/transactionList";
import { formatCurrency, formatDate, localDateISO, toNumber } from "@/lib/format";
import { cn } from "@/lib/cn";

type PeriodId = "this_month" | "last_month" | "3m" | "6m" | "this_year" | "all";

// "All time" is the catch-all, so it belongs at the end; the list leads with the
// most useful window (this month) which is also the default selection.
const PERIODS: { id: PeriodId; label: string }[] = [
  { id: "this_month", label: "This month" },
  { id: "last_month", label: "Last month" },
  { id: "3m", label: "3 months" },
  { id: "6m", label: "6 months" },
  { id: "this_year", label: "This year" },
  { id: "all", label: "All time" },
];

const DEFAULT_PERIOD: PeriodId = "this_month";

function periodToDates(period: PeriodId): { from_date?: string; to_date?: string } {
  if (period === "all") return {};
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const fmt = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = fmt(now);
  if (period === "this_month")
    return { from_date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`, to_date: today };
  if (period === "last_month") {
    const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const last = new Date(now.getFullYear(), now.getMonth(), 0);
    return { from_date: fmt(first), to_date: fmt(last) };
  }
  const shiftMonths = (months: number) => {
    const target = new Date(now.getFullYear(), now.getMonth() - months, 1);
    const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    target.setDate(Math.min(now.getDate(), lastDay));
    return target;
  };
  if (period === "3m") {
    return { from_date: fmt(shiftMonths(3)), to_date: today };
  }
  if (period === "6m") {
    return { from_date: fmt(shiftMonths(6)), to_date: today };
  }
  return { from_date: `${now.getFullYear()}-01-01`, to_date: today };
}

const SIGNAL_TAGS: Record<string, { label: string; variant: "neutral" | "warning" | "info" }> = {
  transfer: { label: "↔ Transfer", variant: "neutral" },
  cc_payment: { label: "💳 CC bill", variant: "neutral" },
  investment: { label: "Investment", variant: "info" },
};

export function TransactionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [txnIdFilter, setTxnIdFilter] = useState(searchParams.get("txn_id") ?? "");
  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [categoryFilter, setCategoryFilter] = useState(searchParams.get("category") ?? "");
  const [accountFilter, setAccountFilter] = useState(searchParams.get("account_id") ?? "");
  const [typeFilter, setTypeFilter] = useState(searchParams.get("txn_type") ?? "");
  const [merchantFilter, setMerchantFilter] = useState(searchParams.get("merchant") ?? "");
  const [tagFilter, setTagFilter] = useState(searchParams.get("tag_id") ?? "");
  const [amountMin, setAmountMin] = useState(searchParams.get("amount_min") ?? "");
  const [amountMax, setAmountMax] = useState(searchParams.get("amount_max") ?? "");
  const [customFrom, setCustomFrom] = useState(searchParams.get("from_date") ?? "");
  const [customTo, setCustomTo] = useState(searchParams.get("to_date") ?? "");
  const [needsReview, setNeedsReview] = useState(
    searchParams.get("needs_review") === "true"
  );
  const [reconciledFilter, setReconciledFilter] = useState<"all" | "yes" | "no">(
    (searchParams.get("reconciled") as "yes" | "no" | null) ?? "all"
  );
  const [period, setPeriod] = useState<PeriodId>(() => {
    const explicit = searchParams.get("period") as PeriodId | null;
    if (explicit) return explicit;
    // A deep link to a specific txn/category/search has its own implicit scope;
    // silently clipping it to "this month" would show an empty ledger for older
    // data. Show all time in that case, otherwise land on the current month.
    const hasFilter = ["txn_id", "category", "search", "account_id", "needs_review", "reconciled"].some(
      (k) => searchParams.get(k)
    );
    return hasFilter ? "all" : DEFAULT_PERIOD;
  });
  const [page, setPage] = useState(1);
  const isWide = useIsWideLayout();
  const [selectedTxn, setSelectedTxn] = useState<TransactionRead | null>(null);
  const [notesDraft, setNotesDraft] = useState("");
  const preview = usePreviewFeatures();
  const [density, setDensity] = useState<TransactionDensity>(() => loadTransactionDensity());
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Map<string, TransactionRead>>(new Map());
  const [bulkEditOpen, setBulkEditOpen] = useState(false);
  const [bulkCategory, setBulkCategory] = useState("");
  const [bulkNotes, setBulkNotes] = useState("");
  const [bulkMerchant, setBulkMerchant] = useState("");
  const [bulkTagMode, setBulkTagMode] = useState<"keep" | "replace" | "add" | "remove" | "clear">("keep");
  const [bulkTagId, setBulkTagId] = useState("");
  const [bulkClearNotes, setBulkClearNotes] = useState(false);
  const [bulkClearMerchant, setBulkClearMerchant] = useState(false);
  const [bulkReconciled, setBulkReconciled] = useState(false);

  const canCompact = preview.compactTransactions;
  const effectiveDensity: TransactionDensity = canCompact ? density : "comfortable";
  const selectedIds = useMemo(() => new Set(selected.keys()), [selected]);

  const { data: accounts = [] } = useQuery({
    queryKey: ["holdings", "accounts"],
    queryFn: () => finosApi.holdings(true),
  });

  const { data: categoriesRaw = [] } = useQuery({
    queryKey: ["categories", "standard"],
    queryFn: finosApi.standardCategories,
  });
  const { data: customCategories = [] } = useQuery({
    queryKey: ["categories", "custom"],
    queryFn: finosApi.customCategories,
  });
  const categories = Array.from(new Set([
    ...categoriesRaw,
    ...customCategories.map((c) => c.name),
    "Refund",
  ]));

  const { data: counterparties = [] } = useQuery({
    queryKey: ["counterparties"],
    queryFn: finosApi.counterparties,
  });
  const { data: tags = [] } = useQuery({
    queryKey: ["tags"],
    queryFn: finosApi.tags,
  });

  const { data: transferCandidates = [] } = useQuery({
    queryKey: ["transactions", "transfer-candidates", selectedTxn?.id],
    queryFn: () => finosApi.transferCandidates(selectedTxn!.id),
    enabled: !!selectedTxn && !selectedTxn.transfer_pair_id,
  });

  const { data: txnsPage, isLoading } = useQuery({
    queryKey: [
      "transactions",
      { txnIdFilter, search, categoryFilter, accountFilter, needsReview, reconciledFilter, period, page, typeFilter, merchantFilter, tagFilter, amountMin, amountMax, customFrom, customTo },
    ],
    queryFn: () =>
      finosApi.transactions({
        txn_id: txnIdFilter || undefined,
        search: search || undefined,
        categories: categoryFilter ? [categoryFilter] : undefined,
        account_id: accountFilter || undefined,
        needs_review: needsReview || undefined,
        reconciled: reconciledFilter === "all" ? undefined : reconciledFilter === "yes",
        txn_type: typeFilter || undefined,
        merchant: merchantFilter || undefined,
        tag_id: tagFilter || undefined,
        amount_min: amountMin || undefined,
        amount_max: amountMax || undefined,
        ...(customFrom || customTo
          ? { from_date: customFrom || undefined, to_date: customTo || undefined }
          : periodToDates(period)),
        page,
        page_size: 50,
      }),
  });

  const updateCatMut = useMutation({
    mutationFn: ({ id, category }: { id: string; category: string }) =>
      finosApi.updateTransactionCategory(id, category),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["spend"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      if (selectedTxn?.id === updated.id) setSelectedTxn(updated);
    },
    onError: (err: Error) => toast(err.message || "Could not update category", "error"),
  });

  const [showAddModal, setShowAddModal] = useState(false);
  const [addMode, setAddMode] = useState<"debit" | "credit" | "transfer">("debit");
  const [addAccountId, setAddAccountId] = useState("");
  const [addCounterAccountId, setAddCounterAccountId] = useState("");
  const [addDate, setAddDate] = useState(() => localDateISO());
  const [addAmount, setAddAmount] = useState("");
  const [addDescription, setAddDescription] = useState("");
  const [addCategory, setAddCategory] = useState("Other");
  const [addNotes, setAddNotes] = useState("");

  const createTxnMut = useMutation({
    mutationFn: () => {
      const amount = Number(addAmount);
      const isTransfer = addMode === "transfer";
      return finosApi.createTransaction({
        account_id: addAccountId,
        txn_date: addDate,
        amount,
        direction: addMode === "credit" ? "credit" : "debit",
        description: addDescription.trim(),
        category: isTransfer ? "Transfer" : addCategory || null,
        txn_type: isTransfer ? "transfer" : "standard",
        notes: addNotes.trim() || null,
        counter_account_id: isTransfer && addCounterAccountId ? addCounterAccountId : null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["holdings"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setShowAddModal(false);
      setAddAmount("");
      setAddDescription("");
      setAddNotes("");
      setAddCounterAccountId("");
      toast("Transaction added", "success");
    },
    onError: (err: Error) => toast(err.message || "Could not add transaction", "error"),
  });

  const updateNotesMut = useMutation({
    mutationFn: ({ id, notes }: { id: string; notes: string | null }) =>
      finosApi.updateTransactionNotes(id, notes),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      setSelectedTxn(updated);
      toast(updated.notes ? "Note saved" : "Note cleared", "success");
    },
    onError: (err: Error) => toast(err.message || "Could not save notes", "error"),
  });

  const updateNatureMut = useMutation({
    mutationFn: ({
      id,
      nature,
      counterparty_id,
      counterparty_name,
    }: {
      id: string;
      nature: string | null;
      counterparty_id?: string | null;
      counterparty_name?: string | null;
    }) =>
      finosApi.updateTransactionNature(id, {
        nature,
        counterparty_id,
        counterparty_name,
      }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["counterparties"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["spend"] });
      setSelectedTxn(updated);
    },
    onError: (err: Error) => toast(err.message || "Could not update nature", "error"),
  });

  const deleteTxnMut = useMutation({
    mutationFn: (id: string) => finosApi.deleteTransaction(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["holdings"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["spend"] });
      setSelectedTxn(null);
      toast("Transaction deleted", "success");
    },
    onError: (err: Error) => toast(err.message || "Could not delete transaction", "error"),
  });

  const clearSelection = () => {
    setSelected(new Map());
    setSelectMode(false);
    setBulkEditOpen(false);
    setBulkCategory("");
    setBulkNotes("");
    setBulkMerchant("");
    setBulkClearNotes(false);
    setBulkClearMerchant(false);
    setBulkReconciled(false);
    setBulkTagMode("keep");
  };

  const invalidateAfterBulk = () => {
    queryClient.invalidateQueries({ queryKey: ["transactions"] });
    queryClient.invalidateQueries({ queryKey: ["holdings"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    queryClient.invalidateQueries({ queryKey: ["spend"] });
  };

  const bulkCategoryMut = useMutation({
    mutationFn: async (category: string) => {
      const ids = Array.from(selected.keys());
      const body: Parameters<typeof finosApi.bulkUpdateTransactions>[0] = {
        ids,
        ...bulkEditFields({
          category,
          merchant: bulkClearMerchant ? "" : bulkMerchant,
          notes: bulkClearNotes ? "" : bulkNotes,
          tagIds: bulkTagMode === "keep" ? null : bulkTagMode === "clear" ? [] : bulkTagId ? [bulkTagId] : null,
        }),
      };
      if (bulkClearNotes) body.notes = null;
      if (bulkClearMerchant) body.merchant = null;
      if (bulkTagMode === "replace" || bulkTagMode === "add" || bulkTagMode === "remove") body.tag_op = bulkTagMode;
      if (bulkReconciled) body.reconciled = true;
      await finosApi.bulkUpdateTransactions(body);
      return ids.length;
    },
    onSuccess: (count) => {
      invalidateAfterBulk();
      clearSelection();
      toast(`Updated ${count} transaction${count === 1 ? "" : "s"}`, "success");
    },
    onError: (err: Error) => {
      invalidateAfterBulk();
      toast(err.message || "Could not update selected transactions", "error");
    },
  });

  const linkTransferMut = useMutation({
    mutationFn: (counterTxnId: string) => finosApi.linkTransfer(selectedTxn!.id, counterTxnId),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["spend"] });
      setSelectedTxn(updated);
      toast("Transactions linked as a transfer", "success");
    },
    onError: (err: Error) => toast(err.message || "Could not link transfer", "error"),
  });

  const unlinkTransferMut = useMutation({
    mutationFn: () => finosApi.unlinkTransfer(selectedTxn!.id),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["spend"] });
      setSelectedTxn(updated);
      toast("Transfer unlinked", "success");
    },
    onError: (err: Error) => toast(err.message || "Could not unlink transfer", "error"),
  });

  const bulkDeleteMut = useMutation({
    mutationFn: async () => {
      const ids = Array.from(selected.keys());
      await finosApi.bulkDeleteTransactions(ids);
      return ids.length;
    },
    onSuccess: (count) => {
      invalidateAfterBulk();
      clearSelection();
      setSelectedTxn(null);
      toast(`Deleted ${count} transaction${count === 1 ? "" : "s"}`, "success");
    },
    onError: (err: Error) => {
      invalidateAfterBulk();
      toast(err.message || "Could not delete selected transactions", "error");
    },
  });

  const urlFiltersRef = useRef({
    txn_id: searchParams.get("txn_id") ?? "",
    category: searchParams.get("category") ?? "",
    search: searchParams.get("search") ?? "",
    account_id: searchParams.get("account_id") ?? "",
    needs_review: searchParams.get("needs_review") === "true",
  });

  useEffect(() => {
    const next = {
      txn_id: searchParams.get("txn_id") ?? "",
      category: searchParams.get("category") ?? "",
      search: searchParams.get("search") ?? "",
      account_id: searchParams.get("account_id") ?? "",
      needs_review: searchParams.get("needs_review") === "true",
    };
    const prev = urlFiltersRef.current;
    let changed = false;
    if (next.txn_id !== prev.txn_id) {
      setTxnIdFilter(next.txn_id);
      changed = true;
    }
    if (next.category !== prev.category) {
      setCategoryFilter(next.category);
      changed = true;
    }
    if (next.search !== prev.search) {
      setSearch(next.search);
      changed = true;
    }
    if (next.account_id !== prev.account_id) {
      setAccountFilter(next.account_id);
      changed = true;
    }
    if (next.needs_review !== prev.needs_review) {
      setNeedsReview(next.needs_review);
      changed = true;
    }
    if (changed && Object.values(next).some(Boolean)) setPage(1);
    urlFiltersRef.current = next;
  }, [searchParams]);

  // A fresh filter deep-link (e.g. from dashboard/sidebar) should widen the window
  // so the linked rows are actually visible, unless the URL explicitly pins a period.
  // Remember when we widened it ourselves so removing the deep link restores the default
  // without clobbering a period the user picked manually.
  const autoWidenedPeriodRef = useRef(false);
  useEffect(() => {
    const explicit = searchParams.get("period") as PeriodId | null;
    if (explicit) {
      autoWidenedPeriodRef.current = false;
      setPeriod(explicit);
      return;
    }
    const hasFilter = ["txn_id", "category", "search", "account_id", "needs_review"].some(
      (k) => searchParams.get(k)
    );
    if (hasFilter) {
      autoWidenedPeriodRef.current = true;
      setPeriod("all");
    } else if (autoWidenedPeriodRef.current) {
      autoWidenedPeriodRef.current = false;
      setPeriod(DEFAULT_PERIOD);
    }
  }, [searchParams.get("txn_id"), searchParams.get("category"), searchParams.get("search"), searchParams.get("account_id"), searchParams.get("needs_review"), searchParams.get("reconciled"), searchParams.get("period")]);

  useEffect(() => {
    clearSelection();
  }, [search, categoryFilter, accountFilter, needsReview, reconciledFilter, period]);

  const items = txnsPage?.items ?? [];
  const total = txnsPage?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / 50));
  const allSelectedPage = allIdsSelected(items.map((t) => t.id), selectedIds);
  const someSelectedPage = someIdsSelected(items.map((t) => t.id), selectedIds);
  const allSelectedManual =
    selected.size > 0 && Array.from(selected.values()).every((t) => t.source === "manual");

  const togglePicked = (txn: TransactionRead) => {
    setSelected((prev) => toggleSelection(prev, txn));
  };
  const toggleGroup = (group: TransactionRead[]) => {
    setSelected((prev) => toggleGroupSelection(prev, group));
  };
  const toggleSelectAllPage = () => {
    setSelected((prev) => {
      const currentIds = new Set(prev.keys());
      const next = new Map(prev);
      if (allIdsSelected(items.map((t) => t.id), currentIds)) {
        items.forEach((t) => next.delete(t.id));
      } else {
        items.forEach((t) => next.set(t.id, t));
      }
      return next;
    });
  };
  const changeDensity = (next: TransactionDensity) => {
    setDensity(next);
    saveTransactionDensity(next);
  };

  const pageInflow = items.reduce(
    (s, t) =>
      toNumber(t.amount) > 0 && t.txn_type !== "cc_payment" ? s + toNumber(t.amount) : s,
    0
  );
  const pageOutflow = items.reduce(
    (s, t) => (toNumber(t.amount) < 0 ? s + Math.abs(toNumber(t.amount)) : s),
    0
  );

  // Group transactions by date (Sure's signature date-grouped wells)
  const dateGroups = useMemo(() => groupTransactionsByDate(items), [items]);

  const accountName = (id: string) =>
    accounts.find((a) => a.id === id)?.nickname ?? "Account";

  const openDrawer = (txn: TransactionRead) => {
    if (selectedTxn?.id === txn.id) {
      setSelectedTxn(null);
      return;
    }
    setSelectedTxn(txn);
    setNotesDraft(txn.notes ?? "");
  };

  const detailBodyProps = selectedTxn
    ? {
        txn: selectedTxn,
        categories,
        counterparties,
        accountName: accountName(selectedTxn.account_id),
        notesDraft,
        onNotesDraftChange: setNotesDraft,
        onCategoryChange: (category: string) =>
          updateCatMut.mutate({ id: selectedTxn.id, category }),
        onNatureChange: (payload: { nature: string | null; counterparty_id: string | null }) =>
          updateNatureMut.mutate({ id: selectedTxn.id, ...payload }),
        onSaveNotes: () =>
          updateNotesMut.mutate({
            id: selectedTxn.id,
            notes: notesDraft.trim() || null,
          }),
        notesPending: updateNotesMut.isPending,
        onDelete: () => {
          if (window.confirm("Delete this manual transaction? Paired transfer legs will also be removed.")) {
            deleteTxnMut.mutate(selectedTxn.id);
          }
        },
        deletePending: deleteTxnMut.isPending,
        transferCandidates,
        onLinkTransfer: (counterTxnId: string) => linkTransferMut.mutate(counterTxnId),
        onUnlinkTransfer: () => unlinkTransferMut.mutate(),
        linkPending: linkTransferMut.isPending || unlinkTransferMut.isPending,
      }
    : null;

  const renderRowCheckbox = (txn: TransactionRead) => (
    <input
      type="checkbox"
      checked={selectedIds.has(txn.id)}
      onChange={() => togglePicked(txn)}
      onClick={(e) => e.stopPropagation()}
      aria-label={`Select ${displayMerchant(txn)}`}
      className={cn(
        "h-4 w-4 shrink-0 cursor-pointer rounded border-border-primary accent-[color:var(--color-text-primary)]",
        !selectMode &&
          !selectedIds.has(txn.id) &&
          "opacity-100 lg:opacity-0 lg:group-hover/row:opacity-100 focus-visible:opacity-100"
      )}
    />
  );

  useEffect(() => {
    const requestedId = searchParams.get("txn_id");
    if (!requestedId || !txnsPage?.items) return;
    const match = txnsPage.items.find((txn) => txn.id === requestedId);
    if (match && selectedTxn?.id !== match.id) openDrawer(match);
  }, [searchParams, txnsPage?.items]);


  return (
    <div className={cn("space-y-6", selected.size > 0 && "pb-28 lg:pb-20")}>
      <PageHeader
        title="Transactions"
        description="Search, filter, and organize every transaction."
        actions={
          <div className="flex items-center gap-2">
            <Button
              onClick={() => {
                if (!addAccountId && accounts[0]?.id) setAddAccountId(accounts[0].id);
                setShowAddModal(true);
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              Add transaction
            </Button>
            <a
              href={finosApi.transactionsExportUrl({
                search: search || undefined,
                categories: categoryFilter ? [categoryFilter] : undefined,
                account_id: accountFilter || undefined,
                needs_review: needsReview || undefined,
                reconciled: reconciledFilter === "all" ? undefined : reconciledFilter === "yes",
                txn_type: typeFilter || undefined,
                merchant: merchantFilter || undefined,
                tag_id: tagFilter || undefined,
                amount_min: amountMin || undefined,
                amount_max: amountMax || undefined,
                ...(customFrom || customTo
                  ? { from_date: customFrom || undefined, to_date: customTo || undefined }
                  : periodToDates(period)),
                txn_id: txnIdFilter || undefined,
              })}
              className={buttonClassName({ variant: "outline" })}
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </a>
          </div>
        }
      />

      {/* Summary bar — same inset-well language as Spend/Portfolio */}
      <InsetWell className="grid grid-cols-1 sm:grid-cols-3 gap-1">
        <InsetCard className="p-4">
          <div className="text-mini font-medium text-secondary">Total transactions</div>
          <div className="mt-1 text-lg leading-tight font-semibold tabular-nums">
            {total.toLocaleString("en-IN")}
          </div>
        </InsetCard>
        <InsetCard className="p-4">
          <div className="text-mini font-medium text-secondary">Inflows · this page</div>
          <div className="mt-1 text-lg leading-tight font-semibold tabular-nums text-success" data-privacy>
            {formatCurrency(pageInflow)}
          </div>
        </InsetCard>
        <InsetCard className="p-4">
          <div className="text-mini font-medium text-secondary">Outflows · this page</div>
          <div className="mt-1 text-lg leading-tight font-semibold tabular-nums text-destructive" data-privacy>
            {formatCurrency(pageOutflow)}
          </div>
        </InsetCard>
      </InsetWell>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col md:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-subdued absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search transactions..."
            className="w-full pl-9 pr-8 py-2 rounded-lg bg-container border border-border-secondary text-sm shadow-xs transition-[box-shadow,border-color] duration-300 focus:outline-none focus:border-border-secondary focus:ring-4 focus:ring-[color:var(--color-focus-halo)]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-subdued hover:text-primary"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5 md:flex md:flex-wrap">
          <select
            value={accountFilter}
            onChange={(e) => {
              setAccountFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg bg-container border border-border-secondary text-xs font-medium text-primary col-span-2 md:col-span-1 md:w-auto"
          >
            <option value="">All Accounts</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nickname}
              </option>
            ))}
          </select>

          <CategorySelect
            variant="field"
            allowEmpty
            placeholder="All Categories"
            value={categoryFilter}
            options={categories}
            onChange={(val) => {
              setCategoryFilter(val);
              setPage(1);
            }}
            className="md:min-w-[170px]"
          />

          <Select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="md:w-auto"
          >
            <option value="">All types</option>
            <option value="standard">Expense / income</option>
            <option value="transfer">Transfer</option>
            <option value="cc_payment">Card payment</option>
            <option value="investment">Investment</option>
            <option value="refund">Refund</option>
          </Select>
          <Input
            value={merchantFilter}
            onChange={(e) => {
              setMerchantFilter(e.target.value);
              setPage(1);
            }}
            placeholder="Merchant"
            className="md:w-32"
          />
          <div className="flex flex-wrap items-center gap-1.5 md:max-w-[300px]" role="group" aria-label="Filter by tag">
            <button
              type="button"
              onClick={() => {
                setTagFilter("");
                setPage(1);
              }}
              className={cn(
                "px-2 py-0.5 rounded-full text-micro border transition-colors",
                !tagFilter
                  ? "bg-primary/10 border-primary/40 text-primary"
                  : "bg-container-inset border-divider text-secondary hover:text-primary"
              )}
            >
              All tags
            </button>
            {tags.map((tag) => (
              <TagChip
                key={tag.id}
                name={tag.name}
                color={tag.color}
                active={tagFilter === tag.id}
                interactive
                onClick={() => {
                  setTagFilter(tagFilter === tag.id ? "" : tag.id);
                  setPage(1);
                }}
              />
            ))}
          </div>
          <Input
            value={amountMin}
            onChange={(e) => {
              setAmountMin(e.target.value);
              setPage(1);
            }}
            placeholder="Min ₹"
            className="md:w-24"
          />
          <Input
            value={amountMax}
            onChange={(e) => {
              setAmountMax(e.target.value);
              setPage(1);
            }}
            placeholder="Max ₹"
            className="md:w-24"
          />
          <Input
            type="date"
            value={customFrom}
            onChange={(e) => {
              setCustomFrom(e.target.value);
              setPage(1);
            }}
            className="md:w-auto"
          />
          <Input
            type="date"
            value={customTo}
            onChange={(e) => {
              setCustomTo(e.target.value);
              setPage(1);
            }}
            className="md:w-auto"
          />

          <button
            type="button"
            onClick={() => {
              setNeedsReview((r) => !r);
              setPage(1);
            }}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap",
              needsReview
                ? "bg-warning/10 border-warning/30 text-warning"
                : "bg-container border-border-secondary text-secondary hover:text-primary"
            )}
          >
            <Filter className="w-3.5 h-3.5" />
            Needs review
          </button>
          <button
            type="button"
            onClick={() => {
              setReconciledFilter((v) => (v === "all" ? "yes" : v === "yes" ? "no" : "all"));
              setPage(1);
            }}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap",
              reconciledFilter !== "all"
                ? "bg-success/10 border-success/30 text-success"
                : "bg-container border-border-secondary text-secondary hover:text-primary"
            )}
          >
            <Filter className="w-3.5 h-3.5" />
            Reconciled{reconciledFilter === "yes" ? ": yes" : reconciledFilter === "no" ? ": no" : ""}
          </button>

          {(txnIdFilter || search || categoryFilter || accountFilter || needsReview || reconciledFilter !== "all" || period !== DEFAULT_PERIOD || typeFilter || merchantFilter || tagFilter || amountMin || amountMax || customFrom || customTo) && (
            <button
              type="button"
              onClick={() => {
                setTxnIdFilter("");
                setSearch("");
                setCategoryFilter("");
                setAccountFilter("");
                setTypeFilter("");
                setMerchantFilter("");
                setTagFilter("");
                setAmountMin("");
                setAmountMax("");
                setCustomFrom("");
                setCustomTo("");
                setNeedsReview(false);
                setReconciledFilter("all");
                setPeriod(DEFAULT_PERIOD);
                setSearchParams({});
                setPage(1);
              }}
              className="px-2.5 py-2 rounded-lg text-xs font-medium text-secondary hover:text-primary hover:bg-container-hover transition-colors"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Period chips + view controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 -mt-1">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                autoWidenedPeriodRef.current = false;
                setPeriod(p.id);
                setPage(1);
              }}
              className={cn(
                "shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors",
                period === p.id
                  ? "bg-primary text-inverse border-primary"
                  : "bg-container border-border-secondary text-secondary hover:text-primary"
              )}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 pb-1">
          {items.length > 0 && (selectMode || selected.size > 0) && (
            <label className="inline-flex cursor-pointer select-none items-center gap-1.5 px-2 py-1.5 text-xs font-medium text-secondary">
              <input
                type="checkbox"
                checked={allSelectedPage}
                ref={(el) => {
                  if (el) el.indeterminate = someSelectedPage && !allSelectedPage;
                }}
                onChange={toggleSelectAllPage}
                aria-label="Select all transactions on this page"
                className="h-3.5 w-3.5 rounded border-border-primary accent-[color:var(--color-text-primary)]"
              />
              Select page
            </label>
          )}
          {items.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectMode((m) => !m)}
              aria-pressed={selectMode}
              className={cn(
                "px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors",
                selectMode
                  ? "bg-primary text-inverse border-primary"
                  : "bg-container border-border-secondary text-secondary hover:text-primary"
              )}
            >
              {selectMode ? "Done selecting" : "Select"}
            </button>
          )}
          {canCompact && (
            <div className="inline-flex items-center gap-1.5">
              <SegmentedTabs<TransactionDensity>
                value={effectiveDensity}
                onChange={changeDensity}
                size="xs"
                items={[
                  { id: "comfortable", label: "Comfortable" },
                  { id: "compact", label: "Compact" },
                ]}
              />
              <Badge variant="neutral">Preview</Badge>
            </div>
          )}
        </div>
      </div>

      <DuplicatesBanner />
      <TransferMatchesBanner />

      <MasterDetail
        hasSelection={isWide && !!selectedTxn}
        detail={
          selectedTxn && detailBodyProps && isWide ? (
            <TransactionDetailPane
              {...detailBodyProps}
              onClose={() => setSelectedTxn(null)}
            />
          ) : undefined
        }
        master={
          <>
      {/* Date-grouped Sure Inset Well Tables */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 rounded-xl bg-container-inset finos-skeleton" />
          ))}
        </div>
      ) : dateGroups.length === 0 ? (
        <Card className="p-12 text-center text-sm text-secondary">
          No transactions match your filters.
        </Card>
      ) : (
        <div className="space-y-4">
          {dateGroups.map((group) => {
            const groupIds = group.txns.map((t) => t.id);
            const groupAll = allIdsSelected(groupIds, selectedIds);
            const groupSome = someIdsSelected(groupIds, selectedIds);
            return (
              <SureWellTable
                key={group.date}
                header={
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={groupAll}
                        ref={(el) => {
                          if (el) el.indeterminate = groupSome && !groupAll;
                        }}
                        onChange={() => toggleGroup(group.txns)}
                        aria-label={`Select all transactions on ${formatDate(group.date)}`}
                        className="h-3.5 w-3.5 rounded border-border-primary accent-[color:var(--color-text-primary)]"
                      />
                      <span>
                        {formatDate(group.date)} · {group.txns.length}
                      </span>
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="hidden sm:inline font-normal text-subdued" data-privacy>
                        Cumulative{" "}
                        {formatCurrency(group.runningNet, "INR", {
                          showSign: group.runningNet > 0,
                        })}
                      </span>
                      <span
                        className={cn(
                          "tabular-nums font-semibold",
                          group.net > 0
                            ? "text-success"
                            : group.net < 0
                              ? "text-destructive"
                              : "text-subdued"
                        )}
                        data-privacy
                      >
                        {formatCurrency(group.net, "INR", { showSign: group.net > 0 })}
                      </span>
                    </span>
                  </div>
                }
              >
                {group.txns.map((txn) => {
                  const amt = toNumber(txn.amount);
                  const isInflow = amt > 0;
                  const cat = effectiveCategory(txn);
                  const merchant = displayMerchant(txn);
                  const amountClass = cn(
                    "text-right font-medium tabular-nums whitespace-nowrap shrink-0",
                    amt === 0
                      ? txn.fx_currency
                        ? "text-primary"
                        : "text-secondary"
                      : isInflow
                        ? "text-success"
                        : "text-destructive"
                  );

                  if (effectiveDensity === "compact") {
                    return (
                      <div
                        key={txn.id}
                        onClick={() => openDrawer(txn)}
                        className={cn(
                          "group/row grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 px-3.5 py-2 hover:bg-container-hover cursor-pointer transition-colors text-bodySm",
                          selectedIds.has(txn.id) && "bg-container-inset",
                          selectedTxn?.id === txn.id && "bg-container-hover"
                        )}
                      >
                        {renderRowCheckbox(txn)}
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="hidden sm:inline-flex shrink-0">
                            <BrandAvatar label={merchant} category={cat} size="sm" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-medium text-primary truncate">{merchant}</span>
                              {txn.needs_review && (
                                <Badge variant="warning" className="text-micro py-0 px-1.5">
                                  Review
                                </Badge>
                              )}
                              {txn.is_pending && (
                                <span
                                  className="w-1.5 h-1.5 rounded-full bg-subdued shrink-0"
                                  title="Partial"
                                />
                              )}
                              {txn.nature && (
                                <Badge
                                  variant="info"
                                  className="text-micro py-0 px-1.5 capitalize hidden md:inline-flex"
                                >
                                  {txn.nature.replace("_", " ")}
                                </Badge>
                              )}
                              {(txn.tags ?? []).slice(0, 2).map((t) => (
                                <TagChip key={t.id} name={t.name} color={t.color} className="py-0" />
                              ))}
                            </div>
                            <div className="flex items-center gap-1.5 text-mini text-subdued truncate mt-0.5">
                              <span className="truncate">{accountName(txn.account_id)}</span>
                              <span aria-hidden="true">·</span>
                              <span
                                className="hidden md:inline-flex"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <CategorySelect
                                  variant="pill"
                                  value={cat}
                                  options={categories}
                                  onChange={(nextCat) =>
                                    updateCatMut.mutate({ id: txn.id, category: nextCat })
                                  }
                                />
                              </span>
                              <span className="md:hidden truncate">{cat}</span>
                            </div>
                          </div>
                        </div>
                        <div className={amountClass} data-privacy>
                          <TxnAmount
                            amount={amt}
                            fxCurrency={txn.fx_currency}
                            fxAmount={txn.fx_amount}
                            fxInrAmount={txn.fx_inr_amount}
                            showSign={isInflow}
                          />
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={txn.id}
                      onClick={() => openDrawer(txn)}
                      className={cn(
                        "group/row flex items-center gap-3 px-4 py-3 hover:bg-container-hover cursor-pointer transition-colors text-bodySm",
                        selectedIds.has(txn.id) && "bg-container-inset",
                        selectedTxn?.id === txn.id && "bg-container-hover"
                      )}
                    >
                      {renderRowCheckbox(txn)}
                      <BrandAvatar label={merchant} category={cat} size="md" />

                      {/* Merchant + meta + category */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-primary truncate">{merchant}</span>
                          {txn.needs_review && (
                            <Badge variant="warning" className="text-micro py-0 px-1.5">
                              Review
                            </Badge>
                          )}
                          {txn.is_pending && (
                            <Badge variant="neutral" className="text-micro py-0 px-1.5">
                              Partial
                            </Badge>
                          )}
                          {txn.nature && (
                            <Badge variant="info" className="text-micro py-0 px-1.5 capitalize">
                              {txn.nature.replace("_", " ")}
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-mini text-subdued truncate mt-0.5">
                          <BankBadge institution={accountName(txn.account_id)} size="sm" />
                          <span className="truncate">{accountName(txn.account_id)}</span>
                        </div>
                        <div
                          className="flex items-center gap-1.5 flex-wrap mt-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <ConfidenceIcon
                            userSet={!!txn.user_category}
                            autoSet={!!txn.category && !txn.user_category}
                          />
                          <CategorySelect
                            variant="pill"
                            value={cat}
                            options={categories}
                            onChange={(nextCat) =>
                              updateCatMut.mutate({ id: txn.id, category: nextCat })
                            }
                          />
                          {SIGNAL_TAGS[txn.txn_type] && (
                            <Badge variant={SIGNAL_TAGS[txn.txn_type].variant} className="text-micro py-0 px-1.5">
                              {SIGNAL_TAGS[txn.txn_type].label}
                            </Badge>
                          )}
                          {(txn.source === "sms" || txn.source === "email") && (
                            <Badge variant="info" className="text-micro py-0 px-1.5">
                              {txn.source === "sms" ? "SMS" : "Email"}
                            </Badge>
                          )}
                          {txn.observation_count > 1 && (
                            <Badge variant="info" className="text-micro py-0 px-1.5">
                              {txn.observation_count} sources
                            </Badge>
                          )}
                          {(txn.tags ?? []).map((t) => (
                            <TagChip key={t.id} name={t.name} color={t.color} className="py-0" />
                          ))}
                        </div>
                      </div>

                      <div className={amountClass} data-privacy>
                        <TxnAmount
                          amount={amt}
                          fxCurrency={txn.fx_currency}
                          fxAmount={txn.fx_amount}
                          fxInrAmount={txn.fx_inr_amount}
                          showSign={isInflow}
                        />
                      </div>
                    </div>
                  );
                })}
              </SureWellTable>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      <div className="flex items-center justify-between pt-2 text-xs">
        <span className="text-secondary">
          Page {page} of {totalPages} ({total.toLocaleString("en-IN")} total)
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="p-1.5 rounded-lg bg-container shadow-border-xs disabled:opacity-40"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="p-1.5 rounded-lg bg-container shadow-border-xs disabled:opacity-40"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
          </>
        }
      />

      {/* Floating bulk action bar */}
      {selected.size > 0 && (
        <div className="fixed inset-x-0 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] lg:bottom-6 z-40 flex justify-center px-4 pointer-events-none">
        <div className="pointer-events-auto w-[min(620px,100%)] rounded-xl border border-border-secondary bg-container p-2.5 shadow-border-md finos-dropdown">
          <div className="flex items-center gap-2">
            <span className="px-2 text-xs font-medium text-primary">
              {selected.size} selected
            </span>
            <div className="ml-auto flex items-center gap-1.5">
              <Button onClick={() => setBulkEditOpen(true)}>
                <Tag className="w-3.5 h-3.5" />
                Set category
              </Button>
              {allSelectedManual && (
                <button
                  type="button"
                  disabled={bulkDeleteMut.isPending}
                  onClick={() => {
                    if (
                      window.confirm(
                        `Delete ${selected.size} manually added transaction${selected.size === 1 ? "" : "s"}?`
                      )
                    ) {
                      bulkDeleteMut.mutate();
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-destructive/30 px-3 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/10 disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              )}
              <button
                type="button"
                onClick={clearSelection}
                aria-label="Clear selection"
                className="p-1.5 rounded-lg text-secondary hover:text-primary hover:bg-container-hover"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
        </div>
      )}

      <Drawer
        open={bulkEditOpen}
        onClose={() => setBulkEditOpen(false)}
        title={`Edit ${selected.size} transaction${selected.size === 1 ? "" : "s"}`}
        subtitle="Bulk edit"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-secondary">Category</label>
            <CategorySelect
              variant="field"
              allowEmpty
              placeholder="Choose a category…"
              value={bulkCategory}
              options={categories}
              onChange={setBulkCategory}
              className="w-full"
            />
            <p className="text-mini text-subdued">
              Assigning a category clears needs-review and “not my money” tags on the selected rows.
            </p>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-secondary">Merchant</label>
            <Input value={bulkMerchant} onChange={(e) => setBulkMerchant(e.target.value)} placeholder="Optional merchant" />
            <label className="inline-flex items-center gap-1.5 text-mini text-secondary">
              <input type="checkbox" checked={bulkClearMerchant} onChange={(e) => setBulkClearMerchant(e.target.checked)} />
              Clear merchant on selected
            </label>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-secondary">Notes</label>
            <Input value={bulkNotes} onChange={(e) => setBulkNotes(e.target.value)} placeholder="Optional note" />
            <label className="inline-flex items-center gap-1.5 text-mini text-secondary">
              <input type="checkbox" checked={bulkClearNotes} onChange={(e) => setBulkClearNotes(e.target.checked)} />
              Clear notes on selected
            </label>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-secondary">Tags</label>
            <Select value={bulkTagMode} onChange={(e) => setBulkTagMode(e.target.value as "keep" | "replace" | "add" | "remove" | "clear")}>
              <option value="keep">Leave tags unchanged</option>
              <option value="replace">Replace with one tag</option>
              <option value="add">Add one tag</option>
              <option value="remove">Remove one tag</option>
              <option value="clear">Clear tags</option>
            </Select>
            {(bulkTagMode === "replace" || bulkTagMode === "add" || bulkTagMode === "remove") && (
              <Select value={bulkTagId} onChange={(e) => setBulkTagId(e.target.value)}>
                <option value="">Choose a tag</option>
                {tags.map((tag) => (
                  <option key={tag.id} value={tag.id}>{tag.name}</option>
                ))}
              </Select>
            )}
          </div>
          <label className="inline-flex items-center gap-1.5 text-mini text-secondary">
            <input type="checkbox" checked={bulkReconciled} onChange={(e) => setBulkReconciled(e.target.checked)} />
            Mark selected as reconciled
          </label>
          <button
            type="button"
            disabled={
              (!bulkCategory &&
                !bulkMerchant.trim() &&
                !bulkNotes.trim() &&
                !bulkClearNotes &&
                !bulkClearMerchant &&
                bulkTagMode === "keep" &&
                !bulkReconciled) ||
              bulkCategoryMut.isPending
            }
            onClick={() => bulkCategoryMut.mutate(bulkCategory)}
            className="w-full rounded-lg bg-primary px-3 py-2 text-xs font-medium text-inverse hover:opacity-90 disabled:opacity-50"
          >
            {bulkCategoryMut.isPending ? "Applying…" : `Apply to ${selected.size}`}
          </button>

          {allSelectedManual ? (
            <div className="space-y-2 border-t border-divider pt-3">
              <p className="text-mini text-secondary">Delete selected manual transactions</p>
              <button
                type="button"
                disabled={bulkDeleteMut.isPending}
                onClick={() => {
                  if (
                    window.confirm(
                      `Delete ${selected.size} manually added transaction${selected.size === 1 ? "" : "s"}?`
                    )
                  ) {
                    bulkDeleteMut.mutate();
                  }
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-destructive/30 px-3 py-2 text-xs font-medium text-destructive hover:bg-destructive/10 disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {bulkDeleteMut.isPending ? "Deleting…" : `Delete ${selected.size}`}
              </button>
            </div>
          ) : (
            <p className="border-t border-divider pt-3 text-mini text-subdued">
              Delete is only available for manually added transactions.
            </p>
          )}

          <button
            type="button"
            onClick={() => setBulkEditOpen(false)}
            className="w-full rounded-lg bg-container-inset px-3 py-2 text-xs font-medium text-secondary hover:text-primary"
          >
            Cancel
          </button>
        </div>
      </Drawer>

      {selectedTxn && detailBodyProps && !isWide && (
        <Drawer
          open
          onClose={() => setSelectedTxn(null)}
          title={displayMerchant(selectedTxn)}
          subtitle={formatDate(selectedTxn.txn_date)}
          leading={
            <BrandAvatar
              label={displayMerchant(selectedTxn)}
              category={effectiveCategory(selectedTxn)}
              size="md"
            />
          }
        >
          <TransactionDetailBody {...detailBodyProps} />
        </Drawer>
      )}

      <Modal open={showAddModal} onClose={() => setShowAddModal(false)} title="Add transaction">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!addAccountId || !addAmount || Number(addAmount) <= 0 || !addDescription.trim()) return;
            if (addMode === "transfer" && (!addCounterAccountId || addCounterAccountId === addAccountId)) {
              toast("Select a different destination account for transfer", "error");
              return;
            }
            createTxnMut.mutate();
          }}
          className="space-y-3 text-xs"
        >
          <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-container-inset p-1">
            {(
              [
                { id: "debit", label: "Expense" },
                { id: "credit", label: "Income" },
                { id: "transfer", label: "Transfer" },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setAddMode(m.id)}
                className={cn(
                  "py-1.5 rounded-md font-medium transition-colors",
                  addMode === m.id ? "bg-container text-primary shadow-border-xs" : "text-secondary hover:text-primary"
                )}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>{addMode === "transfer" ? "From account" : "Account"}</Label>
              <Select required value={addAccountId} onChange={(e) => setAddAccountId(e.target.value)}>
                <option value="">Select account…</option>
                {accounts.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.nickname || h.institution || h.id}
                  </option>
                ))}
              </Select>
            </div>
            {addMode === "transfer" ? (
              <div className="space-y-1">
                <Label>To account</Label>
                <Select
                  required
                  value={addCounterAccountId}
                  onChange={(e) => setAddCounterAccountId(e.target.value)}
                >
                  <option value="">Select destination…</option>
                  {accounts
                    .filter((h) => h.id !== addAccountId)
                    .map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.nickname || h.institution || h.id}
                      </option>
                    ))}
                </Select>
              </div>
            ) : (
              <div className="space-y-1">
                <Label>Category</Label>
                <CategorySelect
                  variant="field"
                  value={addCategory}
                  options={categories}
                  onChange={setAddCategory}
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Amount (INR)</Label>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={addAmount}
                onChange={(e) => setAddAmount(e.target.value)}
                placeholder="0.00"
              />
            </div>
            <div className="space-y-1">
              <Label>Date</Label>
              <Input type="date" required value={addDate} onChange={(e) => setAddDate(e.target.value)} />
            </div>
          </div>

          <div className="space-y-1">
            <Label>Description</Label>
            <Input
              required
              value={addDescription}
              onChange={(e) => setAddDescription(e.target.value)}
              placeholder="e.g. Cash lunch, wallet top-up"
            />
          </div>

          <div className="space-y-1">
            <Label>Notes (optional)</Label>
            <Input
              value={addNotes}
              onChange={(e) => setAddNotes(e.target.value)}
              placeholder="Optional note"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setShowAddModal(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createTxnMut.isPending}>
              {createTxnMut.isPending ? "Saving…" : "Add transaction"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
