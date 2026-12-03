import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";
import { finosApi } from "@/api/client";
import { formatHoldingType, groupHoldings } from "@/api/adapters";
import { Card, InsetWell, InsetCard } from "@/components/ds/Card";
import { Badge } from "@/components/ds/Badge";
import { formatCurrency, formatDate } from "@/lib/format";
import { cn } from "@/lib/cn";

const HOLDING_TYPES = [
  "savings_account",
  "current_account",
  "credit_card",
  "wallet",
  "fd",
  "stock",
  "mutual_fund",
  "etf",
  "us_stock",
  "nps",
  "epf",
  "ppf",
  "gold",
  "other",
];

export function AccountsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [showNew, setShowNew] = useState(searchParams.get("new") === "1");

  const [nickname, setNickname] = useState("");
  const [institution, setInstitution] = useState("");
  const [holdingType, setHoldingType] = useState("savings_account");
  const [isAsset, setIsAsset] = useState(true);

  const { data: holdings = [], isLoading } = useQuery({
    queryKey: ["holdings"],
    queryFn: () => finosApi.holdings(false),
  });

  const createMut = useMutation({
    mutationFn: () =>
      finosApi.createHolding({
        holding_type: holdingType,
        nickname,
        institution: institution || undefined,
        currency: "INR",
        is_asset: holdingType === "credit_card" ? false : isAsset,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["holdings"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setNickname("");
      setInstitution("");
      setShowNew(false);
      setSearchParams({});
    },
  });

  const groups = groupHoldings(holdings, "all");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nickname.trim()) return;
    createMut.mutate();
  };

  return (
    <div className="space-y-6 finos-page-enter">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium tracking-tight">Accounts</h1>
          <p className="text-sm text-secondary">
            All bank accounts, credit cards, deposits, and investments
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNew(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-primary text-inverse hover:opacity-90"
        >
          <Plus className="w-3.5 h-3.5" />
          New account
        </button>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 rounded-xl bg-container shadow-border-xs animate-pulse finos-skeleton" />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => (
            <Card key={group.key} className="p-4 space-y-3">
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-medium">{group.label}</h2>
                  <Badge variant="neutral">{group.accounts.length}</Badge>
                </div>
                <span className="text-sm font-medium tabular-nums" data-privacy>
                  {formatCurrency(group.total)}
                </span>
              </div>

              <InsetWell className="space-y-0.5">
                {group.accounts.map((acc) => (
                  <Link key={acc.id} to={`/accounts/${acc.id}`}>
                    <InsetCard className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-container-hover transition-colors">
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-primary truncate">
                          {acc.nickname}
                        </div>
                        <div className="text-[11px] text-subdued">
                          {acc.institution || formatHoldingType(acc.holding_type)}
                          {acc.balance_as_of ? ` · Updated ${formatDate(acc.balance_as_of, "short")}` : ""}
                        </div>
                      </div>
                      <span
                        className={cn(
                          "text-sm font-medium tabular-nums shrink-0",
                          !acc.is_asset && "text-destructive"
                        )}
                        data-privacy
                      >
                        {formatCurrency(acc.current_balance, acc.currency)}
                      </span>
                    </InsetCard>
                  </Link>
                ))}
              </InsetWell>
            </Card>
          ))}
        </div>
      )}

      {/* New Account Modal */}
      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setShowNew(false)}
          />
          <Card className="relative z-10 w-full max-w-md p-6 space-y-4 shadow-border-md">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-medium">New Account</h2>
              <button
                type="button"
                onClick={() => setShowNew(false)}
                className="p-1 rounded-lg text-secondary hover:text-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-sm">
              <div className="space-y-1">
                <label className="text-xs font-medium text-secondary">Account Name</label>
                <input
                  type="text"
                  required
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="e.g. HDFC Savings"
                  className="w-full rounded-lg bg-surface border border-border-secondary px-3 py-2 text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-secondary">Institution</label>
                <input
                  type="text"
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  placeholder="e.g. HDFC Bank"
                  className="w-full rounded-lg bg-surface border border-border-secondary px-3 py-2 text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-secondary">Type</label>
                <select
                  value={holdingType}
                  onChange={(e) => {
                    setHoldingType(e.target.value);
                    setIsAsset(e.target.value !== "credit_card");
                  }}
                  className="w-full rounded-lg bg-surface border border-border-secondary px-3 py-2 text-sm"
                >
                  {HOLDING_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {formatHoldingType(t)}
                    </option>
                  ))}
                </select>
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
                  disabled={createMut.isPending}
                  className="px-4 py-1.5 rounded-lg text-xs font-medium bg-primary text-inverse hover:opacity-90 disabled:opacity-50"
                >
                  {createMut.isPending ? "Creating..." : "Create account"}
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
