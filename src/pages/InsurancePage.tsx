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
    premium_frequency: "annual",
    next_premium_date: "",
    policy_status: "active",
  });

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
    mutationFn: () =>
      finosApi.createInsurancePolicy({
        ...form,
        policy_number: form.policy_number || null,
        sum_assured: form.sum_assured ? Number(form.sum_assured) : null,
        premium_amount: form.premium_amount ? Number(form.premium_amount) : null,
        next_premium_date: form.next_premium_date || null,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["insurance"] });
      toast("Policy created", "success");
      setShowNew(false);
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
        <div className="h-48 rounded-2xl bg-container shadow-border-xs animate-pulse" />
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
                <div className="text-[11px] text-subdued truncate">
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
                  <div className="text-[10px] text-subdued">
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
                    onChange={(e) =>
                      setForm({
                        ...form,
                        policy_category: e.target.value as "health" | "life" | "other",
                      })
                    }
                  >
                    <option value="health">Health</option>
                    <option value="life">Life</option>
                    <option value="other">Other</option>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Type</Label>
                  <Input
                    required
                    value={form.policy_type}
                    onChange={(e) => setForm({ ...form, policy_type: e.target.value })}
                    placeholder="family_floater / term"
                  />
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label>Sum Assured</Label>
                  <Input
                    type="number"
                    value={form.sum_assured ?? ""}
                    onChange={(e) => setForm({ ...form, sum_assured: e.target.value })}
                    placeholder="1000000"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Premium</Label>
                  <Input
                    type="number"
                    value={form.premium_amount ?? ""}
                    onChange={(e) => setForm({ ...form, premium_amount: e.target.value })}
                    placeholder="25000"
                  />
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
