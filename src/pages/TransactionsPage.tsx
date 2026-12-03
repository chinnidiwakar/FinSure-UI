import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Search, X, ChevronLeft, ChevronRight, Filter } from "lucide-react";
import { finosApi } from "@/api/client";
import { displayMerchant, effectiveCategory } from "@/api/adapters";
import type { TransactionRead } from "@/api/types";
import { Card, InsetWell, InsetCard, PastelAvatar, SureWellTable } from "@/components/ds/Card";
import { CategorySelect } from "@/components/ds/CategorySelect";
import { Badge } from "@/components/ds/Badge";
import { formatCurrency, formatDate, toNumber } from "@/lib/format";
import { cn } from "@/lib/cn";

export function TransactionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const [txnIdFilter, setTxnIdFilter] = useState(searchParams.get("txn_id") ?? "");
  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [categoryFilter, setCategoryFilter] = useState(searchParams.get("category") ?? "");
  const [accountFilter, setAccountFilter] = useState(searchParams.get("account_id") ?? "");
  const [needsReview, setNeedsReview] = useState(
    searchParams.get("needs_review") === "true"
  );
  const [page, setPage] = useState(1);
  const [selectedTxn, setSelectedTxn] = useState<TransactionRead | null>(null);
  const [notesDraft, setNotesDraft] = useState("");

  const { data: accounts = [] } = useQuery({
    queryKey: ["holdings", "accounts"],
    queryFn: () => finosApi.holdings(true),
  });

  const { data: categories = [] } = useQuery({
    queryKey: ["categories", "standard"],
    queryFn: finosApi.standardCategories,
  });

  const { data: txnsPage, isLoading } = useQuery({
    queryKey: [
      "transactions",
      { txnIdFilter, search, categoryFilter, accountFilter, needsReview, page },
    ],
    queryFn: () =>
      finosApi.transactions({
        txn_id: txnIdFilter || undefined,
        search: search || undefined,
        categories: categoryFilter ? [categoryFilter] : undefined,
        account_id: accountFilter || undefined,
        needs_review: needsReview || undefined,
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
  });

  const updateNotesMut = useMutation({
    mutationFn: ({ id, notes }: { id: string; notes: string | null }) =>
      finosApi.updateTransactionNotes(id, notes),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      setSelectedTxn(updated);
    },
  });

  const items = txnsPage?.items ?? [];
  const total = txnsPage?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / 50));

  const pageInflow = items.reduce(
    (s, t) => (toNumber(t.amount) > 0 ? s + toNumber(t.amount) : s),
    0
  );
  const pageOutflow = items.reduce(
    (s, t) => (toNumber(t.amount) < 0 ? s + Math.abs(toNumber(t.amount)) : s),
    0
  );

  // Group transactions by date (Sure's signature date-grouped wells)
  const dateGroups = useMemo(() => {
    const map = new Map<string, { date: string; net: number; txns: TransactionRead[] }>();
    for (const t of items) {
      const existing = map.get(t.txn_date);
      const amt = toNumber(t.amount);
      if (existing) {
        existing.txns.push(t);
        existing.net += amt;
      } else {
        map.set(t.txn_date, { date: t.txn_date, net: amt, txns: [t] });
      }
    }
    return Array.from(map.values());
  }, [items]);

  const accountName = (id: string) =>
    accounts.find((a) => a.id === id)?.nickname ?? "Account";

  const openDrawer = (txn: TransactionRead) => {
    setSelectedTxn(txn);
    setNotesDraft(txn.notes ?? "");
  };

  return (
    <div className="space-y-6 finos-page-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Transactions</h1>
          <p className="text-sm text-secondary">
            Search, filter, and categorize your FinOS ledger
          </p>
        </div>
        <a
          href={finosApi.transactionsExportUrl({
            search: search || undefined,
            account_id: accountFilter || undefined,
            needs_review: needsReview || undefined,
          })}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-container shadow-border-xs text-primary hover:bg-container-hover self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </a>
      </div>

      {/* 3-Column Summary Bar (Sure style) */}
      <InsetWell className="grid grid-cols-1 sm:grid-cols-3 gap-1">
        <InsetCard className="p-4">
          <div className="text-xs text-secondary">Total transactions</div>
          <div className="mt-1 text-xl font-semibold tabular-nums">
            {total.toLocaleString("en-IN")}
          </div>
        </InsetCard>
        <InsetCard className="p-4">
          <div className="text-xs text-secondary">Page inflows</div>
          <div className="mt-1 text-xl font-semibold tabular-nums text-success" data-privacy>
            {formatCurrency(pageInflow)}
          </div>
        </InsetCard>
        <InsetCard className="p-4">
          <div className="text-xs text-secondary">Page outflows</div>
          <div className="mt-1 text-xl font-semibold tabular-nums text-destructive" data-privacy>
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
            className="w-full pl-9 pr-8 py-2 rounded-lg bg-container border border-border-secondary text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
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

        <select
          value={accountFilter}
          onChange={(e) => {
            setAccountFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg bg-container border border-border-secondary text-xs font-medium"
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
          className="min-w-[170px]"
        />

        <button
          type="button"
          onClick={() => {
            setNeedsReview((r) => !r);
            setPage(1);
          }}
          className={cn(
            "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors",
            needsReview
              ? "bg-amber-500/15 border-amber-500/30 text-warning"
              : "bg-container border-border-secondary text-secondary hover:text-primary"
          )}
        >
          <Filter className="w-3.5 h-3.5" />
          Needs review
        </button>

        {(txnIdFilter || search || categoryFilter || accountFilter || needsReview) && (
          <button
            type="button"
            onClick={() => {
              setTxnIdFilter("");
              setSearch("");
              setCategoryFilter("");
              setAccountFilter("");
              setNeedsReview(false);
              setSearchParams({});
              setPage(1);
            }}
            className="px-2.5 py-2 text-xs text-secondary hover:text-primary underline"
          >
            Reset
          </button>
        )}
      </div>

      {/* Date-grouped Sure Inset Well Tables */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 rounded-xl bg-container-inset animate-pulse finos-skeleton" />
          ))}
        </div>
      ) : dateGroups.length === 0 ? (
        <Card className="p-12 text-center text-sm text-secondary">
          No transactions match your filters.
        </Card>
      ) : (
        <div className="space-y-4">
          {dateGroups.map((group) => (
            <SureWellTable
              key={group.date}
              header={
                <div className="flex items-center justify-between">
                  <span>
                    {formatDate(group.date)} · {group.txns.length}
                  </span>
                  <span className="tabular-nums" data-privacy>
                    {formatCurrency(group.net, "INR", { showSign: group.net > 0 })}
                  </span>
                </div>
              }
            >
              {group.txns.map((txn) => {
                const amt = toNumber(txn.amount);
                const isInflow = amt > 0;
                const cat = effectiveCategory(txn);
                const merchant = displayMerchant(txn);

                return (
                  <div
                    key={txn.id}
                    onClick={() => openDrawer(txn)}
                    className="grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-3 px-4 py-3 items-center hover:bg-container-hover cursor-pointer transition-colors text-[13px]"
                  >
                    <div className="md:col-span-6 flex items-center gap-3 min-w-0">
                      <PastelAvatar label={merchant} size="md" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-primary truncate">{merchant}</span>
                          {txn.needs_review && (
                            <Badge variant="warning" className="text-[10px] py-0 px-1.5">
                              Review
                            </Badge>
                          )}
                          {txn.is_pending && (
                            <Badge variant="neutral" className="text-[10px] py-0 px-1.5">
                              Pending
                            </Badge>
                          )}
                        </div>
                        <div className="text-[11px] text-subdued truncate">
                          {accountName(txn.account_id)}
                        </div>
                      </div>
                    </div>

                    <div
                      className="md:col-span-4"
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
                    </div>

                    <div
                      className={cn(
                        "md:col-span-2 text-right font-medium tabular-nums",
                        isInflow ? "text-success" : "text-destructive"
                      )}
                      data-privacy
                    >
                      {formatCurrency(amt, "INR", { showSign: isInflow })}
                    </div>
                  </div>
                );
              })}
            </SureWellTable>
          ))}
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

      {/* Transaction Detail Slide-over Drawer */}
      {selectedTxn && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setSelectedTxn(null)}
          />
          <div className="relative w-full max-w-md bg-container h-full shadow-border-md z-10 flex flex-col border-l border-divider">
            <div className="px-5 py-4 border-b border-divider flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <PastelAvatar label={displayMerchant(selectedTxn)} size="md" />
                <div className="min-w-0">
                  <h2 className="text-base font-medium truncate">
                    {displayMerchant(selectedTxn)}
                  </h2>
                  <p className="text-xs text-secondary">{formatDate(selectedTxn.txn_date)}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTxn(null)}
                className="p-1.5 rounded-lg text-secondary hover:text-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-sm">
              <div className="p-4 rounded-xl bg-container-inset border border-border-subdued flex items-center justify-between">
                <span className="text-xs text-secondary">Amount</span>
                <span
                  className={cn(
                    "text-2xl font-semibold tabular-nums",
                    toNumber(selectedTxn.amount) > 0 ? "text-success" : "text-destructive"
                  )}
                  data-privacy
                >
                  {formatCurrency(selectedTxn.amount, "INR", {
                    showSign: toNumber(selectedTxn.amount) > 0,
                  })}
                </span>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-secondary">Category</label>
                <CategorySelect
                  variant="field"
                  value={effectiveCategory(selectedTxn)}
                  options={categories}
                  onChange={(nextCat) =>
                    updateCatMut.mutate({
                      id: selectedTxn.id,
                      category: nextCat,
                    })
                  }
                  className="w-full"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-secondary">Notes</label>
                <textarea
                  rows={3}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Add a note..."
                  className="w-full rounded-lg bg-surface border border-border-secondary px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  disabled={updateNotesMut.isPending}
                  onClick={() =>
                    updateNotesMut.mutate({
                      id: selectedTxn.id,
                      notes: notesDraft.trim() || null,
                    })
                  }
                  className="px-3.5 py-1.5 rounded-lg bg-primary text-inverse text-xs font-medium hover:opacity-90 disabled:opacity-50"
                >
                  {updateNotesMut.isPending ? "Saving..." : "Save note"}
                </button>
              </div>

              <div className="space-y-2 pt-3 border-t border-divider text-xs">
                <div className="flex justify-between">
                  <span className="text-secondary">Account</span>
                  <span className="font-medium">{accountName(selectedTxn.account_id)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-secondary">Type</span>
                  <span className="font-medium">{selectedTxn.txn_type}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-secondary">Source</span>
                  <span className="font-medium">{selectedTxn.source}</span>
                </div>
                <div className="space-y-1">
                  <span className="text-secondary">Raw Description</span>
                  <div className="p-2.5 rounded-lg bg-container-inset font-mono text-[11px] break-all">
                    {selectedTxn.description_raw}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
