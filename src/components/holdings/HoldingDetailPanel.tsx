import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { X } from "lucide-react";
import type { HoldingRead, InvestmentHolding } from "@/api/types";
import { formatHoldingType } from "@/api/adapters";
import { Card, PastelAvatar } from "@/components/ds/Card";
import { Badge } from "@/components/ds/Badge";
import { EditHoldingButton, DeleteHoldingButton } from "./HoldingActions";
import { formatCurrency, formatDate, formatPercent } from "@/lib/format";
import { cn } from "@/lib/cn";

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <>
      <span className="text-secondary">{label}</span>
      <span className="text-right font-medium text-primary break-words">{value}</span>
    </>
  );
}

export function HoldingDetailBody({
  holding,
  fullHolding,
  totalCurrent,
}: {
  holding: InvestmentHolding;
  fullHolding?: HoldingRead | null;
  totalCurrent: number;
}) {
  const curVal = holding.current_value ?? holding.invested_value;
  const pnl = holding.pnl ?? 0;
  const pnlPositive = pnl >= 0;
  const weight = totalCurrent > 0 ? (curVal / totalCurrent) * 100 : 0;

  return (
    <div className="space-y-4 text-sm">
      <div className="rounded-xl border border-border-subdued bg-container-inset p-4">
        <div className="text-xs text-secondary">Current value</div>
        <div className="mt-1 text-2xl font-semibold tabular-nums" data-privacy>
          {formatCurrency(curVal)}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span
            className={cn(
              "font-medium tabular-nums",
              pnlPositive ? "text-success" : "text-destructive"
            )}
            data-privacy
          >
            {formatCurrency(pnl, "INR", { showSign: true })} ({formatPercent(holding.pnl_pct ?? 0)})
          </span>
          <span className="text-secondary" data-privacy>
            on {formatCurrency(holding.invested_value)}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
        <Row label="Type" value={formatHoldingType(holding.holding_type)} />
        {holding.subtype && <Row label="Subtype" value={holding.subtype} />}
        {holding.quantity > 0 && <Row label="Quantity" value={holding.quantity.toFixed(3)} />}
        {holding.average_price > 0 && (
          <Row label="Avg price" value={formatCurrency(holding.average_price)} />
        )}
        {holding.broker && <Row label="Broker" value={holding.broker} />}
        <Row label="Weight" value={`${weight.toFixed(1)}%`} />
        {holding.isin && <Row label="ISIN" value={<span className="font-mono">{holding.isin}</span>} />}
        {holding.investment_code && (
          <Row
            label="Code"
            value={<span className="font-mono">{holding.investment_code}</span>}
          />
        )}
        {holding.balance_as_of && <Row label="As of" value={formatDate(holding.balance_as_of)} />}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-divider pt-3">
        {fullHolding && (
          <>
            <EditHoldingButton holding={fullHolding} alwaysVisible />
            <DeleteHoldingButton holding={fullHolding} alwaysVisible />
          </>
        )}
        <Link to={`/accounts/${holding.id}`} className="text-xs font-medium text-info finos-link">
          Open account page →
        </Link>
      </div>
    </div>
  );
}

export function HoldingDetailPanel({
  holding,
  fullHolding,
  totalCurrent,
  onClose,
}: {
  holding: InvestmentHolding;
  fullHolding?: HoldingRead | null;
  totalCurrent: number;
  onClose: () => void;
}) {
  const label = holding.trading_symbol || holding.nickname;
  return (
    <Card className="overflow-hidden p-0">
      <div className="flex items-center justify-between gap-3 border-b border-divider px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <PastelAvatar label={label} holdingType={holding.holding_type} size="md" />
          <div className="min-w-0">
            <h2 className="truncate text-sm font-medium">{label}</h2>
            <div className="flex items-center gap-1.5 text-mini text-secondary">
              <span className="truncate">{holding.nickname}</span>
              <Badge variant="neutral" className="text-micro py-0 px-1.5">
                {formatHoldingType(holding.holding_type)}
              </Badge>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close details"
          className="shrink-0 rounded-lg p-1.5 text-secondary hover:text-primary"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="p-4">
        <HoldingDetailBody
          holding={holding}
          fullHolding={fullHolding}
          totalCurrent={totalCurrent}
        />
      </div>
    </Card>
  );
}
