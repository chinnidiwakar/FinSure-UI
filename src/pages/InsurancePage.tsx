import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, RefreshCw, ShieldCheck, X } from "lucide-react";
import { finosApi } from "@/api/client";
import type { InsurancePolicyCreate } from "@/api/types";
import { Card, InsetWell, InsetCard, SureWellTable } from "@/components/ds/Card";
import { SegmentedTabs } from "@/components/ds/Tabs";
import { Badge } from "@/components/ds/Badge";
import { PageHeader } from "@/components/ds/PageHeader";
import { EmptyState } from "@/components/ds/EmptyState";
import { Input, Label, Select } from "@/components/ds/Field";
import { useToast } from "@/components/ds/Toast";
import { formatCurrency, formatDate } from "@/lib/format";

function verificationBadge(status: string) {
  if (status === "verified" || status === "recently_updated") {
    return <Badge variant="success">{status.replace("_", " ")}</Badge>;
  }
  if (status === "review_due" || status === "conflicting_data") {
    return <Badge variant="warning">{status.replace("_", " ")}</Badge>;
  }
  return <Badge variant="neutral">{status.replace("_", " ")}</Badge>;
}

const POLICY_TYPES_BY_CATEGORY: Record<
  "health" | "life" | "other",
  { value: string; label: string }[]
> = {
  health: [
    { value: "family_floater", label: "Family Floater" },
    { value: "individual_health", label: "Individual Health" },
    { value: "senior_citizen", label: "Senior Citizen" },
    { value: "top_up", label: "Top-Up" },
    { value: "super_top_up", label: "Super Top-Up" },
  ],
  life: [
    { value: "term_life", label: "Term Life" },
    { value: "whole_life", label: "Whole Life" },
    { value: "endowment", label: "Endowment" },
    { value: "money_back", label: "Money Back" },
    { value: "ulip", label: "ULIP" },
    { value: "pension_annuity", label: "Pension / Annuity" },
  ],
  other: [
    { value: "personal_accident", label: "Personal Accident" },
    { value: "critical_illness", label: "Critical Illness" },
    { value: "other", label: "Other" },
  ],
};

export function InsurancePage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [category, setCategory] = useState<"all" | "health" | "life" | "other">("all");
  const [showNew, setShowNew] = useState(false);

  const [form, setForm] = useState<InsurancePolicyCreate>({
    provider: "",
    policy_name: "",
    policy_number: "",
    policy_category: "health",
    policy_type: "family_floater",
    policy_owner: "",
    sum_assured: "",
    premium_amount: "",
    premium_frequency: "yearly",
    next_premium_date: "",
    policy_status: "active",
  });
  const [planName, setPlanName] = useState("");
  const [planNumber, setPlanNumber] = useState("");
  const [pdfPassword, setPdfPassword] = useState("");

  const { data: dashboard } = useQuery({
    queryKey: ["insurance", "dashboard"],
    queryFn: finosApi.insuranceDashboard,
  });

  const { data: policies = [], isLoading } = useQuery({
    queryKey: ["insurance", "policies", category],
    queryFn: () =>
      finosApi.insurancePolicies(
        category === "all" ? undefined : { policy_category: category }
      ),
  });

  const createMut = useMutation({
    mutationFn: () => {
      const payload: InsurancePolicyCreate = {
        ...form,
        policy_number: form.policy_number || null,
        sum_assured: form.sum_assured ? Number(form.sum_assured) : null,
        premium_amount: form.premium_amount ? Number(form.premium_amount) : null,
        next_premium_date: form.next_premium_date || null,
      };
      if (form.policy_category === "life" && (planName.trim() || planNumber.trim())) {
        payload.life_details = {
          plan_name: planName.trim() || null,
          plan_number: planNumber.trim() || null,
        };
      }
      return finosApi.createInsurancePolicy(payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["insurance"] });
      toast("Policy created", "success");
      setShowNew(false);
      setPlanName("");
      setPlanNumber("");
    },
    onError: (err: Error) => toast(err.message || "Could not create policy", "error"),
  });

  const reconcileMut = useMutation({
    mutationFn: () => finosApi.reconcilePolicyPremiums(),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["insurance"] });
      toast(
        `Auto-reconciled ${res.auto_reconciled.length} premium(s); ${res.suggestions.length} suggestion(s)`,
        "success"
      );
    },
    onError: (err: Error) => toast(err.message || "Reconciliation failed", "error"),
  });

  const parsePdfMut = useMutation({
    mutationFn: (file: File) => finosApi.parseInsurancePreview(file, pdfPassword),
    onSuccess: (parsed) => {
      const cat =
        parsed.policy_category === "life" || parsed.policy_category === "other"
          ? parsed.policy_category
          : "health";
      setForm((prev) => ({
        ...prev,
        provider: String(parsed.provider ?? prev.provider),
        policy_name: String(parsed.policy_name ?? prev.policy_name),
        policy_number: parsed.policy_number ? String(parsed.policy_number) : prev.policy_number,
        policy_category: cat,
        policy_type: String(parsed.policy_type ?? POLICY_TYPES_BY_CATEGORY[cat][0].value),
        policy_owner: String(parsed.policy_owner ?? prev.policy_owner),
        sum_assured: parsed.sum_assured ? String(parsed.sum_assured) : prev.sum_assured,
        premium_amount: parsed.premium_amount ? String(parsed.premium_amount) : prev.premium_amount,
        premium_frequency: String(parsed.premium_frequency ?? prev.premium_frequency),
        next_premium_date: parsed.next_premium_date
          ? String(parsed.next_premium_date)
          : prev.next_premium_date,
      }));
      toast("Policy fields extracted from PDF — review and save", "success");
    },
    onError: (err: Error) => toast(err.message || "Could not parse PDF", "error"),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.provider.trim() || !form.policy_name.trim() || !form.policy_owner.trim()) return;
    createMut.mutate();
  };

  return (
    <div className="space-y-6 finos-page-enter">
      <PageHeader
        title="Insurance Vault"
        description="Track health, life, and asset policies, premiums, members, and documents."
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={reconcileMut.isPending}
              onClick={() => reconcileMut.mutate()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-container shadow-border-xs hover:bg-container-hover disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${reconcileMut.isPending ? "animate-spin" : ""}`}
              />
              Reconcile premiums
            </button>
            <button
              type="button"
              onClick={() => setShowNew(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-primary text-inverse hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" />
              New policy
            </button>
          </div>
        }
      />

      {dashboard && (
        <InsetWell className="grid grid-cols-2 lg:grid-cols-5 gap-1">
          <InsetCard className="p-4">
            <div className="text-xs text-secondary">Active Policies</div>
            <div className="mt-1 text-xl font-semibold tabular-nums">
              {dashboard.active_policies}
              <span className="text-xs font-normal text-subdued ml-1">
                / {dashboard.total_policies}
              </span>
            </div>
          </InsetCard>
          <InsetCard className="p-4">
            <div className="text-xs text-secondary">Health Cover</div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-success" data-privacy>
              {formatCurrency(dashboard.total_health_cover, "INR", { compact: true })}
            </div>
          </InsetCard>
          <InsetCard className="p-4">
            <div className="text-xs text-secondary">Life Cover</div>
            <div className="mt-1 text-xl font-semibold tabular-nums" data-privacy>
              {formatCurrency(dashboard.total_life_cover, "INR", { compact: true })}
            </div>
          </InsetCard>
          <InsetCard className="p-4">
            <div className="text-xs text-secondary">Annual Premiums</div>
            <div className="mt-1 text-xl font-semibold tabular-nums" data-privacy>
              {formatCurrency(dashboard.annual_premium_commitment)}
            </div>
          </InsetCard>
          <InsetCard className="p-4 col-span-2 lg:col-span-1">
            <div className="text-xs text-secondary">Members Covered</div>
            <div className="mt-1 text-xl font-semibold tabular-nums">
              {dashboard.covered_members_count}
            </div>
          </InsetCard>
        </InsetWell>
      )}

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <SegmentedTabs
          value={category}
          onChange={setCategory}
          items={[
            { id: "all", label: "All" },
            { id: "health", label: "Health" },
            { id: "life", label: "Life" },
            { id: "other", label: "Other" },
          ]}
        />
      </div>

      {isLoading ? (
        <div className="h-48 rounded-2xl bg-container shadow-border-xs finos-skeleton" />
      ) : policies.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="w-6 h-6" />}
          title="No insurance policies"
          description="Add your health, term life, motor, or asset policies to track premiums and coverage."
        />
      ) : (
        <SureWellTable
          header={
            <div className="grid grid-cols-12 items-center">
              <span className="col-span-4">Policy</span>
              <span className="col-span-2">Category</span>
              <span className="col-span-2 text-right">Cover</span>
              <span className="col-span-2 text-right">Premium</span>
              <span className="col-span-2 text-right">Status</span>
            </div>
          }
        >
          {policies.map((p) => (
            <Link
              key={p.id}
              to={`/insurance/${p.id}`}
              className="grid grid-cols-12 items-center px-4 py-3 text-xs gap-2 hover:bg-container-hover transition-colors"
            >
              <div className="col-span-4 min-w-0">
                <div className="font-medium text-primary truncate">{p.policy_name}</div>
                <div className="text-mini text-subdued truncate">
                  {p.provider}
                  {p.policy_number_masked ? ` · ${p.policy_number_masked}` : ""}
                  {p.member_count > 0 ? ` · ${p.member_count} member(s)` : ""}
                </div>
              </div>
              <div className="col-span-2 capitalize text-secondary">
                {p.policy_category} · {p.policy_type.replace(/_/g, " ")}
              </div>
              <div className="col-span-2 text-right font-medium tabular-nums" data-privacy>
                {p.sum_assured
                  ? formatCurrency(p.sum_assured, p.currency, { compact: true })
                  : "—"}
              </div>
              <div className="col-span-2 text-right" data-privacy>
                <div className="font-medium tabular-nums">
                  {p.premium_amount ? formatCurrency(p.premium_amount, p.currency) : "—"}
                </div>
                {p.next_premium_date && (
                  <div className="text-micro text-subdued">
                    Due {formatDate(p.next_premium_date, "short")}
                  </div>
                )}
              </div>
              <div className="col-span-2 flex justify-end">
                {verificationBadge(p.verification_status)}
              </div>
            </Link>
          ))}
        </SureWellTable>
      )}

      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setShowNew(false)}
          />
          <Card className="relative z-10 w-full max-w-lg p-6 space-y-4 shadow-border-md max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-medium">Add Insurance Policy</h2>
              <button
                type="button"
                onClick={() => setShowNew(false)}
                className="p-1 rounded-lg text-secondary hover:text-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div className="flex flex-col gap-2 rounded-lg bg-container-inset px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-mini text-secondary">
                    Have a policy or receipt PDF (HDFC ERGO, LIC)?
                  </span>
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-primary text-inverse font-medium cursor-pointer shrink-0">
                    {parsePdfMut.isPending ? "Reading…" : "Auto-fill from PDF"}
                    <input
                      type="file"
                      accept=".pdf"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) parsePdfMut.mutate(f);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
                <input
                  type="password"
                  value={pdfPassword}
                  onChange={(e) => setPdfPassword(e.target.value)}
                  placeholder="Optional PDF password (e.g. PolicyNo+DDMM for LIC)"
                  className="w-full rounded-md bg-container border border-divider px-2.5 py-1.5 text-xs text-primary placeholder:text-tertiary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Provider</Label>
                  <Input
                    required
                    value={form.provider}
                    onChange={(e) => setForm({ ...form, provider: e.target.value })}
                    placeholder="e.g. HDFC ERGO, LIC"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Policy Name</Label>
                  <Input
                    required
                    value={form.policy_name}
                    onChange={(e) => setForm({ ...form, policy_name: e.target.value })}
                    placeholder="e.g. Optima Secure"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label>Category</Label>
                  <Select
                    value={form.policy_category}
                    onChange={(e) => {
                      const nextCat = e.target.value as "health" | "life" | "other";
                      setForm({
                        ...form,
                        policy_category: nextCat,
                        policy_type: POLICY_TYPES_BY_CATEGORY[nextCat][0].value,
                      });
                    }}
                  >
                    <option value="health">Health</option>
                    <option value="life">Life</option>
                    <option value="other">Other</option>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Type</Label>
                  <Select
                    value={form.policy_type}
                    onChange={(e) => setForm({ ...form, policy_type: e.target.value })}
                  >
                    {POLICY_TYPES_BY_CATEGORY[form.policy_category].map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Owner</Label>
                  <Input
                    required
                    value={form.policy_owner}
                    onChange={(e) => setForm({ ...form, policy_owner: e.target.value })}
                    placeholder="Self / Spouse"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <Label>Sum Assured</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.sum_assured ?? ""}
                    onChange={(e) => setForm({ ...form, sum_assured: e.target.value })}
                    placeholder="1000000"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Premium</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.premium_amount ?? ""}
                    onChange={(e) => setForm({ ...form, premium_amount: e.target.value })}
                    placeholder="25000"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Frequency</Label>
                  <Select
                    value={form.premium_frequency ?? "yearly"}
                    onChange={(e) => setForm({ ...form, premium_frequency: e.target.value })}
                  >
                    <option value="monthly">Monthly</option>
                    <option value="quarterly">Quarterly</option>
                    <option value="half_yearly">Half-yearly</option>
                    <option value="yearly">Yearly</option>
                    <option value="single">Single</option>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Next Due Date</Label>
                  <Input
                    type="date"
                    value={form.next_premium_date ?? ""}
                    onChange={(e) => setForm({ ...form, next_premium_date: e.target.value })}
                  />
                </div>
              </div>

              {form.policy_category === "life" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Plan Name (optional)</Label>
                    <Input
                      value={planName}
                      onChange={(e) => setPlanName(e.target.value)}
                      placeholder="e.g. Jeevan Umang"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Plan Number (optional)</Label>
                    <Input
                      value={planNumber}
                      onChange={(e) => setPlanNumber(e.target.value)}
                      placeholder="e.g. 945"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <Label>Policy Number (optional)</Label>
                <Input
                  value={form.policy_number ?? ""}
                  onChange={(e) => setForm({ ...form, policy_number: e.target.value })}
                  placeholder="Masked or full policy number"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNew(false)}
                  className="px-3 py-1.5 rounded-lg text-secondary hover:text-primary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMut.isPending}
                  className="px-4 py-1.5 rounded-lg bg-primary text-inverse font-medium hover:opacity-90 disabled:opacity-50"
                >
                  {createMut.isPending ? "Saving…" : "Save policy"}
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
