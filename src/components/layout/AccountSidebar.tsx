import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, ChevronsUpDown, Plus } from "lucide-react";
import { finosApi } from "@/api/client";
import { formatHoldingType, groupHoldings } from "@/api/adapters";
import { formatCurrency } from "@/lib/format";
import { SegmentedTabs } from "@/components/ds/Tabs";
import { PastelAvatar } from "@/components/ds/Card";
import { cn } from "@/lib/cn";

const ACTIVE_OUTLINES = [
  "ring-1 ring-inset ring-emerald-500/60 bg-emerald-500/[0.04]",
  "ring-1 ring-inset ring-blue-500/60 bg-blue-500/[0.04]",
  "ring-1 ring-inset ring-violet-500/60 bg-violet-500/[0.04]",
  "ring-1 ring-inset ring-amber-500/60 bg-amber-500/[0.04]",
  "ring-1 ring-inset ring-rose-500/60 bg-rose-500/[0.04]",
  "ring-1 ring-inset ring-teal-500/60 bg-teal-500/[0.04]",
];

function accountOutline(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return ACTIVE_OUTLINES[Math.abs(hash) % ACTIVE_OUTLINES.length];
}

export function AccountSidebar({
  onNavigate,
  onNewAccount,
}: {
  onNavigate?: () => void;
  onNewAccount?: () => void;
}) {
  const location = useLocation();
  const [tab, setTab] = useState<"all" | "assets" | "debts">("all");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const { data: holdings = [], isLoading } = useQuery({
    queryKey: ["holdings"],
    queryFn: () => finosApi.holdings(false),
    staleTime: 30_000,
  });

  const groups = groupHoldings(holdings, tab);

  const toggleGroup = (key: string) => {
    setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const allCollapsed = groups.length > 0 && groups.every((g) => collapsed[g.key]);
  const toggleAll = () => {
    const nextState = !allCollapsed;
    const next: Record<string, boolean> = {};
    groups.forEach((g) => {
      next[g.key] = nextState;
    });
    setCollapsed(next);
  };

  return (
    <div className="flex flex-col h-full bg-surface select-none">
      <div className="px-4 pt-3.5 pb-2 space-y-3">
        <SegmentedTabs
          fullWidth
          size="xs"
          value={tab}
          onChange={setTab}
          items={[
            { id: "all", label: "All" },
            { id: "assets", label: "Assets" },
            { id: "debts", label: "Debts" },
          ]}
        />

        <div className="flex items-center justify-between pt-0.5">
          {onNewAccount ? (
            <button
              type="button"
              onClick={onNewAccount}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:opacity-75 transition-opacity"
            >
              <Plus className="w-3.5 h-3.5 text-secondary" />
              <span>
                {tab === "debts" ? "New debt" : tab === "assets" ? "New asset" : "New account"}
              </span>
            </button>
          ) : (
            <span className="text-xs font-medium text-secondary">Accounts</span>
          )}

          <button
            type="button"
            onClick={toggleAll}
            title={allCollapsed ? "Expand all" : "Collapse all"}
            className="p-1 rounded-md text-secondary hover:text-primary hover:bg-surface-hover border border-border-subdued transition-colors"
          >
            <ChevronsUpDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-1 space-y-3">
        {isLoading ? (
          <div className="space-y-2 p-1">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-9 rounded-lg bg-container-inset animate-pulse" />
            ))}
          </div>
        ) : groups.length === 0 ? (
          <div className="p-4 text-center text-xs text-secondary">
            No {tab === "all" ? "accounts" : tab} found.
          </div>
        ) : (
          groups.map((group) => {
            const isClosed = !!collapsed[group.key];
            return (
              <div key={group.key} className="space-y-1">
                <button
                  type="button"
                  onClick={() => toggleGroup(group.key)}
                  className="w-full flex items-center justify-between px-2 py-2 text-[13px] font-semibold text-primary hover:bg-surface-hover rounded-xl transition-colors"
                >
                  <span className="flex items-center gap-1.5 truncate">
                    {isClosed ? (
                      <ChevronRight className="w-3.5 h-3.5 shrink-0 text-secondary" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 shrink-0 text-secondary" />
                    )}
                    <span className="truncate">{group.label}</span>
                  </span>
                  <span className="tabular-nums text-[13px] font-medium" data-privacy>
                    {formatCurrency(group.total)}
                  </span>
                </button>

                {!isClosed && (
                  <div className="space-y-0.5 pl-1 animate-[finsure-enter_180ms_ease-out_both]">
                    {group.accounts.map((acc) => {
                      const isActive = location.pathname === `/accounts/${acc.id}`;
                      return (
                        <Link
                          key={acc.id}
                          to={`/accounts/${acc.id}`}
                          onClick={onNavigate}
                          className={cn(
                            "flex items-center justify-between gap-2.5 px-2.5 py-2.5 rounded-xl transition-all duration-200 finos-interactive",
                            isActive
                              ? cn("bg-container shadow-border-xs", accountOutline(acc.id))
                              : "hover:bg-surface-hover"
                          )}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <PastelAvatar label={acc.institution || acc.nickname} size="sm" />
                            <div className="min-w-0">
                              <div className="truncate text-[13px] font-medium text-primary leading-tight">
                                {acc.nickname}
                              </div>
                              <div className="truncate text-[11px] text-subdued leading-tight mt-0.5">
                                {acc.institution || formatHoldingType(acc.holding_type)}
                              </div>
                            </div>
                          </div>
                          <span
                            className={cn(
                              "tabular-nums shrink-0 text-[13px] font-medium",
                              !acc.is_asset ? "text-destructive" : "text-primary"
                            )}
                            data-privacy
                          >
                            {formatCurrency(acc.current_balance, acc.currency)}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <div className="p-3 border-t border-divider">
        <Link
          to="/accounts"
          onClick={onNavigate}
          className="block w-full text-center text-xs font-medium text-secondary hover:text-primary py-1.5 rounded-lg hover:bg-surface-hover transition-colors"
        >
          Manage all accounts
        </Link>
      </div>
    </div>
  );
}
