import React, { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, Download, Plus, RefreshCw, Trash2, Upload, X } from "lucide-react";
import { finosApi } from "@/api/client";
import type { InsurancePolicyCreate, PolicyMemberCreate } from "@/api/types";
import { Card, InsetWell, InsetCard, SureWellTable } from "@/components/ds/Card";
import { SegmentedTabs } from "@/components/ds/Tabs";
import { Badge } from "@/components/ds/Badge";
import { Input, Label, Select } from "@/components/ds/Field";
import { useToast } from "@/components/ds/Toast";
import { formatCurrency, formatDate, localDateISO } from "@/lib/format";

export function InsuranceDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [tab, setTab] = useState<"overview" | "members" | "premiums" | "documents" | "verification">(
    "overview"
  );
  const [memberName, setMemberName] = useState("");
  const [memberRel, setMemberRel] = useState<PolicyMemberCreate["relationship"]>("self");
  const [docType, setDocType] = useState("policy_schedule");
  const [verifyResult, setVerifyResult] = useState<{
    matches: { field: string; policy_value: string; doc_value: string }[];
    conflicts: { field: string; policy_value: string; doc_value: string }[];
    missing_on_policy: { field: string; doc_value: string }[];
  } | null>(null);

  const { data: policy, isLoading } = useQuery({
    queryKey: ["insurance", "policy", id],
    queryFn: () => finosApi.insurancePolicy(id),
    enabled: !!id,
  });

  const { data: premiums = [] } = useQuery({
    queryKey: ["insurance", "premiums", id],
    queryFn: () => finosApi.listPolicyPremiums(id),
    enabled: !!id && tab === "premiums",
  });

  const { data: documents = [] } = useQuery({
    queryKey: ["insurance", "documents", id],
    queryFn: () => finosApi.listPolicyDocuments(id),
    enabled: !!id && tab === "documents",
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["insurance"] });
  };

  const deletePolicyMut = useMutation({
    mutationFn: () => finosApi.deleteInsurancePolicy(id),
    onSuccess: () => {
      invalidate();
      toast("Policy deleted", "success");
      navigate("/insurance");
    },
    onError: (err: Error) => toast(err.message || "Delete failed", "error"),
  });

  const addMemberMut = useMutation({
    mutationFn: () =>
      finosApi.addPolicyMember(id, { person_name: memberName.trim(), relationship: memberRel }),
    onSuccess: () => {
      setMemberName("");
      invalidate();
      toast("Member added", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  const removeMemberMut = useMutation({
    mutationFn: (memberId: string) => finosApi.removePolicyMember(id, memberId),
    onSuccess: invalidate,
  });

  const generatePremiumsMut = useMutation({
    mutationFn: () => finosApi.generatePolicyPremiums(id, 365),
    onSuccess: () => {
      invalidate();
      toast("Generated upcoming premiums", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  const markPaidMut = useMutation({
    mutationFn: (premiumId: string) =>
      finosApi.updatePolicyPremium(premiumId, {
        payment_status: "paid",
        paid_date: localDateISO(),
      }),
    onSuccess: () => {
      invalidate();
      toast("Premium marked paid", "success");
    },
  });

  const reconcileMut = useMutation({
    mutationFn: () => finosApi.reconcilePolicyPremiums(id),
    onSuccess: (res) => {
      invalidate();
      toast(`Auto-reconciled ${res.auto_reconciled.length} premium(s)`, "success");
    },
  });

  const uploadDocMut = useMutation({
    mutationFn: (file: File) => finosApi.uploadPolicyDocument(id, file, docType),
    onSuccess: () => {
      invalidate();
      toast("Document uploaded", "success");
    },
    onError: (err: Error) => toast(err.message || "Upload failed", "error"),
  });

  const attestDocMut = useMutation({
    mutationFn: (docId: string) => finosApi.attestPolicyDocument(id, docId),
    onSuccess: () => {
      invalidate();
      toast("Document attested", "success");
    },
    onError: (err: Error) => toast(err.message || "Attest failed", "error"),
  });

  const [verifyPdfPassword, setVerifyPdfPassword] = useState("");
  const verifyDocMut = useMutation({
    mutationFn: (docId: string) => finosApi.verifyPolicyDocument(id, docId, verifyPdfPassword),
    onSuccess: (res) => {
      setVerifyResult(res);
      toast(
        res.conflicts.length > 0
          ? `${res.matches.length} matched, ${res.conflicts.length} conflict(s) found`
          : `Verified: ${res.matches.length} field(s) matched`,
        res.conflicts.length > 0 ? "error" : "success"
      );
    },
    onError: (err: Error) => toast(err.message || "Could not verify document", "error"),
  });

  const applyPdfFieldsMut = useMutation({
    mutationFn: (fields: { field: string; doc_value: string }[]) => {
      const numericFields = new Set([
        "sum_assured",
        "premium_amount",
        "deductible",
        "copay_percent",
        "net_premium",
        "basic_sum_assured",
      ]);
      const patch: Record<string, string | number> = {};
      for (const f of fields) {
        patch[f.field] = numericFields.has(f.field) ? Number(f.doc_value) : f.doc_value;
      }
      return finosApi.updateInsurancePolicy(id, patch as Partial<InsurancePolicyCreate>);
    },
    onSuccess: (_res, fields) => {
      const appliedKeys = new Set(fields.map((f) => f.field));
      setVerifyResult((prev) =>
        prev
          ? {
              ...prev,
              matches: [
                ...prev.matches,
                ...fields.map((f) => ({
                  field: f.field,
                  policy_value: f.doc_value,
                  doc_value: f.doc_value,
                })),
              ],
              conflicts: prev.conflicts.filter((c) => !appliedKeys.has(c.field)),
              missing_on_policy: prev.missing_on_policy.filter((m) => !appliedKeys.has(m.field)),
            }
          : null
      );
      invalidate();
      toast(`Applied ${fields.length} field${fields.length === 1 ? "" : "s"} from PDF`, "success");
    },
    onError: (err: Error) => toast(err.message || "Could not apply PDF fields", "error"),
  });

  const confirmEventMut = useMutation({
    mutationFn: (eventId: string) => finosApi.confirmPolicyVerification(eventId),
    onSuccess: () => {
      invalidate();
      toast("Verification confirmed", "success");
    },
  });

  const rejectEventMut = useMutation({
    mutationFn: (eventId: string) => finosApi.rejectPolicyVerification(eventId),
    onSuccess: () => {
      invalidate();
      toast("Verification rejected", "success");
    },
  });

  if (isLoading) {
    return <div className="h-64 rounded-2xl bg-container shadow-border-xs finos-skeleton" />;
  }

  if (!policy) {
    return (
      <Card className="p-8 text-center space-y-2">
        <div className="text-sm font-medium">Policy not found</div>
        <Link to="/insurance" className="text-xs text-secondary finos-link">
          Back to Insurance Vault
        </Link>
      </Card>
    );
  }

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) uploadDocMut.mutate(f);
    e.target.value = "";
  };

  return (
    <div className="space-y-6 finos-page-enter">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/insurance"
            className="p-1.5 rounded-lg bg-container shadow-border-xs text-secondary hover:text-primary"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight truncate">
              {policy.policy_name}
            </h1>
            <p className="text-xs text-secondary">
              {policy.provider}
              {policy.policy_number_masked ? ` · ${policy.policy_number_masked}` : ""} ·{" "}
              {policy.policy_category}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            if (confirm(`Delete ${policy.policy_name}?`)) deletePolicyMut.mutate();
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-destructive hover:bg-destructive/10"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Delete
        </button>
      </div>

      <SegmentedTabs
        value={tab}
        onChange={setTab}
        items={[
          { id: "overview", label: "Overview" },
          { id: "members", label: "Members", count: policy.members.length },
          { id: "premiums", label: "Premiums" },
          { id: "documents", label: "Documents" },
          {
            id: "verification",
            label: "Verification",
            count: policy.verification_events.filter((e) => e.verification_status === "pending").length,
          },
        ]}
      />

      {tab === "overview" && (
        <div className="space-y-6">
          <InsetWell className="grid grid-cols-2 sm:grid-cols-4 gap-1">
            <InsetCard className="p-4">
              <div className="text-xs text-secondary">Sum Assured</div>
              <div className="mt-1 text-lg font-semibold tabular-nums" data-privacy>
                {policy.sum_assured ? formatCurrency(policy.sum_assured, policy.currency) : "—"}
              </div>
            </InsetCard>
            <InsetCard className="p-4">
              <div className="text-xs text-secondary">Premium ({policy.premium_frequency})</div>
              <div className="mt-1 text-lg font-semibold tabular-nums" data-privacy>
                {policy.premium_amount
                  ? formatCurrency(policy.premium_amount, policy.currency)
                  : "—"}
              </div>
            </InsetCard>
            <InsetCard className="p-4">
              <div className="text-xs text-secondary">Next Premium</div>
              <div className="mt-1 text-lg font-semibold">
                {policy.next_premium_date ? formatDate(policy.next_premium_date) : "—"}
              </div>
            </InsetCard>
            <InsetCard className="p-4">
              <div className="text-xs text-secondary">Status</div>
              <div className="mt-1">
                <Badge variant={policy.policy_status === "active" ? "success" : "neutral"}>
                  {policy.policy_status}
                </Badge>
              </div>
            </InsetCard>
          </InsetWell>

          <Card className="p-5 space-y-2 text-xs">
            <div className="flex justify-between py-1 border-b border-divider">
              <span className="text-secondary">Policy Owner</span>
              <span className="font-medium">{policy.policy_owner}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-divider">
              <span className="text-secondary">Commencement Date</span>
              <span className="font-medium">
                {policy.commencement_date ? formatDate(policy.commencement_date) : "—"}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-divider">
              <span className="text-secondary">Expiry Date</span>
              <span className="font-medium">
                {policy.expiry_date ? formatDate(policy.expiry_date) : "—"}
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-secondary">Verification</span>
              <Badge variant="neutral">{policy.verification_status.replace("_", " ")}</Badge>
            </div>
          </Card>
        </div>
      )}

      {tab === "members" && (
        <div className="space-y-4">
          <Card className="p-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (memberName.trim()) addMemberMut.mutate();
              }}
              className="flex flex-col sm:flex-row gap-2 items-end text-xs"
            >
              <div className="flex-1 space-y-1 w-full">
                <Label>Member Name</Label>
                <Input
                  required
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  placeholder="Full name"
                />
              </div>
              <div className="sm:w-40 space-y-1 w-full">
                <Label>Relationship</Label>
                <Select
                  value={memberRel}
                  onChange={(e) => setMemberRel(e.target.value as PolicyMemberCreate["relationship"])}
                >
                  <option value="self">Self</option>
                  <option value="spouse">Spouse</option>
                  <option value="child">Child</option>
                  <option value="parent">Parent</option>
                  <option value="other">Other</option>
                </Select>
              </div>
              <button
                type="submit"
                disabled={addMemberMut.isPending}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-primary text-inverse font-medium"
              >
                <Plus className="w-3.5 h-3.5" />
                Add member
              </button>
            </form>
          </Card>

          <SureWellTable>
            {policy.members.length === 0 ? (
              <div className="py-8 text-center text-xs text-secondary">No covered members yet.</div>
            ) : (
              policy.members.map((m) => (
                <div key={m.id} className="px-4 py-3 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-medium">{m.person_name}</div>
                    <div className="text-mini text-subdued capitalize">{m.relationship}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeMemberMut.mutate(m.id)}
                    className="p-1 text-subdued hover:text-destructive"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </SureWellTable>
        </div>
      )}

      {tab === "premiums" && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={generatePremiumsMut.isPending}
              onClick={() => generatePremiumsMut.mutate()}
              className="px-3 py-1.5 rounded-lg bg-container shadow-border-xs text-xs font-medium hover:bg-container-hover"
            >
              Generate upcoming
            </button>
            <button
              type="button"
              disabled={reconcileMut.isPending}
              onClick={() => reconcileMut.mutate()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-inverse text-xs font-medium"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${reconcileMut.isPending ? "animate-spin" : ""}`}
              />
              Reconcile
            </button>
          </div>

          <SureWellTable>
            {premiums.length === 0 ? (
              <div className="py-8 text-center text-xs text-secondary">
                No premium records yet. Click &ldquo;Generate upcoming&rdquo;.
              </div>
            ) : (
              premiums.map((pr) => (
                <div
                  key={pr.id}
                  className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-medium">Due {formatDate(pr.due_date)}</div>
                    <div className="text-mini text-subdued">
                      {pr.paid_date ? `Paid ${formatDate(pr.paid_date)}` : pr.source}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant={pr.payment_status === "paid" ? "success" : "neutral"}>
                      {pr.payment_status}
                    </Badge>
                    <span className="font-medium tabular-nums" data-privacy>
                      {formatCurrency(pr.actual_amount ?? pr.expected_amount, policy.currency)}
                    </span>
                    {pr.payment_status !== "paid" && (
                      <button
                        type="button"
                        onClick={() => markPaidMut.mutate(pr.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-primary text-inverse text-mini font-medium"
                      >
                        <Check className="w-3 h-3" /> Mark paid
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </SureWellTable>
        </div>
      )}

      {tab === "documents" && (
        <div className="space-y-4">
          <Card className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <Select
                value={docType}
                onChange={(e) => setDocType(e.target.value)}
                className="w-48"
              >
                <option value="policy_schedule">Policy Schedule</option>
                <option value="policy_bond">Policy Bond</option>
                <option value="premium_receipt">Premium Receipt</option>
                <option value="renewal_notice">Renewal Notice</option>
                <option value="policy_wording">Policy Wording</option>
                <option value="endorsement">Endorsement</option>
                <option value="claim_document">Claim Document</option>
                <option value="medical_report">Medical Report</option>
                <option value="maturity_notice">Maturity Notice</option>
                <option value="surrender_document">Surrender Document</option>
                <option value="other">Other</option>
              </Select>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-inverse font-medium cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {uploadDocMut.isPending ? "Uploading…" : "Upload file"}
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  onChange={handleFile}
                  className="hidden"
                />
              </label>
            </div>
          </Card>

          <SureWellTable>
            {documents.length === 0 ? (
              <div className="py-8 text-center text-xs text-secondary">No documents uploaded yet.</div>
            ) : (
              documents.map((doc) => (
                <div
                  key={doc.id}
                  className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium truncate">{doc.document_name}</div>
                    <div className="text-mini text-subdued">
                      {doc.document_type.replace("_", " ")} · {formatDate(doc.uploaded_at)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {doc.document_name.toLowerCase().endsWith(".pdf") && (
                      <>
                        <input
                          type="password"
                          value={verifyPdfPassword}
                          onChange={(e) => setVerifyPdfPassword(e.target.value)}
                          placeholder="PDF password"
                          aria-label="PDF password for verification"
                          className="w-28 rounded-md bg-container border border-divider px-2 py-1 text-xs text-primary placeholder:text-tertiary focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                        <button
                          type="button"
                          disabled={verifyDocMut.isPending}
                          onClick={() => verifyDocMut.mutate(doc.id)}
                          className="px-2.5 py-1 rounded-md bg-primary text-inverse font-medium hover:opacity-90 disabled:opacity-50"
                        >
                          {verifyDocMut.isPending ? "Verifying…" : "Parse & Verify"}
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      disabled={attestDocMut.isPending}
                      onClick={() => attestDocMut.mutate(doc.id)}
                      className="px-2.5 py-1 rounded-md bg-container-inset hover:bg-container-inset-hover font-medium"
                    >
                      Attest
                    </button>
                    <a
                      href={finosApi.policyDocumentDownloadUrl(doc.id)}
                      className="p-1.5 rounded-md bg-container-inset hover:bg-container-inset-hover"
                      title="Download"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              ))
            )}
          </SureWellTable>

          {verifyResult && (
            <Card className="p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium">PDF Verification Result</h3>
                <button
                  type="button"
                  onClick={() => setVerifyResult(null)}
                  className="text-mini text-secondary hover:text-primary"
                >
                  Dismiss
                </button>
              </div>
              {verifyResult.matches.length > 0 && (
                <div className="space-y-1">
                  <div className="text-mini font-medium text-success">
                    Matched ({verifyResult.matches.length})
                  </div>
                  {verifyResult.matches.map((m) => (
                    <div key={m.field} className="flex justify-between gap-2 text-mini text-secondary">
                      <span>{m.field.replace(/_/g, " ")}</span>
                      <span className="font-mono text-primary">{m.doc_value}</span>
                    </div>
                  ))}
                </div>
              )}
              {verifyResult.conflicts.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-mini font-medium text-destructive">
                    Conflicts ({verifyResult.conflicts.length})
                  </div>
                  {verifyResult.conflicts.map((c) => (
                    <div key={c.field} className="flex items-center justify-between gap-2 text-mini">
                      <span className="text-secondary">{c.field.replace(/_/g, " ")}</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono">
                          <span className="text-destructive">{c.policy_value}</span>
                          {" → "}
                          <span className="text-success">{c.doc_value}</span>
                        </span>
                        <button
                          type="button"
                          disabled={applyPdfFieldsMut.isPending}
                          onClick={() =>
                            applyPdfFieldsMut.mutate([{ field: c.field, doc_value: c.doc_value }])
                          }
                          className="px-2 py-0.5 rounded-md border border-border-subdued bg-container-inset hover:bg-surface-hover text-primary font-medium transition-colors disabled:opacity-50"
                        >
                          Use PDF
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {verifyResult.missing_on_policy.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-mini font-medium text-warning">
                      Found in PDF, missing on policy ({verifyResult.missing_on_policy.length})
                    </div>
                    <button
                      type="button"
                      disabled={applyPdfFieldsMut.isPending}
                      onClick={() => applyPdfFieldsMut.mutate(verifyResult.missing_on_policy)}
                      className="px-2.5 py-1 rounded-md bg-primary text-inverse text-mini font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
                    >
                      {applyPdfFieldsMut.isPending
                        ? "Applying…"
                        : `Accept all (${verifyResult.missing_on_policy.length})`}
                    </button>
                  </div>
                  {verifyResult.missing_on_policy.map((m) => (
                    <div key={m.field} className="flex items-center justify-between gap-2 text-mini text-secondary">
                      <span>{m.field.replace(/_/g, " ")}</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-primary">{m.doc_value}</span>
                        <button
                          type="button"
                          disabled={applyPdfFieldsMut.isPending}
                          onClick={() => applyPdfFieldsMut.mutate([m])}
                          className="px-2 py-0.5 rounded-md border border-border-subdued bg-container-inset hover:bg-surface-hover text-primary font-medium transition-colors disabled:opacity-50"
                        >
                          Accept
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}
        </div>
      )}

      {tab === "verification" && (() => {
        const MONEY_FIELDS = new Set(["sum_assured", "premium_amount", "min_due"]);
        const DATE_FIELDS = new Set(["next_premium_date", "commencement_date", "expiry_date", "maturity_date"]);
        const labelFor = (f: string) =>
          f.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
        const normVal = (f: string, v: string | null | undefined) => {
          if (!v) return "";
          const s = v.trim();
          if (MONEY_FIELDS.has(f)) {
            const n = Number(s.replace(/,/g, ""));
            return Number.isFinite(n) ? n.toFixed(2) : s.toLowerCase();
          }
          return s.toLowerCase();
        };
        const displayVal = (f: string, v: string | null | undefined) => {
          if (!v) return "—";
          if (MONEY_FIELDS.has(f)) {
            const n = Number(v.replace(/,/g, ""));
            return Number.isFinite(n) ? formatCurrency(n) : v;
          }
          if (DATE_FIELDS.has(f)) {
            return formatDate(v);
          }
          return v.replace(/_/g, " ");
        };

        const byField = new Map<string, typeof policy.verification_events>();
        for (const ev of policy.verification_events) {
          const list = byField.get(ev.field_name) ?? [];
          list.push(ev);
          byField.set(ev.field_name, list);
        }
        const rows = Array.from(byField.entries()).sort(([a], [b]) => a.localeCompare(b));

        return (
          <div className="space-y-4">
            <SureWellTable>
              {rows.length === 0 ? (
                <div className="py-8 text-center text-xs text-secondary">
                  No verification records yet. Upload a policy PDF and click Parse &amp; Verify.
                </div>
              ) : (
                rows.map(([field, events]) => {
                  const docEv = events.find(
                    (e) => e.source_type === "official_document" || e.verification_status === "verified"
                  );
                  const manualEv = events.find((e) => e.source_type === "manual_entry");
                  const pendingEv = events.find(
                    (e) => e.verification_status === "pending" && e.source_type !== "manual_entry"
                  );
                  const hasConflict =
                    docEv != null &&
                    manualEv != null &&
                    normVal(field, docEv.proposed_value) !== normVal(field, manualEv.proposed_value);
                  const isVerified = docEv != null && !hasConflict;
                  const primaryVal = docEv?.proposed_value ?? manualEv?.proposed_value ?? events[0]?.proposed_value;

                  return (
                    <div
                      key={field}
                      className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-secondary font-medium">{labelFor(field)}</span>
                          <Badge
                            variant={
                              hasConflict
                                ? "destructive"
                                : isVerified
                                  ? "success"
                                  : "neutral"
                            }
                          >
                            {hasConflict
                              ? "Conflict"
                              : isVerified
                                ? "Verified by document"
                                : "Manual only"}
                          </Badge>
                        </div>
                        {hasConflict ? (
                          <div className="flex flex-wrap items-center gap-2 text-mini">
                            <span className="text-destructive line-through font-mono">
                              Manual: <span data-privacy>{displayVal(field, manualEv?.proposed_value)}</span>
                            </span>
                            <span className="text-subdued">→</span>
                            <span className="text-success font-mono font-medium">
                              Document: <span data-privacy>{displayVal(field, docEv?.proposed_value)}</span>
                            </span>
                          </div>
                        ) : (
                          <div className="text-sm font-semibold text-primary tabular-nums">
                            <span data-privacy>{displayVal(field, primaryVal)}</span>
                          </div>
                        )}
                      </div>

                      {pendingEv && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => confirmEventMut.mutate(pendingEv.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-primary text-inverse font-medium"
                          >
                            <Check className="w-3 h-3" /> Use document
                          </button>
                          <button
                            type="button"
                            onClick={() => rejectEventMut.mutate(pendingEv.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-destructive hover:bg-destructive/10"
                          >
                            <X className="w-3 h-3" /> Keep manual
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </SureWellTable>

            {policy.verification_events.length > 0 && (
              <details className="rounded-xl border border-divider bg-container/40 px-4 py-2.5 text-xs">
                <summary className="cursor-pointer text-mini font-medium text-secondary hover:text-primary">
                  Raw verification history ({policy.verification_events.length})
                </summary>
                <div className="mt-2 divide-y divide-divider">
                  {policy.verification_events.map((ev) => (
                    <div key={ev.id} className="py-2 flex items-center justify-between gap-2 text-mini">
                      <span className="text-secondary">
                        {labelFor(ev.field_name)}: <span className="font-mono text-primary" data-privacy>{ev.proposed_value ?? "—"}</span>
                      </span>
                      <span className="text-subdued">
                        {ev.source_type} · {ev.verification_status}
                      </span>
                    </div>
                  ))}
                </div>
              </details>
            )}
          </div>
        );
      })()}
    </div>
  );
}
