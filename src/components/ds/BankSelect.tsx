import { useMemo, useState } from "react";
import { Search, Check } from "lucide-react";
import { BankBadge } from "./BankBadge";
import { cn } from "@/lib/cn";

/**
 * Common Indian banks shown before the user types. Free text is always allowed,
 * so unlisted institutions still work.
 */
const COMMON_BANKS = [
  "HDFC Bank",
  "ICICI Bank",
  "Axis Bank",
  "State Bank of India",
  "Kotak Mahindra Bank",
  "IDFC First Bank",
  "Yes Bank",
  "IndusInd Bank",
  "Federal Bank",
  "Bank of Baroda",
  "Punjab National Bank",
  "Canara Bank",
  "Union Bank of India",
  "AU Small Finance Bank",
  "Bandhan Bank",
  "RBL Bank",
  "Citibank",
  "HSBC",
  "American Express",
  "DBS Bank",
  "Paytm",
  "PhonePe",
  "Amazon Pay",
  "Airtel Money",
  "Zerodha",
  "Groww",
  "MFCentral",
  "IndMoney",
  "PPF",
  "NPS",
];

export function BankSelect({
  value,
  onChange,
  placeholder = "Search a bank or type a name",
  id,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  id?: string;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pool = q
      ? COMMON_BANKS.filter((b) => b.toLowerCase().includes(q))
      : COMMON_BANKS;
    return pool.slice(0, 8);
  }, [query]);

  const showCustom = query.trim().length > 0 && !matches.some(
    (m) => m.toLowerCase() === query.trim().toLowerCase()
  );

  const commit = (next: string) => {
    onChange(next);
    setQuery("");
    setOpen(false);
  };

  return (
    <div className="relative">
      <div className="flex items-center gap-2 rounded-lg bg-surface border border-border-secondary px-3 py-2">
        {value ? (
          <BankBadge institution={value} size="sm" />
        ) : (
          <Search className="w-3.5 h-3.5 text-subdued shrink-0" />
        )}
        <input
          id={id}
          type="text"
          value={open ? query : value}
          placeholder={placeholder}
          onFocus={() => {
            setOpen(true);
            setQuery("");
          }}
          onBlur={() => window.setTimeout(() => setOpen(false), 120)}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit(query.trim() || matches[0] || value);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          className="flex-1 min-w-0 bg-transparent text-sm text-primary placeholder:text-subdued focus:outline-none"
        />
        {value && (
          <button
            type="button"
            onClick={() => commit("")}
            className="text-[10px] text-subdued hover:text-primary shrink-0"
          >
            Clear
          </button>
        )}
      </div>

      {open && (matches.length > 0 || showCustom) && (
        <div className="absolute z-40 mt-1 w-full max-h-56 overflow-y-auto rounded-lg bg-container shadow-border-md border border-border-subdued finos-dropdown p-1">
          {showCustom && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => commit(query.trim())}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs text-left hover:bg-container-hover"
            >
              <BankBadge institution={query.trim()} size="sm" />
              <span className="truncate">Use “{query.trim()}”</span>
            </button>
          )}
          {matches.map((bank) => (
            <button
              key={bank}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => commit(bank)}
              className={cn(
                "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs text-left hover:bg-container-hover",
                value === bank && "bg-container-inset"
              )}
            >
              <BankBadge institution={bank} size="sm" />
              <span className="truncate flex-1">{bank}</span>
              {value === bank && <Check className="w-3 h-3 text-success shrink-0" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
