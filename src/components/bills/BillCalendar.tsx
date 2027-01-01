import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Plus, RefreshCw, Trash2 } from "lucide-react";
import { finosApi } from "@/api/client";
import { Card } from "@/components/ds/Card";
import { Button } from "@/components/ds/Button";
import { Input, Label, Select } from "@/components/ds/Field";
import { MonthStepper } from "@/components/ds/MonthStepper";
import { useToast } from "@/components/ds/Toast";
import { useApp } from "@/context/AppContext";
import { formatCurrency, formatDate, localDateISO, toNumber } from "@/lib/format";
import { groupEventsByDate, monthMatrix, monthRange } from "@/lib/billCalendar";
import { cn } from "@/lib/cn";

export function BillCalendar() {
  const { selectedMonth, setSelectedMonth } = useApp();
  const qc = useQueryClient();
  const { toast } = useToast();
  const { from, to } = monthRange(selectedMonth);
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [cadence, setCadence] = useState("monthly");
  const [nextDate, setNextDate] = useState(from);

  const { data: events = [], isLoading } = useQuery({
    queryKey: ["bills", "calendar", from, to],
    queryFn: () => finosApi.billsCalendar(from, to),
  });
  const { data: paychecks = [] } = useQuery({
    queryKey: ["paychecks"],
    queryFn: finosApi.paychecks,
  });
  const { data: feed } = useQuery({
    queryKey: ["calendar", "feed"],
    queryFn: finosApi.calendarFeed,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["bills", "calendar"] });
    qc.invalidateQueries({ queryKey: ["paychecks"] });
    qc.invalidateQueries({ queryKey: ["bills"] });
  };

  const addPaycheckMut = useMutation({
    mutationFn: () =>
      finosApi.createPaycheck({
        label,
        amount: Number(amount),
        cadence,
        next_date: nextDate,
      }),
    onSuccess: () => {
      invalidate();
      toast("Paycheck added", "success");
      setLabel("");
      setAmount("");
    },
    onError: (err: Error) => toast(err.message || "Could not add paycheck", "error"),
  });
  const deletePaycheckMut = useMutation({
    mutationFn: (id: string) => finosApi.deletePaycheck(id),
    onSuccess: () => {
      invalidate();
      toast("Paycheck removed", "success");
    },
    onError: (err: Error) => toast(err.message || "Could not remove paycheck", "error"),
  });
  const feedMut = useMutation({
    mutationFn: () => finosApi.createCalendarFeed(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["calendar", "feed"] });
      toast("Calendar feed ready — subscribe in your calendar app", "success");
    },
    onError: (err: Error) => toast(err.message || "Could not create feed", "error"),
  });
  const revokeMut = useMutation({
    mutationFn: () => finosApi.revokeCalendarFeed(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["calendar", "feed"] });
      toast("Calendar feed revoked", "success");
    },
    onError: (err: Error) => toast(err.message || "Could not revoke feed", "error"),
  });

  const grouped = useMemo(() => groupEventsByDate(events), [events]);
  const cells = useMemo(() => monthMatrix(selectedMonth), [selectedMonth]);
  const today = localDateISO();

  const copyFeed = async () => {
    if (!feed?.url) return;
    try {
      await navigator.clipboard.writeText(feed.url);
      toast("Calendar URL copied", "success");
    } catch {
      toast("Could not copy URL", "error");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-mini font-semibold uppercase tracking-[0.08em] text-subdued">
          Month at a glance
        </span>
        <MonthStepper month={selectedMonth} onChange={setSelectedMonth} />
      </div>

      <Card className="p-4 overflow-x-auto">
        {isLoading ? (
          <div className="h-64 rounded-xl bg-container-inset finos-skeleton" />
        ) : (
          <div className="grid grid-cols-7 gap-1 text-xs min-w-[640px]">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <div key={d} className="text-center text-micro font-medium text-subdued py-1">
                {d}
              </div>
            ))}
            {cells.map((iso, idx) => (
              <div
                key={idx}
                className={cn(
                  "min-h-[84px] rounded-lg p-1 border border-divider bg-container",
                  !iso && "bg-transparent border-transparent",
                  iso === today && "ring-1 ring-accent/50"
                )}
              >
                {iso && (
                  <div className="text-micro text-subdued mb-1">{Number(iso.slice(-2))}</div>
                )}
                {iso &&
                  (grouped[iso] ?? []).map((ev, i) => (
                    <div
                      key={i}
                      title={`${ev.title} · ${formatCurrency(toNumber(ev.amount))} · ${ev.status}`}
                      className={cn(
                        "truncate rounded px-1 py-0.5 text-micro mb-0.5",
                        ev.type === "paycheck"
                          ? "bg-success/10 text-success"
                          : ev.status === "snoozed"
                            ? "bg-container-inset text-subdued"
                            : "bg-warning/10 text-warning"
                      )}
                      data-privacy
                    >
                      {ev.type === "paycheck" ? "+ " : ""}
                      {ev.title}
                    </div>
                  ))}
              </div>
            ))}
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5 space-y-3">
          <div>
            <h2 className="text-sm font-medium">Paycheck schedules</h2>
            <p className="text-xs text-secondary mt-0.5">
              Planned income shows on the calendar and adds context to upcoming bills.
            </p>
          </div>
          {paychecks.length === 0 ? (
            <p className="text-xs text-secondary">No paychecks scheduled yet.</p>
          ) : (
            <div className="divide-y divide-divider">
              {paychecks.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium truncate">{p.label}</div>
                    <div className="text-mini text-secondary capitalize">
                      {p.cadence} · next {formatDate(p.next_date, "short")}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-semibold tabular-nums" data-privacy>
                      {formatCurrency(toNumber(p.amount))}
                    </span>
                    <button
                      type="button"
                      disabled={deletePaycheckMut.isPending}
                      onClick={() => deletePaycheckMut.mutate(p.id)}
                      className="p-1.5 rounded-lg text-subdued hover:text-destructive hover:bg-destructive/10"
                      aria-label={`Delete paycheck ${p.label}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="space-y-1">
              <Label>Label</Label>
              <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Salary" />
            </div>
            <div className="space-y-1">
              <Label>Amount (₹)</Label>
              <Input
                type="number"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="125000"
              />
            </div>
            <div className="space-y-1">
              <Label>Cadence</Label>
              <Select value={cadence} onChange={(e) => setCadence(e.target.value)}>
                <option value="monthly">Monthly</option>
                <option value="biweekly">Biweekly</option>
                <option value="weekly">Weekly</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Next date</Label>
              <Input type="date" value={nextDate} onChange={(e) => setNextDate(e.target.value)} />
            </div>
          </div>
          <Button
            size="sm"
            onClick={() => addPaycheckMut.mutate()}
            disabled={!label.trim() || !nextDate || !(Number(amount) > 0) || addPaycheckMut.isPending}
          >
            <Plus className="w-3.5 h-3.5 mr-1" />
            {addPaycheckMut.isPending ? "Adding…" : "Add paycheck"}
          </Button>
        </Card>

        <Card className="p-5 space-y-3">
          <div>
            <h2 className="text-sm font-medium">Calendar feed (ICS)</h2>
            <p className="text-xs text-secondary mt-0.5">
              Subscribe from any calendar app to see bills, due dates and paychecks. Keep this URL private.
            </p>
          </div>
          {feed?.url ? (
            <div className="rounded-lg bg-container-inset border border-divider p-2.5 text-mini break-all">
              {feed.url}
            </div>
          ) : (
            <p className="text-xs text-secondary">No active calendar feed yet.</p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => feedMut.mutate()}
              disabled={feedMut.isPending}
            >
              <RefreshCw className={cn("w-3.5 h-3.5 mr-1", feedMut.isPending && "animate-spin")} />
              {feed?.url ? "Rotate URL" : "Create feed"}
            </Button>
            {feed?.url && (
              <Button size="sm" variant="secondary" onClick={copyFeed}>
                <Copy className="w-3.5 h-3.5 mr-1" />
                Copy URL
              </Button>
            )}
            {feed?.url && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => revokeMut.mutate()}
                disabled={revokeMut.isPending}
              >
                Revoke
              </Button>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
