import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Upload } from "lucide-react";
import { finosApi } from "@/api/client";
import { displayMerchant, effectiveCategory, formatHoldingType } from "@/api/adapters";
import { Card, InsetWell, InsetCard } from "@/components/ds/Card";
import { Badge } from "@/components/ds/Badge";
import { formatCurrency, formatDate, toNumber } from "@/lib/format";
import { cn } from "@/lib/cn";

export function AccountDetailPage() {
  const { id = "" } = useParams();
  const queryClient = useQueryClient();

  const [valAmount, setValAmount] = useState("");
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);

  const { data: account, isLoading } = useQuery({
    queryKey: ["holdings", id],
    queryFn: () => finosApi.holding(id),
    enabled: !!id,
  });

  const { data: txnsPage } = useQuery({
    queryKey: ["transactions", { account_id: id, page: 1 }],
    queryFn: () => finosApi.transactions({ account_id: id, page: 1, page_size: 25 }),
    enabled: !!id,
  });

  const valuationMut = useMutation({
    mutationFn: () => finosApi.addValuation(id, valAmount),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["holdings"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setValAmount("");
    },
  });

  const uploadMut = useMutation({
    mutationFn: (file: File) => finosApi.uploadStatement(id, file),
    onSuccess: () => {
      setUploadMsg("Statement uploaded and queued for parsing.");
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
    },
    onError: (err: Error) => setUploadMsg(err.message),
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) uploadMut.mutate(f);
  };

  if (isLoading) {
    return <div className="h-64 rounded-xl bg-container shadow-border-xs animate-pulse finos-skeleton" />;
  }

  if (!account) {
    return (
      <Card className="p-8 text-center space-y-2">
        <div className="text-sm font-medium">Account not found</div>
        <Link to="/accounts" className="text-xs text-secondary hover:text-primary underline">
          Back to accounts
        </Link>
      </Card>
    );
  }

  return (
    <div className="space-y-6 finos-page-enter">
      <div className="flex items-center gap-3">
        <Link
          to="/accounts"
          className="p-1.5 rounded-lg bg-container shadow-border-xs text-secondary hover:text-primary"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-medium tracking-tight">{account.nickname}</h1>
          <p className="text-xs text-secondary">
            {account.institution ? `${account.institution} · ` : ""}
            {formatHoldingType(account.holding_type)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-5 lg:col-span-2 space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs font-medium uppercase tracking-wider text-secondary">
                Current Balance
              </div>
              <div
                className={cn(
                  "mt-1 text-3xl font-medium tabular-nums",
                  !account.is_asset && "text-destructive"
                )}
                data-privacy
              >
                {formatCurrency(account.current_balance, account.currency)}
              </div>
              {account.balance_as_of && (
                <div className="mt-1 text-[11px] text-subdued">
                  As of {formatDate(account.balance_as_of)}
                </div>
              )}
            </div>
            <Badge variant={account.is_asset ? "success" : "destructive"}>
              {account.is_asset ? "Asset" : "Liability"}
            </Badge>
          </div>

          {/* Update Balance / Valuation */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (valAmount) valuationMut.mutate();
            }}
            className="pt-3 border-t border-divider flex flex-wrap items-center gap-2"
          >
            <input
              type="number"
              step="0.01"
              value={valAmount}
              onChange={(e) => setValAmount(e.target.value)}
              placeholder="Update balance..."
              className="rounded-lg bg-surface border border-border-secondary px-3 py-1.5 text-xs w-44"
            />
            <button
              type="submit"
              disabled={valuationMut.isPending || !valAmount}
              className="px-3 py-1.5 rounded-lg bg-primary text-inverse text-xs font-medium hover:opacity-90 disabled:opacity-50"
            >
              {valuationMut.isPending ? "Updating..." : "Update balance"}
            </button>
          </form>
        </Card>

        {/* Statement Upload */}
        <Card className="p-5 space-y-3">
          <div className="text-sm font-medium">Import Statement</div>
          <p className="text-xs text-secondary">
            Upload a PDF, CSV, or XLSX bank/card statement for this account.
          </p>
          <label className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-dashed border-border-primary bg-container-inset hover:bg-container-inset-hover cursor-pointer text-xs font-medium">
            <Upload className="w-4 h-4 text-secondary" />
            <span>{uploadMut.isPending ? "Uploading..." : "Choose statement file"}</span>
            <input
              type="file"
              accept=".pdf,.csv,.xlsx,.txt"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
          {uploadMsg && <div className="text-xs text-secondary">{uploadMsg}</div>}
        </Card>
      </div>

      {/* Account Transactions */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium">Account Activity</h2>
          <Link
            to={`/transactions?account_id=${account.id}`}
            className="text-xs font-medium text-secondary hover:text-primary"
          >
            Open in Transactions
          </Link>
        </div>

        <InsetWell className="space-y-0.5">
          {(txnsPage?.items ?? []).length === 0 ? (
            <div className="py-8 text-center text-xs text-secondary">
              No transactions for this account yet.
            </div>
          ) : (
            txnsPage!.items.map((txn) => {
              const amt = toNumber(txn.amount);
              const isInflow = amt > 0;
              return (
                <InsetCard
                  key={txn.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-primary truncate">
                      {displayMerchant(txn)}
                    </div>
                    <div className="text-[11px] text-subdued">
                      {formatDate(txn.txn_date, "short")} · {effectiveCategory(txn)}
                    </div>
                  </div>
                  <span
                    className={cn(
                      "font-medium tabular-nums shrink-0",
                      isInflow ? "text-success" : "text-destructive"
                    )}
                    data-privacy
                  >
                    {formatCurrency(amt, account.currency, { showSign: isInflow })}
                  </span>
                </InsetCard>
              );
            })
          )}
        </InsetWell>
      </Card>
    </div>
  );
}
