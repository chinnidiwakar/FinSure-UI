import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Upload, X } from "lucide-react";
import { finosApi } from "@/api/client";
import { displayMerchant, effectiveCategory, formatHoldingType } from "@/api/adapters";
import { Card, InsetWell, InsetCard } from "@/components/ds/Card";
import { Badge } from "@/components/ds/Badge";
import { BankBadge } from "@/components/ds/BankBadge";
import { Progress } from "@/components/ds/Field";
import { EditHoldingButton, DeleteHoldingButton } from "@/components/holdings/HoldingActions";
import { useToast } from "@/components/ds/Toast";
import { creditUtilization, maskedAccount } from "@/components/holdings/holdingModel";
import { formatCurrency, formatDate, toNumber } from "@/lib/format";
import { cn } from "@/lib/cn";

export function AccountDetailContent({
  id,
  embedded = false,
  onClose,
}: {
  id: string;
  embedded?: boolean;
  onClose?: () => void;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [valAmount, setValAmount] = useState("");
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);

  useEffect(() => {
    setValAmount("");
    setUploadMsg(null);
  }, [id]);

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
    onError: (err: Error) => toast(err.message || "Could not update valuation", "error"),
  });

  const autoValMut = useMutation({
    mutationFn: () => finosApi.autoValuation(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["holdings"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: Error) => toast(err.message || "Auto-valuation failed", "error"),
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
    e.target.value = "";
  };

  if (isLoading) {
    return <div className="h-64 rounded-xl bg-container shadow-border-xs finos-skeleton" />;
  }

  if (!account) {
    return (
      <Card className="p-8 text-center space-y-2">
        <div className="text-sm font-medium">Account not found</div>
        {!embedded && (
          <Link to="/accounts" className="text-xs text-secondary hover:text-primary finos-link">
            Back to accounts
          </Link>
        )}
      </Card>
    );
  }

  return (
    <div className={cn("space-y-6", !embedded && "finos-page-enter")}>
      <div className="flex items-center gap-3">
        {!embedded && (
          <Link
            to="/accounts"
            className="p-1.5 rounded-lg bg-container shadow-border-xs text-secondary hover:text-primary"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
        )}
        <BankBadge
          institution={account.institution}
          fallbackLabel={account.nickname}
          holdingType={account.holding_type}
          metal={typeof account.metadata?.metal === "string" ? account.metadata.metal : null}
        />
        <div className="min-w-0 flex-1">
          <h1 className={cn("font-medium tracking-tight truncate", embedded ? "text-lg" : "text-2xl")}>
            {account.nickname}
          </h1>
          <p className="text-xs text-secondary">
            {account.institution ? `${account.institution} · ` : ""}
            {formatHoldingType(account.holding_type)}
            {maskedAccount(account.metadata) ? ` · ${maskedAccount(account.metadata)}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <EditHoldingButton holding={account} alwaysVisible />
          <DeleteHoldingButton holding={account} alwaysVisible />
          {embedded && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close details"
              className="shrink-0 rounded-lg p-1.5 text-secondary hover:text-primary"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className={cn("grid grid-cols-1 gap-6", !embedded && "lg:grid-cols-3")}>
        <Card className={cn("p-5 space-y-4", !embedded && "lg:col-span-2")}>
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs font-medium text-secondary">Current balance</div>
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
                <div className="mt-1 text-mini text-subdued">
                  As of {formatDate(account.balance_as_of)}
                </div>
              )}
            </div>
            <Badge variant={account.is_asset ? "success" : "destructive"}>
              {account.is_asset ? "Asset" : "Liability"}
            </Badge>
          </div>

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
            {(account.holding_type === "gold" || account.holding_type === "nps") && (
              <button
                type="button"
                disabled={autoValMut.isPending}
                onClick={() => autoValMut.mutate()}
                className="px-3 py-1.5 rounded-lg bg-container-inset hover:bg-container-inset-hover text-xs font-medium"
              >
                {autoValMut.isPending ? "Pricing..." : "Auto-price live"}
              </button>
            )}
          </form>

          {(() => {
            const m = (account.metadata ?? {}) as Record<string, unknown>;
            const util =
              account.holding_type === "credit_card"
                ? creditUtilization(account.current_balance, m)
                : null;
            const rows: { label: string; value: React.ReactNode }[] = [];
            if (m.ifsc_code) rows.push({ label: "IFSC", value: <span className="font-mono">{String(m.ifsc_code)}</span> });
            if (m.account_number)
              rows.push({
                label: "Account number",
                value: <span className="font-mono">•••• {String(m.account_number).slice(-4)}</span>,
              });
            if (m.statement_day)
              rows.push({ label: "Statement day", value: String(m.statement_day) });
            if (m.due_days_after_statement)
              rows.push({ label: "Payment due", value: `${m.due_days_after_statement} days after statement` });
            if (m.principal_amount)
              rows.push({
                label: "Principal",
                value: <span data-privacy>{formatCurrency(String(m.principal_amount))}</span>,
              });
            if (m.interest_rate)
              rows.push({ label: "Interest rate", value: `${m.interest_rate}% p.a.` });
            if (m.maturity_date)
              rows.push({ label: "Matures", value: formatDate(String(m.maturity_date)) });
            if (m.opening_date)
              rows.push({ label: "Opened", value: formatDate(String(m.opening_date)) });
            if (m.scheme_code)
              rows.push({ label: "Scheme code", value: <span className="font-mono">{String(m.scheme_code)}</span> });
            if (m.tier) rows.push({ label: "Tier", value: String(m.tier) });
            if (m.quantity_grams)
              rows.push({ label: "Quantity", value: `${Number(m.quantity_grams).toFixed(4)} g` });
            if (m.purity) rows.push({ label: "Purity", value: String(m.purity) });
            if (m.platform) rows.push({ label: "Platform", value: String(m.platform) });

            if (!util && rows.length === 0) return null;

            return (
              <div className="pt-3 border-t border-divider space-y-2">
                {util && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-mini text-secondary">
                      <span>{util.pct.toFixed(1)}% utilized</span>
                      <span data-privacy>Limit {formatCurrency(util.limit)}</span>
                    </div>
                    <Progress value={util.pct} tone="auto" />
                  </div>
                )}
                {rows.length > 0 && (
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                    {rows.map((r) => (
                      <React.Fragment key={r.label}>
                        <span className="text-secondary">{r.label}</span>
                        <span className="text-right font-medium text-primary">{r.value}</span>
                      </React.Fragment>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}
        </Card>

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
          <Link
            to="/settings?tab=ingest"
            className="block text-center text-mini text-secondary hover:text-primary finos-link"
          >
            Or use the full upload flow →
          </Link>
        </Card>
      </div>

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
                    <div className="text-mini text-subdued">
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
