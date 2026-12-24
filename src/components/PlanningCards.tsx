import { useState } from "react";
import { Plus, Target, Trash2, Wallet } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { finosApi } from "@/api/client";
import { Card } from "@/components/ds/Card";
import { Badge } from "@/components/ds/Badge";
import { Button } from "@/components/ds/Button";
import { useToast } from "@/components/ds/Toast";
import { formatCurrency, toNumber } from "@/lib/format";

export function BudgetsCard({ month }: { month: string }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [category, setCategory] = useState("Groceries");
  const [limit, setLimit] = useState("");
  const [adding, setAdding] = useState(false);

  const { data: budgets = [] } = useQuery({
    queryKey: ["budgets", month],
    queryFn: () => finosApi.budgets(month),
  });
  const { data: stdCats = [] } = useQuery({
    queryKey: ["categories", "standard"],
    queryFn: finosApi.standardCategories,
  });

  const saveMut = useMutation({
    mutationFn: () =>
      finosApi.upsertBudget({ category, monthly_limit: Number(limit) }, month),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["budgets"] });
      setLimit("");
      setAdding(false);
      toast("Budget saved", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed to save budget", "error"),
  });

  const delMut = useMutation({
    mutationFn: (id: string) => finosApi.deleteBudget(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["budgets"] });
      toast("Budget removed", "success");
    },
  });

  return (
    <Card className="p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Wallet className="w-4 h-4 text-secondary" />
          <h2 className="text-sm font-medium">Monthly Budgets</h2>
        </div>
        <Button size="sm" variant="secondary" onClick={() => setAdding((v) => !v)}>
          <Plus className="w-3.5 h-3.5 mr-1" />
          {adding ? "Cancel" : "Set budget"}
        </Button>
      </div>

      {adding && (
        <div className="flex flex-wrap gap-2 items-end p-3 rounded-xl bg-container-inset border border-divider">
          <label className="text-mini text-secondary space-y-1 flex-1 min-w-[140px]">
            <span>Category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg text-sm bg-container border border-divider"
            >
              {(stdCats.length > 0 ? stdCats : ["Groceries", "Food & Dining", "Shopping", "Utilities", "Transport"]).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="text-mini text-secondary space-y-1 w-32">
            <span>Monthly cap (₹)</span>
            <input
              type="number"
              min="1"
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              placeholder="10000"
              className="w-full px-2.5 py-1.5 rounded-lg text-sm bg-container border border-divider"
            />
          </label>
          <Button
            size="sm"
            disabled={!limit || Number(limit) <= 0 || saveMut.isPending}
            onClick={() => saveMut.mutate()}
          >
            Save
          </Button>
        </div>
      )}

      {budgets.length === 0 ? (
        <p className="text-mini text-secondary">
          No category limits yet. Set a monthly budget to track spending warnings automatically.
        </p>
      ) : (
        <div className="space-y-3">
          {budgets.map((b) => {
            const pct = Math.min(100, Math.max(0, b.pct_used));
            const barColor = b.is_over ? "bg-destructive" : b.is_warning ? "bg-warning" : "bg-success";
            return (
              <div key={b.id} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-medium truncate">{b.category}</span>
                    {b.is_over && <Badge variant="destructive" className="text-micro py-0">Over</Badge>}
                    {b.is_warning && <Badge variant="warning" className="text-micro py-0">Near limit</Badge>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    <span>
                      {formatCurrency(toNumber(b.spent))} / {formatCurrency(toNumber(b.monthly_limit))}
                    </span>
                    <button
                      type="button"
                      onClick={() => delMut.mutate(b.id)}
                      className="text-secondary hover:text-destructive"
                      title="Delete budget"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="h-2 rounded-full bg-container-inset overflow-hidden">
                  <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

export function GoalsCard() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [pledgingGoalId, setPledgingGoalId] = useState<string | null>(null);
  const [holdingId, setHoldingId] = useState("");
  const [pledgePct, setPledgePct] = useState("100");

  const { data: goals = [] } = useQuery({ queryKey: ["goals"], queryFn: finosApi.goals });
  const { data: holdings = [] } = useQuery({ queryKey: ["holdings"], queryFn: () => finosApi.holdings(false) });

  const createMut = useMutation({
    mutationFn: () => finosApi.createGoal({ name: name.trim(), target_amount: Number(target) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["goals"] });
      setName("");
      setTarget("");
      setAdding(false);
      toast("Goal created", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed to create goal", "error"),
  });

  const pledgeMut = useMutation({
    mutationFn: (goalId: string) =>
      finosApi.upsertGoalPledge(goalId, { holding_id: holdingId, pledge_pct: Number(pledgePct) || 100 }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["goals"] });
      setPledgingGoalId(null);
      setHoldingId("");
      toast("Account linked to goal", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed to link account", "error"),
  });

  const delMut = useMutation({
    mutationFn: (id: string) => finosApi.deleteGoal(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["goals"] });
      toast("Goal deleted", "success");
    },
  });

  return (
    <Card className="p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Target className="w-4 h-4 text-secondary" />
          <h2 className="text-sm font-medium">Savings Goals</h2>
        </div>
        <Button size="sm" variant="secondary" onClick={() => setAdding((v) => !v)}>
          <Plus className="w-3.5 h-3.5 mr-1" />
          {adding ? "Cancel" : "New goal"}
        </Button>
      </div>

      {adding && (
        <div className="flex flex-wrap gap-2 items-end p-3 rounded-xl bg-container-inset border border-divider">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Goal name (e.g. Emergency Fund)"
            className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg text-sm bg-container border border-divider"
          />
          <input
            type="number"
            min="1"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder="Target (₹)"
            className="w-32 px-2.5 py-1.5 rounded-lg text-sm bg-container border border-divider"
          />
          <Button
            size="sm"
            disabled={!name.trim() || !target || Number(target) <= 0 || createMut.isPending}
            onClick={() => createMut.mutate()}
          >
            Create
          </Button>
        </div>
      )}

      {goals.length === 0 ? (
        <p className="text-mini text-secondary">
          Track targets like Emergency Fund or Vacation by pledging real savings, FDs, or mutual funds.
        </p>
      ) : (
        <div className="space-y-3">
          {goals.map((g) => (
            <div key={g.id} className="p-3 rounded-xl bg-container-inset border border-divider space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">{g.name}</span>
                <div className="flex items-center gap-2 text-xs tabular-nums">
                  <span>
                    {formatCurrency(toNumber(g.current_amount))} / {formatCurrency(toNumber(g.target_amount))}
                  </span>
                  <button
                    type="button"
                    onClick={() => delMut.mutate(g.id)}
                    className="text-secondary hover:text-destructive"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="h-2 rounded-full bg-container overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${Math.min(100, g.pct_complete)}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-micro text-secondary">
                <span>
                  {g.pledges.length > 0
                    ? g.pledges.map((p) => `${p.holding_nickname} (${p.pledge_pct}%)`).join(" · ")
                    : "No accounts pledged yet"}
                </span>
                <button
                  type="button"
                  onClick={() => setPledgingGoalId(pledgingGoalId === g.id ? null : g.id)}
                  className="text-primary hover:underline"
                >
                  {pledgingGoalId === g.id ? "Close" : "+ Link account"}
                </button>
              </div>
              {pledgingGoalId === g.id && (
                <div className="flex flex-wrap gap-2 items-center pt-1">
                  <select
                    value={holdingId}
                    onChange={(e) => setHoldingId(e.target.value)}
                    className="flex-1 min-w-[140px] px-2 py-1 rounded-lg text-xs bg-container border border-divider"
                  >
                    <option value="">Choose account / holding…</option>
                    {holdings.map((h) => (
                      <option key={h.id} value={h.id}>{h.nickname}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={pledgePct}
                    onChange={(e) => setPledgePct(e.target.value)}
                    className="w-16 px-2 py-1 rounded-lg text-xs bg-container border border-divider"
                    placeholder="%"
                  />
                  <Button
                    size="sm"
                    disabled={!holdingId || pledgeMut.isPending}
                    onClick={() => pledgeMut.mutate(g.id)}
                  >
                    Link
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
