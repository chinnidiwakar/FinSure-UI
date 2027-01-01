import type { CalendarEventRead } from "@/api/types";

/** Group calendar events by ISO date; paychecks sort before bills, then by title. */
export function groupEventsByDate(
  events: CalendarEventRead[]
): Record<string, CalendarEventRead[]> {
  const out: Record<string, CalendarEventRead[]> = {};
  for (const ev of events) {
    (out[ev.date] ??= []).push(ev);
  }
  for (const list of Object.values(out)) {
    list.sort((a, b) => {
      const rank = (e: CalendarEventRead) => (e.type === "paycheck" ? 0 : 1);
      return rank(a) - rank(b) || a.title.localeCompare(b.title);
    });
  }
  return out;
}

function isoDate(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Month grid (Sunday-start) as ISO dates and null padding cells. */
export function monthMatrix(monthKey: string): (string | null)[] {
  const [year, month] = monthKey.split("-").map(Number);
  const firstDay = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const cells: (string | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(isoDate(year, month, d));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function monthRange(monthKey: string): { from: string; to: string } {
  const [year, month] = monthKey.split("-").map(Number);
  const days = new Date(year, month, 0).getDate();
  return { from: isoDate(year, month, 1), to: isoDate(year, month, days) };
}

export function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d + days);
  return isoDate(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
}
