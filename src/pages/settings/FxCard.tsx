import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { finosApi } from "@/api/client";
import { Card } from "@/components/ds/Card";
import { Button } from "@/components/ds/Button";
import { Input, Label, Select } from "@/components/ds/Field";
import { useToast } from "@/components/ds/Toast";

const CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED", "SGD"];

export function FxCard() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: pref } = useQuery({ queryKey: ["fx", "preferences"], queryFn: finosApi.fxPreferences });
  const { data: rates = [] } = useQuery({ queryKey: ["fx", "rates"], queryFn: finosApi.fxRates });
  const [currency, setCurrency] = useState("USD");
  const [rate, setRate] = useState("");

  const prefMut = useMutation({
    mutationFn: (ccy: string) => finosApi.updateFxPreferences(ccy),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["fx", "preferences"] });
      toast(`Display currency set to ${res.display_currency}`, "success");
    },
    onError: (err: Error) => toast(err.message || "Could not update currency", "error"),
  });
  const rateMut = useMutation({
    mutationFn: () => {
      const value = Number(rate);
      if (!Number.isFinite(value) || value <= 0) throw new Error("Enter a positive rate");
      return finosApi.setFxRate(currency, value);
    },
    onSuccess: () => {
      setRate("");
      qc.invalidateQueries({ queryKey: ["fx", "rates"] });
      toast("FX rate saved", "success");
    },
    onError: (err: Error) => toast(err.message || "Could not save FX rate", "error"),
  });
  const refreshMut = useMutation({
    mutationFn: finosApi.refreshFxRates,
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["fx", "rates"] });
      toast(`Refreshed ${res.written} rate(s)`, "success");
    },
    onError: (err: Error) => toast(err.message || "Could not refresh rates", "error"),
  });

  return (
    <Card className="p-5 space-y-4 md:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-medium">Currency &amp; FX rates</h2>
          <p className="text-mini text-secondary">
            Reporting currency is INR. Holdings in other currencies convert using the latest rates below.
          </p>
        </div>
        <Button size="sm" variant="outline" disabled={refreshMut.isPending} onClick={() => refreshMut.mutate()}>
          {refreshMut.isPending ? "Refreshing…" : "Fetch latest rates"}
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label>Display currency</Label>
          <div className="flex gap-2">
            <Select
              value={pref?.display_currency ?? "INR"}
              onChange={(e) => prefMut.mutate(e.target.value)}
              disabled={prefMut.isPending}
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          </div>
        </div>
        <form
          className="space-y-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            rateMut.mutate();
          }}
        >
          <Label>Set manual rate (→ INR)</Label>
          <div className="flex gap-2">
            <Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {CURRENCIES.filter((c) => c !== "INR").map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
            <Input
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              placeholder="e.g. 86.20"
              inputMode="decimal"
            />
            <Button type="submit" disabled={!rate.trim() || rateMut.isPending}>
              Save
            </Button>
          </div>
        </form>
      </div>

      {rates.length > 0 && (
        <div className="divide-y divide-divider rounded-xl border border-divider">
          {rates.map((r) => (
            <div key={`${r.base}-${r.quote}-${r.as_of_date}`} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <span className="font-medium">
                {r.base} → {r.quote}
              </span>
              <span className="text-mini text-secondary tabular-nums">
                1 {r.base} = {Number(r.rate).toLocaleString(undefined, { maximumFractionDigits: 4 })} {r.quote}
                <span className="ml-2 text-subdued">{r.source} · {r.as_of_date}</span>
              </span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
