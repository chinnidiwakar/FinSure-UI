import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { finosApi } from "@/api/client";
import { Card } from "@/components/ds/Card";
import { Badge } from "@/components/ds/Badge";
import { Input, Label, Select, Switch } from "@/components/ds/Field";
import { useToast } from "@/components/ds/Toast";

export function SmsSendersCard() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [pattern, setPattern] = useState("");
  const [provider, setProvider] = useState("");
  const [kind, setKind] = useState<"bank" | "wallet">("bank");

  const { data: rules = [] } = useQuery({
    queryKey: ["ingest", "smsSenders"],
    queryFn: finosApi.smsSenders,
  });

  const createMut = useMutation({
    mutationFn: () =>
      finosApi.createSmsSender({
        sender_pattern: pattern.trim(),
        provider: provider.trim() || pattern.trim(),
        kind,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ingest", "smsSenders"] });
      toast("Sender added", "success");
      setPattern("");
      setProvider("");
    },
    onError: (err: Error) => toast(err.message || "Could not add sender", "error"),
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      finosApi.setSmsSenderActive(id, active),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ingest", "smsSenders"] }),
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => finosApi.deleteSmsSender(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ingest", "smsSenders"] });
      toast("Sender removed", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  return (
    <Card className="p-5 space-y-4">
      <div>
        <h2 className="text-sm font-medium">SMS Senders</h2>
        <p className="text-xs text-secondary mt-0.5">
          Allowlist of sender patterns whose SMSs are parsed as bank/wallet alerts.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (pattern.trim()) createMut.mutate();
        }}
        className="grid grid-cols-2 sm:grid-cols-4 gap-2 items-end"
      >
        <div className="space-y-1.5 col-span-2 sm:col-span-1">
          <Label>Sender pattern</Label>
          <Input
            required
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            placeholder="e.g. HDFCBK"
          />
        </div>
        <div className="space-y-1.5">
          <Label>Provider</Label>
          <Input
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
            placeholder="HDFC Bank"
          />
        </div>
        <div className="space-y-1.5">
          <Label>Kind</Label>
          <Select value={kind} onChange={(e) => setKind(e.target.value as "bank" | "wallet")}>
            <option value="bank">Bank</option>
            <option value="wallet">Wallet</option>
          </Select>
        </div>
        <button
          type="submit"
          disabled={createMut.isPending || !pattern.trim()}
          className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-primary text-inverse text-xs font-medium disabled:opacity-50"
        >
          <Plus className="w-3.5 h-3.5" /> Add
        </button>
      </form>

      {rules.length === 0 ? (
        <p className="text-xs text-secondary py-2">No sender rules yet.</p>
      ) : (
        <div className="divide-y divide-divider">
          {rules.map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-3 py-2 text-xs">
              <div className="min-w-0 flex items-center gap-2">
                <span className="font-mono font-medium truncate">{r.sender_pattern}</span>
                <Badge variant="neutral">{r.kind}</Badge>
                <span className="text-secondary truncate hidden sm:inline">{r.provider}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Switch
                  checked={r.is_active}
                  onChange={(active) => toggleMut.mutate({ id: r.id, active })}
                  label="Active"
                />
                <button
                  type="button"
                  onClick={() => deleteMut.mutate(r.id)}
                  className="p-1 rounded-md text-secondary hover:text-destructive"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
