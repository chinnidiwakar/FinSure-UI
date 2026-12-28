import type { TransactionRead } from "@/api/types";
import { toNumber } from "@/lib/format";

export type TransactionDensity = "comfortable" | "compact";
export const TXN_DENSITY_STORAGE_KEY = "finsure_txn_density";

export interface TransactionDateGroup {
  date: string;
  net: number;
  runningNet: number;
  txns: TransactionRead[];
}

export function groupTransactionsByDate(items: TransactionRead[]): TransactionDateGroup[] {
  const map = new Map<string, { date: string; net: number; txns: TransactionRead[] }>();
  for (const t of items) {
    const amt = toNumber(t.amount);
    const existing = map.get(t.txn_date);
    if (existing) {
      existing.txns.push(t);
      existing.net += amt;
    } else {
      map.set(t.txn_date, { date: t.txn_date, net: amt, txns: [t] });
    }
  }
  let runningNet = 0;
  return Array.from(map.values()).map((group) => {
    runningNet += group.net;
    return { ...group, runningNet };
  });
}

export function loadTransactionDensity(): TransactionDensity {
  try {
    if (typeof localStorage !== "undefined") {
      const saved = localStorage.getItem(TXN_DENSITY_STORAGE_KEY);
      if (saved === "compact" || saved === "comfortable") return saved;
    }
  } catch {
    // ignore storage failures
  }
  return "comfortable";
}

export function saveTransactionDensity(density: TransactionDensity): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(TXN_DENSITY_STORAGE_KEY, density);
    }
  } catch {
    // ignore storage failures
  }
}

export function allSelected(ids: string[], selected: ReadonlySet<string>): boolean {
  return ids.length > 0 && ids.every((id) => selected.has(id));
}

export function someSelected(ids: string[], selected: ReadonlySet<string>): boolean {
  return ids.some((id) => selected.has(id));
}

export function toggleSelection<T>(selected: Map<string, T>, item: T & { id: string }): Map<string, T> {
  const next = new Map(selected);
  if (next.has(item.id)) next.delete(item.id);
  else next.set(item.id, item);
  return next;
}

export function toggleGroupSelection<T extends { id: string }>(
  selected: Map<string, T>,
  group: T[],
): Map<string, T> {
  const ids = group.map((item) => item.id);
  const idsPresent = new Set(selected.keys());
  const next = new Map(selected);
  if (allSelected(ids, idsPresent)) {
    ids.forEach((id) => next.delete(id));
  } else {
    group.forEach((item) => next.set(item.id, item));
  }
  return next;
}
