import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Landmark, Plus, Trash2 } from "lucide-react";
import { finosApi } from "@/api/client";
import type { LoanRead } from "@/api/types";
import { Card, InsetCard, InsetWell } from "@/components/ds/Card";
import { Badge } from "@/components/ds/Badge";
import { Input, Label, Progress, Select } from "@/components/ds/Field";
import { Modal } from "@/components/ds/Modal";
import { useToast } from "@/components/ds/Toast";
import { formatCurrency, formatDate, toNumber } from "@/lib/format";

const LOAN_TYPES = [
  { value: "home", label: "Home Loan" },
  { value: "car", label: "Car Loan" },
  { value: "personal", label: "Personal Loan" },
  { value: "education", label: "Education Loan" },
  { value: "gold", label: "Gold Loan" },
  { value: "credit_line", label: "Credit Line" },
  { value: "other", label: "Other" },
];

export function LoansCard() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [scheduleLoan, setScheduleLoan] = useState<LoanRead | null>(null);

  const [name, setName] = useState("");
  const [lender, setLender] = useState("");
  const [loanType, setLoanType] = useState("home");
  const [principal, setPrincipal] = useState("");
  const [outstanding, setOutstanding] = useState("");
  const [rate, setRate] = useState("8.75");
  const [tenure, setTenure] = useState("240");
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [emiDay, setEmiDay] = useState("5");

  const { data } = useQuery({
    queryKey: ["loans"],
    queryFn: finosApi.loans,
  });

  const { data: scheduleData, isLoading: loadingSchedule } = useQuery({
    queryKey: ["loans", "schedule", scheduleLoan?.id],
    queryFn: () => finosApi.loanSchedule(scheduleLoan!.id),
    enabled: !!scheduleLoan,
  });

  const createMut = useMutation({
    mutationFn: () =>
      finosApi.createLoan({
        name: name.trim(),
        lender: lender.trim() || null,
        loan_type: loanType,
        principal_amount: Number(principal),
        outstanding_balance: outstanding.trim() ? Number(outstanding) : Number(principal),
        annual_interest_rate: Number(rate),
        tenure_months: Number(tenure),
        start_date: startDate,
        emi_day: Number(emiDay) || 5,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["loans"] });
      setShowAdd(false);
      setName("");
      setLender("");
      setPrincipal("");
      setOutstanding("");
      toast("Loan added", "success");
    },
    onError: (e: Error) => toast(e.message || "Could not add loan", "error"),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => finosApi.deleteLoan(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["loans"] });
      toast("Loan removed", "success");
    },
    onError: (e: Error) => toast(e.message || "Delete failed", "error"),
  });

  const loans = data?.loans ?? [];

  return (
    <Card className="p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-container-inset border border-divider flex items-center justify-center shrink-0">
            <Landmark className="w-4 h-4 text-primary" />
          </div>
          <div>
            <h2 className="text-sm font-semibold tracking-[-0.01em] text-primary">
              Loans &amp; EMI Tracker
            </h2>
            <p className="text-mini text-subdued">
              Track outstanding principal, monthly EMI, and payoff schedule.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-primary text-inverse hover:opacity-90 shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Add loan
        </button>
      </div>

      {loans.length > 0 && (
        <InsetWell className="grid grid-cols-1 sm:grid-cols-3 gap-1">
          <InsetCard className="p-3.5">
            <div className="text-mini text-secondary">Outstanding</div>
            <div className="mt-0.5 text-base font-semibold tabular-nums text-destructive" data-privacy>
              {formatCurrency(data?.total_outstanding ?? 0)}
            </div>
          </InsetCard>
          <InsetCard className="p-3.5">
            <div className="text-mini text-secondary">Monthly EMI</div>
            <div className="mt-0.5 text-base font-semibold tabular-nums text-primary" data-privacy>
              {formatCurrency(data?.total_monthly_emi ?? 0)}
            </div>
          </InsetCard>
          <InsetCard className="p-3.5">
            <div className="text-mini text-secondary">Interest remaining</div>
            <div className="mt-0.5 text-base font-semibold tabular-nums text-warning" data-privacy>
              {formatCurrency(data?.total_interest_remaining ?? 0)}
            </div>
          </InsetCard>
        </InsetWell>
      )}

      {loans.length === 0 ? (
        <p className="text-xs text-subdued py-2">
          No loans tracked yet. Add a home, car, or personal loan to see EMI and payoff dates.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {loans.map((loan) => (
            <div
              key={loan.id}
              className="rounded-xl border border-divider bg-container-inset/60 p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-bodySm font-semibold text-primary truncate">
                      {loan.name}
                    </span>
                    <Badge variant="neutral" className="capitalize">
                      {loan.loan_type.replace("_", " ")}
                    </Badge>
                  </div>
                  <p className="text-mini text-subdued mt-0.5">
                    {loan.lender ? `${loan.lender} · ` : ""}
                    {toNumber(loan.annual_interest_rate).toFixed(2)}% p.a. · EMI day {loan.emi_day}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteMut.mutate(loan.id)}
                  className="p-1 text-subdued hover:text-destructive transition-colors shrink-0"
                  title="Delete loan"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-end justify-between gap-2">
                <div>
                  <span className="block text-micro uppercase tracking-[0.06em] text-subdued">
                    Balance
                  </span>
                  <span className="text-figure font-semibold tabular-nums text-destructive" data-privacy>
                    {formatCurrency(loan.outstanding_balance)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="block text-micro uppercase tracking-[0.06em] text-subdued">
                    EMI / mo
                  </span>
                  <span className="text-sm font-semibold tabular-nums text-primary" data-privacy>
                    {formatCurrency(loan.emi_amount)}
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-mini text-secondary">
                  <span>{loan.paid_pct.toFixed(1)}% repaid</span>
                  <span>
                    {loan.months_remaining} mos left
                    {loan.payoff_date ? ` · ${formatDate(loan.payoff_date, "short")}` : ""}
                  </span>
                </div>
                <Progress value={loan.paid_pct} tone="success" />
              </div>

              <button
                type="button"
                onClick={() => setScheduleLoan(loan)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary hover:text-primary"
              >
                <CalendarDays className="w-3.5 h-3.5" />
                View amortization schedule
              </button>
            </div>
          ))}
        </div>
      )}

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Add Loan / EMI">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate();
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Loan name</Label>
              <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Home Loan" />
            </div>
            <div className="space-y-1">
              <Label>Lender</Label>
              <Input value={lender} onChange={(e) => setLender(e.target.value)} placeholder="HDFC / SBI" />
            </div>
            <div className="space-y-1">
              <Label>Type</Label>
              <Select value={loanType} onChange={(e) => setLoanType(e.target.value)}>
                {LOAN_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Interest rate (% p.a.)</Label>
              <Input type="number" step="0.01" required value={rate} onChange={(e) => setRate(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Original principal (₹)</Label>
              <Input type="number" step="0.01" required value={principal} onChange={(e) => setPrincipal(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Outstanding balance (₹)</Label>
              <Input type="number" step="0.01" value={outstanding} onChange={(e) => setOutstanding(e.target.value)} placeholder="Defaults to principal" />
            </div>
            <div className="space-y-1">
              <Label>Tenure (months)</Label>
              <Input type="number" required value={tenure} onChange={(e) => setTenure(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>EMI day (1–28)</Label>
              <Input type="number" min={1} max={28} required value={emiDay} onChange={(e) => setEmiDay(e.target.value)} />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Start date</Label>
              <Input type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-3 py-2 rounded-lg text-xs border border-border-subdued text-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMut.isPending}
              className="px-4 py-2 rounded-lg text-xs font-medium bg-primary text-inverse hover:opacity-90 disabled:opacity-50"
            >
              {createMut.isPending ? "Saving…" : "Save loan"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!scheduleLoan}
        onClose={() => setScheduleLoan(null)}
        title={scheduleLoan ? `${scheduleLoan.name} — Schedule` : "Schedule"}
      >
        {loadingSchedule ? (
          <div className="h-40 finos-skeleton rounded-lg bg-container-inset" />
        ) : (
          <div className="max-h-[380px] overflow-y-auto rounded-lg border border-divider">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-container-inset border-b border-divider text-subdued">
                <tr>
                  <th className="text-left px-3 py-2 font-medium">#</th>
                  <th className="text-left px-3 py-2 font-medium">Date</th>
                  <th className="text-right px-3 py-2 font-medium">Principal</th>
                  <th className="text-right px-3 py-2 font-medium">Interest</th>
                  <th className="text-right px-3 py-2 font-medium">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-divider">
                {(scheduleData?.schedule ?? []).slice(0, 60).map((row) => (
                  <tr key={row.month} className="hover:bg-surface-hover">
                    <td className="px-3 py-2 font-mono text-subdued">{row.month}</td>
                    <td className="px-3 py-2">{formatDate(row.date, "short")}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-success" data-privacy>
                      {formatCurrency(row.principal)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-warning" data-privacy>
                      {formatCurrency(row.interest)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums" data-privacy>
                      {formatCurrency(row.balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </Card>
  );
}
