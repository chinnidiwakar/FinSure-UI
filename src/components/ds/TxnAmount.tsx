import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/cn";

interface TxnAmountProps {
  /** Signed INR amount. 0 while a forex alert is unsettled. */
  amount: string | number | null | undefined;
  fxCurrency?: string | null;
  fxAmount?: string | number | null;
  /** Settled INR (fx_inr_amount) once the statement has posted the row. */
  fxInrAmount?: string | number | null;
  showSign?: boolean;
  className?: string;
}

/**
 * One amount cell for a transaction, forex-aware.
 *
 *   ordinary INR     ₹276
 *   unsettled forex  $25.00 USD        (INR unknown until the statement)
 *   settled forex    ₹2,180.50
 *                    $25.00 USD        (small, subdued)
 *
 * Forex state comes from the typed API fields; a row without them renders as a
 * normal INR amount, so nothing changes for ordinary transactions.
 */
export function TxnAmount({
  amount,
  fxCurrency,
  fxAmount,
  fxInrAmount,
  showSign = false,
  className,
}: TxnAmountProps) {
  const inr = formatCurrency(amount, "INR", { showSign });
  if (!fxCurrency || fxAmount === null || fxAmount === undefined) {
    return <span className={className}>{inr}</span>;
  }

  const fx = formatCurrency(fxAmount, fxCurrency, { decimals: 2 });
  const settled = fxInrAmount !== null && fxInrAmount !== undefined;

  if (!settled) {
    return (
      <span className={cn("inline-flex items-baseline gap-1", className)}>
        {fx}
        <span className="text-micro font-normal text-subdued">{fxCurrency}</span>
      </span>
    );
  }

  return (
    <span className={cn("inline-flex flex-col items-end", className)}>
      <span>{formatCurrency(fxInrAmount, "INR", { showSign })}</span>
      <span className="text-micro font-normal text-subdued">
        {fx} {fxCurrency}
      </span>
    </span>
  );
}
