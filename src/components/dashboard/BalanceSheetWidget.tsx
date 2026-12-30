import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { HoldingRead } from "@/api/types";
import { groupHoldings } from "@/api/adapters";
import { CollapsibleCard, InstitutionAvatar, SureWellTable } from "@/components/ds/Card";
import { useDashboardWidgetChrome } from "@/components/dashboard/DashboardWidgetContext";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/cn";

// Category ramp pulled from the theme's chart tokens so bars follow light/dark.
const BAR_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-7)",
  "var(--chart-3)",
  "var(--chart-5)",
  "var(--chart-8)",
  "var(--color-text-secondary)",
];

/** Sure's 5-tick vertical weight indicator */
function WeightTicks({ pct, color }: { pct: number; color: string }) {
  const filled = Math.max(1, Math.min(5, Math.round((pct / 100) * 5)));
  return (
    <div className="inline-flex items-end gap-[2px] h-3">
      {[1, 2, 3, 4, 5].map((tick) => (
        <span
          key={tick}
          className="w-[2.5px] h-2.5 rounded-full"
          style={{
            backgroundColor: tick <= filled ? color : "var(--color-border-secondary)",
          }}
        />
      ))}
    </div>
  );
}

export function BalanceSheetWidget({ accounts }: { accounts: HoldingRead[] }) {
  const chrome = useDashboardWidgetChrome();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [allExpanded, setAllExpanded] = useState(false);

  const assetGroups = groupHoldings(accounts, "assets");
  const debtGroups = groupHoldings(accounts, "debts");

  const totalAssets = assetGroups.reduce((s, g) => s + g.total, 0);
  const totalDebts = debtGroups.reduce((s, g) => s + Math.abs(g.total), 0);

  const toggleAll = () => {
    const next = !allExpanded;
    setAllExpanded(next);
    const map: Record<string, boolean> = {};
    [...assetGroups, ...debtGroups].forEach((g) => {
      map[`${g.isAsset}-${g.key}`] = next;
    });
    setExpanded(map);
  };

  const renderSection = (
    title: string,
    total: number,
    groups: ReturnType<typeof groupHoldings>,
    isDebt = false
  ) => {
    const denom = total > 0 ? total : 1;
    return (
      <div className="space-y-3">
        <div className="flex items-baseline justify-between">
          <span className="text-bodySm font-medium text-primary">{title}</span>
          <span
            className={cn(
              "text-base font-semibold tabular-nums",
              isDebt && total > 0 && "text-destructive"
            )}
            data-privacy
          >
            {formatCurrency(total)}
          </span>
        </div>

        {groups.length > 0 && total > 0 && (
          <div className="space-y-2">
            <div className="h-1.5 w-full rounded-full bg-container-inset overflow-hidden flex gap-0.5">
              {groups.map((g, idx) => {
                const pct = (Math.abs(g.total) / denom) * 100;
                if (pct < 0.5) return null;
                return (
                  <div
                    key={g.key}
                    style={{
                      width: `${pct}%`,
                      backgroundColor: isDebt
                        ? "var(--color-destructive)"
                        : BAR_COLORS[idx % BAR_COLORS.length],
                    }}
                    className="h-full first:rounded-l-full last:rounded-r-full"
                  />
                );
              })}
            </div>

            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {groups.slice(0, 6).map((g, idx) => {
                const pct = (Math.abs(g.total) / denom) * 100;
                return (
                  <div
                    key={g.key}
                    className="flex items-center gap-1.5 text-mini text-secondary"
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{
                        backgroundColor: isDebt
                          ? "var(--color-destructive)"
                          : BAR_COLORS[idx % BAR_COLORS.length],
                      }}
                    />
                    <span>{g.label}</span>
                    <span className="text-subdued tabular-nums">{pct.toFixed(0)}%</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <SureWellTable
          header={
            <div className="grid grid-cols-12 items-center">
              <span className="col-span-6">Name</span>
              <span className="col-span-3 text-right">Weight</span>
              <span className="col-span-3 text-right">Value</span>
            </div>
          }
        >
          {groups.length === 0 ? (
            <div className="px-4 py-3 text-xs text-subdued">None</div>
          ) : (
            groups.map((g, idx) => {
              const id = `${g.isAsset}-${g.key}`;
              const isOpen = !!expanded[id];
              const pct = total > 0 ? (Math.abs(g.total) / denom) * 100 : 0;
              const color = isDebt ? "var(--color-destructive)" : BAR_COLORS[idx % BAR_COLORS.length];

              return (
                <div key={id}>
                  <button
                    type="button"
                    onClick={() => setExpanded((p) => ({ ...p, [id]: !p[id] }))}
                    className="w-full grid grid-cols-12 items-center px-3.5 py-2.5 text-bodySm hover:bg-container-hover transition-colors"
                  >
                    <span className="col-span-6 flex items-center gap-2 font-medium text-primary truncate">
                      {isOpen ? (
                        <ChevronDown className="w-3.5 h-3.5 text-subdued shrink-0" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-subdued shrink-0" />
                      )}
                      <span className="truncate">{g.label}</span>
                      <span className="text-mini font-normal text-subdued">
                        {g.accounts.length}
                      </span>
                    </span>
                    <span className="col-span-3 flex items-center justify-end gap-2 text-xs text-secondary tabular-nums">
                      <WeightTicks pct={pct} color={color} />
                      <span>{pct.toFixed(1)}%</span>
                    </span>
                    <span className="col-span-3 text-right font-medium tabular-nums" data-privacy>
                      {formatCurrency(Math.abs(g.total))}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="border-t border-divider divide-y divide-divider bg-container-inset/40">
                      {g.accounts.map((acc) => (
                        <Link
                          key={acc.id}
                          to={`/accounts/${acc.id}`}
                          className="grid grid-cols-12 items-center pl-9 pr-3.5 py-2 text-xs hover:bg-container-hover transition-colors"
                        >
                          <span className="col-span-8 flex items-center gap-2 min-w-0">
                            <InstitutionAvatar
                              institution={acc.institution}
                              nickname={acc.nickname}
                              holdingType={acc.holding_type}
                              metal={typeof acc.metadata?.metal === "string" ? acc.metadata.metal : null}
                              size="sm"
                            />
                            <span className="truncate text-secondary hover:text-primary">
                              {acc.nickname}
                            </span>
                          </span>
                          <span
                            className="col-span-4 text-right tabular-nums text-primary font-medium"
                            data-privacy
                          >
                            {formatCurrency(acc.current_balance, acc.currency)}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </SureWellTable>
      </div>
    );
  };

  return (
    <CollapsibleCard
      title="Balance Sheet"
      open={chrome.open}
      onOpenChange={chrome.onOpenChange}
      controls={chrome.controls}
      action={
        <button
          type="button"
          onClick={toggleAll}
          className="text-xs font-medium text-secondary hover:text-primary px-2 py-1 rounded-md hover:bg-surface-hover transition-colors"
        >
          {allExpanded ? "Collapse all" : "Expand all"}
        </button>
      }
    >
      <div className="space-y-6">
        {renderSection("Assets", totalAssets, assetGroups, false)}
        {renderSection("Liabilities", totalDebts, debtGroups, true)}
      </div>
    </CollapsibleCard>
  );
}
