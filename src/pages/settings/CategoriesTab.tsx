import { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Download,
  History,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { finosApi } from "@/api/client";
import type {
  CategoryRuleRead,
  RuleAction,
  RuleCondition,
  RuleConditionGroup,
  RuleGroupRead,
  RulePreviewResult,
} from "@/api/types";
import { Badge } from "@/components/ds/Badge";
import { Button } from "@/components/ds/Button";
import { Card } from "@/components/ds/Card";
import { CategorySelect } from "@/components/ds/CategorySelect";
import { EmptyState } from "@/components/ds/EmptyState";
import { Input, Label, Select, Switch } from "@/components/ds/Field";
import { Modal } from "@/components/ds/Modal";
import { useToast } from "@/components/ds/Toast";
import { cn } from "@/lib/cn";
import { confirmMerchantMatches } from "@/lib/transactionList";
import { TagsCard } from "./TagsCard";

const FIELD_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "text", label: "Description + merchant" },
  { value: "description", label: "Description" },
  { value: "merchant_clean", label: "Clean merchant" },
  { value: "amount", label: "Amount (abs)" },
  { value: "txn_type", label: "Transaction type" },
  { value: "direction", label: "Direction (debit/credit)" },
  { value: "account_id", label: "Account ID" },
  { value: "tag", label: "Tag" },
  { value: "notes", label: "Notes" },
  { value: "category", label: "Auto category" },
  { value: "user_category", label: "User category" },
  { value: "source", label: "Source" },
  { value: "nature", label: "Money nature" },
  { value: "txn_date", label: "Transaction date (YYYY-MM-DD)" },
  { value: "is_pending", label: "Pending?" },
  { value: "confidence", label: "Confidence" },
];

const OPERATOR_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "contains", label: "contains" },
  { value: "not_contains", label: "does not contain" },
  { value: "exact", label: "equals" },
  { value: "eq", label: "equals" },
  { value: "neq", label: "not equals" },
  { value: "regex", label: "matches regex" },
  { value: "starts_with", label: "starts with" },
  { value: "ends_with", label: "ends with" },
  { value: "gt", label: ">" },
  { value: "gte", label: "≥" },
  { value: "lt", label: "<" },
  { value: "lte", label: "≤" },
  { value: "between", label: "between (low,high)" },
  { value: "in", label: "in (comma list)" },
  { value: "is_null", label: "is empty/null" },
  { value: "is_empty", label: "is empty" },
];

const ACTION_TYPES: Array<{ value: string; label: string }> = [
  { value: "set_category", label: "Set category" },
  { value: "set_merchant", label: "Set clean merchant" },
  { value: "set_notes", label: "Set notes" },
  { value: "append_notes", label: "Append notes" },
  { value: "add_tags", label: "Add tags" },
  { value: "remove_tags", label: "Remove tags" },
  { value: "set_tags", label: "Replace tags" },
  { value: "mark_transfer", label: "Mark as transfer/payment" },
  { value: "split", label: "Split transaction" },
  { value: "ai_categorize", label: "Send to AI categorization" },
];

function isGroup(node: RuleCondition | RuleConditionGroup): node is RuleConditionGroup {
  return typeof node === "object" && node !== null && Array.isArray((node as RuleConditionGroup).children);
}

function newLeaf(): RuleCondition {
  return { field: "text", operator: "contains", value: "" };
}

function conditionsFromRule(rule: CategoryRuleRead): RuleConditionGroup {
  if (rule.conditions) return rule.conditions;
  const children: Array<RuleCondition | RuleConditionGroup> = [];
  if (rule.merchant_clean) {
    children.push({ field: "merchant_clean", operator: "contains", value: rule.merchant_clean });
  }
  if (rule.amount_exact) children.push({ field: "amount", operator: "eq", value: rule.amount_exact });
  if (rule.amount_min) children.push({ field: "amount", operator: "gte", value: rule.amount_min });
  if (rule.amount_max) children.push({ field: "amount", operator: "lte", value: rule.amount_max });
  if (rule.pattern) {
    children.push({
      field: "text",
      operator: rule.pattern_type === "regex" || rule.pattern_type === "exact" ? rule.pattern_type : "contains",
      value: rule.pattern,
    });
  }
  return { op: "and", children: children.length ? children : [newLeaf()] };
}

function actionsFromRule(rule: CategoryRuleRead): RuleAction[] {
  if (rule.actions?.length) return rule.actions;
  if (!rule.category) return [];
  return [{ type: "set_category", category: rule.category, subcategory: rule.subcategory }];
}

function summarizeConditions(group: RuleConditionGroup): string {
  const parts: string[] = [];
  for (const child of group.children) {
    if (isGroup(child)) {
      parts.push(`(${summarizeConditions(child)})`);
    } else if (child.operator === "is_null" || child.operator === "is_empty") {
      parts.push(`${child.field} ${child.operator === "is_null" ? "is empty" : "is empty"}`);
    } else {
      const fieldLabel = FIELD_OPTIONS.find((f) => f.value === child.field)?.label ?? child.field;
      parts.push(`${fieldLabel} ${child.operator} ${String(child.value ?? "")}`);
    }
  }
  return parts.join(group.op === "or" ? " OR " : " AND ");
}

function summarizeActions(actions: RuleAction[] | null | undefined): string {
  if (!actions?.length) return "No actions";
  return actions
    .map((a) => {
      if (a.type === "set_category") return `category → ${a.category}`;
      if (a.type === "set_merchant") return `merchant → ${a.merchant}`;
      if (a.type === "set_notes" || a.type === "append_notes") return `${a.type === "set_notes" ? "notes" : "append notes"}: ${a.notes}`;
      if (a.type === "add_tags" || a.type === "set_tags" || a.type === "remove_tags") {
        return `${a.type.replace("_", " ")} ${(a.tags ?? []).join(", ")}`;
      }
      if (a.type === "mark_transfer") return `mark ${a.kind ?? "transfer"}`;
      if (a.type === "split") return `split (${a.allocations?.length ?? 0} parts)`;
      if (a.type === "ai_categorize") return "AI categorize";
      return a.type;
    })
    .join(" · ");
}

// ── Condition tree editor ─────────────────────────────────────────────────────

function ConditionGroupEditor({
  group,
  onChange,
  depth = 0,
}: {
  group: RuleConditionGroup;
  onChange: (next: RuleConditionGroup) => void;
  depth?: number;
}) {
  const updateChild = (index: number, next: RuleCondition | RuleConditionGroup) => {
    const children = group.children.map((c, i) => (i === index ? next : c));
    onChange({ ...group, children });
  };
  const removeChild = (index: number) => {
    onChange({ ...group, children: group.children.filter((_, i) => i !== index) });
  };
  return (
    <div className={cn("space-y-2 rounded-xl border border-divider p-2.5 bg-container-inset", depth > 0 && "bg-container")}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 text-mini">
          <span className="text-secondary">Match</span>
          <div className="inline-flex rounded-lg border border-divider overflow-hidden">
            {(["and", "or"] as const).map((op) => (
              <button
                key={op}
                type="button"
                onClick={() => onChange({ ...group, op })}
                className={cn(
                  "px-2 py-0.5 text-micro uppercase tracking-wide",
                  group.op === op ? "bg-primary text-inverse" : "text-secondary hover:text-primary"
                )}
              >
                {op}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onChange({ ...group, children: [...group.children, newLeaf()] })}
            className="text-mini text-secondary hover:text-primary inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-container-hover"
          >
            <Plus className="w-3 h-3" /> Condition
          </button>
          {depth < 2 && (
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...group,
                  children: [...group.children, { op: "or", children: [newLeaf()] }],
                })
              }
              className="text-mini text-secondary hover:text-primary inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-container-hover"
            >
              <Plus className="w-3 h-3" /> Group
            </button>
          )}
        </div>
      </div>
      {group.children.length === 0 && (
        <div className="text-mini text-subdued">No conditions yet — add one to match transactions.</div>
      )}
      {group.children.map((child, index) => {
        if (isGroup(child)) {
          return (
            <div key={index} className="flex items-start gap-2">
              <div className="flex-1">
                <ConditionGroupEditor
                  group={child}
                  onChange={(next) => updateChild(index, next)}
                  depth={depth + 1}
                />
              </div>
              <button
                type="button"
                aria-label="Remove group"
                onClick={() => removeChild(index)}
                className="p-1.5 rounded-lg text-secondary hover:text-destructive hover:bg-destructive/10 mt-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        }
        const isValueless = child.operator === "is_null" || child.operator === "is_empty";
        return (
          <div key={index} className="grid grid-cols-1 sm:grid-cols-[1.2fr_1.1fr_1.4fr_auto] gap-1.5 items-center">
            <Select
              value={child.field}
              onChange={(e) => updateChild(index, { ...child, field: e.target.value })}
            >
              {FIELD_OPTIONS.map((f) => (
                <option key={f.value} value={f.value}>{f.label}</option>
              ))}
            </Select>
            <Select
              value={child.operator}
              onChange={(e) => {
                const operator = e.target.value;
                updateChild(index, {
                  ...child,
                  operator,
                  value: operator === "is_null" || operator === "is_empty" ? null : child.value ?? "",
                });
              }}
            >
              {OPERATOR_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </Select>
            {isValueless ? (
              <div />
            ) : child.field === "is_pending" ? (
              <Select
                value={String(child.value ?? "false")}
                onChange={(e) => updateChild(index, { ...child, value: e.target.value === "true" })}
              >
                <option value="true">true</option>
                <option value="false">false</option>
              </Select>
            ) : (
              <Input
                value={String(child.value ?? "")}
                onChange={(e) => updateChild(index, { ...child, value: e.target.value })}
                placeholder="Value"
              />
            )}
            <button
              type="button"
              aria-label="Remove condition"
              onClick={() => removeChild(index)}
              className="p-1.5 rounded-lg text-secondary hover:text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

// ── Actions editor ────────────────────────────────────────────────────────────

function ActionRow({
  action,
  categories,
  onChange,
  onRemove,
}: {
  action: RuleAction;
  categories: string[];
  onChange: (next: RuleAction) => void;
  onRemove: () => void;
}) {
  const changeType = (type: string) => {
    const next: RuleAction = { type };
    if (type === "set_category") next.category = categories[0] ?? "";
    if (type === "set_merchant") next.merchant = "";
    if (type === "set_notes" || type === "append_notes") next.notes = "";
    if (type === "add_tags" || type === "set_tags" || type === "remove_tags") next.tags = [];
    if (type === "mark_transfer") next.kind = "transfer";
    if (type === "split") {
      next.allocations = [
        { category: categories[0] ?? "", amount: "" },
        { category: categories[1] ?? categories[0] ?? "", amount: "" },
      ];
    }
    onChange(next);
  };

  return (
    <div className="rounded-xl border border-divider p-2.5 space-y-2 bg-container-inset">
      <div className="flex items-center gap-2">
        <Select value={action.type} onChange={(e) => changeType(e.target.value)} className="max-w-[220px]">
          {ACTION_TYPES.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </Select>
        <button
          type="button"
          aria-label="Remove action"
          onClick={onRemove}
          className="p-1.5 rounded-lg text-secondary hover:text-destructive hover:bg-destructive/10 ml-auto"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
      {action.type === "set_category" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <CategorySelect
            variant="field"
            value={action.category ?? ""}
            options={categories}
            onChange={(v) => onChange({ ...action, category: v })}
          />
          <Input
            value={action.subcategory ?? ""}
            onChange={(e) => onChange({ ...action, subcategory: e.target.value || null })}
            placeholder="Subcategory (optional)"
          />
        </div>
      )}
      {action.type === "set_merchant" && (
        <Input
          value={action.merchant ?? ""}
          onChange={(e) => onChange({ ...action, merchant: e.target.value })}
          placeholder="Clean merchant name"
        />
      )}
      {(action.type === "set_notes" || action.type === "append_notes") && (
        <Input
          value={action.notes ?? ""}
          onChange={(e) => onChange({ ...action, notes: e.target.value })}
          placeholder="Note text"
        />
      )}
      {(action.type === "add_tags" || action.type === "remove_tags" || action.type === "set_tags") && (
        <Input
          value={(action.tags ?? []).join(", ")}
          onChange={(e) =>
            onChange({
              ...action,
              tags: e.target.value.split(",").map((t) => t.trim()).filter(Boolean),
            })
          }
          placeholder="Tag names, comma separated (new tags are created)"
        />
      )}
      {action.type === "mark_transfer" && (
        <Select
          value={action.kind ?? "transfer"}
          onChange={(e) => onChange({ ...action, kind: e.target.value })}
        >
          <option value="transfer">Own-account transfer</option>
          <option value="cc_payment">Credit card payment</option>
          <option value="loan_payment">Loan payment</option>
          <option value="investment">Investment contribution</option>
        </Select>
      )}
      {action.type === "split" && (
        <div className="space-y-1.5">
          {(action.allocations ?? []).map((alloc, i) => (
            <div key={i} className="grid grid-cols-[1.2fr_0.8fr_auto] gap-1.5 items-center">
              <CategorySelect
                variant="field"
                value={alloc.category}
                options={categories}
                onChange={(v) => {
                  const allocations = (action.allocations ?? []).map((a, j) =>
                    j === i ? { ...a, category: v } : a
                  );
                  onChange({ ...action, allocations });
                }}
              />
              <Input
                value={alloc.amount ?? ""}
                onChange={(e) => {
                  const allocations = (action.allocations ?? []).map((a, j) =>
                    j === i ? { ...a, amount: e.target.value } : a
                  );
                  onChange({ ...action, allocations });
                }}
                placeholder="Amount"
              />
              <button
                type="button"
                aria-label="Remove allocation"
                onClick={() =>
                  onChange({ ...action, allocations: (action.allocations ?? []).filter((_, j) => j !== i) })
                }
                className="p-1.5 text-secondary hover:text-destructive"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          <button
            type="button"
            className="text-mini text-secondary hover:text-primary inline-flex items-center gap-1"
            onClick={() =>
              onChange({
                ...action,
                allocations: [...(action.allocations ?? []), { category: categories[0] ?? "", amount: "" }],
              })
            }
          >
            <Plus className="w-3 h-3" /> Split row
          </button>
          <p className="text-mini text-subdued">Amounts must add up to the transaction total.</p>
        </div>
      )}
    </div>
  );
}

// ── Rule editor modal ─────────────────────────────────────────────────────────

function RuleEditorModal({
  rule,
  groups,
  categories,
  onClose,
}: {
  rule: CategoryRuleRead | null;
  groups: RuleGroupRead[];
  categories: string[];
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [label, setLabel] = useState(rule?.label ?? "");
  const [priority, setPriority] = useState(rule?.priority ?? 0);
  const [groupId, setGroupId] = useState(rule?.group_id ?? "");
  const [conditions, setConditions] = useState<RuleConditionGroup>(
    rule ? conditionsFromRule(rule) : { op: "and", children: [newLeaf()] }
  );
  const [actions, setActions] = useState<RuleAction[]>(
    rule ? actionsFromRule(rule) : [{ type: "set_category", category: categories[0] ?? "" }]
  );
  const [preview, setPreview] = useState<RulePreviewResult | null>(null);

  const primaryCategory =
    actions.find((a) => a.type === "set_category")?.category ?? rule?.category ?? "";

  const saveMut = useMutation({
    mutationFn: () => {
      const payload = {
        label: label.trim() || null,
        group_id: groupId || null,
        priority,
        position: rule?.position ?? 0,
        category: primaryCategory || null,
        conditions,
        actions,
      };
      return rule
        ? finosApi.updateCategoryRule(rule.id, payload)
        : finosApi.createCategoryRule(payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["categoryRules"] });
      qc.invalidateQueries({ queryKey: ["categoryRuleHealth"] });
      toast(rule ? "Rule updated" : "Rule created", "success");
      onClose();
    },
    onError: (err: Error) => toast(err.message || "Could not save rule", "error"),
  });

  const previewMut = useMutation({
    mutationFn: () =>
      finosApi.previewCategoryRule({
        rule_id: rule?.id,
        conditions,
        actions,
        priority,
        category: primaryCategory || null,
        limit: 5,
      }),
    onSuccess: (res) => setPreview(res),
    onError: (err: Error) => toast(err.message || "Preview failed", "error"),
  });

  return (
    <Modal open onClose={onClose} title={rule ? "Edit rule" : "New rule"} size="lg">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          saveMut.mutate();
        }}
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1 sm:col-span-2">
            <Label>Rule name</Label>
            <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Swiggy orders" />
          </div>
          <div className="space-y-1">
            <Label>Priority</Label>
            <Input type="number" value={priority} onChange={(e) => setPriority(Number(e.target.value) || 0)} />
          </div>
        </div>
        <div className="space-y-1">
          <Label>Group</Label>
          <Select value={groupId} onChange={(e) => setGroupId(e.target.value)}>
            <option value="">Ungrouped</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </Select>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>Conditions</Label>
            <span className="text-mini text-secondary">First matching rule wins</span>
          </div>
          <ConditionGroupEditor group={conditions} onChange={setConditions} />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>Actions</Label>
            <button
              type="button"
              onClick={() =>
                setActions([
                  ...actions,
                  { type: "set_category", category: categories[0] ?? "" },
                ])
              }
              className="text-mini text-secondary hover:text-primary inline-flex items-center gap-1"
            >
              <Plus className="w-3 h-3" /> Add action
            </button>
          </div>
          {actions.length === 0 && <div className="text-mini text-subdued">Add at least one action.</div>}
          {actions.map((action, i) => (
            <ActionRow
              key={i}
              action={action}
              categories={categories}
              onChange={(next) => setActions(actions.map((a, j) => (j === i ? next : a)))}
              onRemove={() => setActions(actions.filter((_, j) => j !== i))}
            />
          ))}
        </div>

        {preview && (
          <Card className="p-3 space-y-2 bg-container-inset">
            <div className="text-xs font-medium">
              Preview: matches {preview.match_count} transaction{preview.match_count === 1 ? "" : "s"}
            </div>
            {preview.samples.length === 0 ? (
              <div className="text-mini text-secondary">
                No transactions where this rule would win (existing higher-precedence rules may cover them).
              </div>
            ) : (
              <div className="space-y-1">
                {preview.samples.map((sample) => (
                  <div key={sample.id} className="text-mini flex flex-wrap gap-x-2 text-secondary">
                    <span>{sample.txn_date}</span>
                    <span className="text-primary truncate max-w-[260px]">{sample.description_raw}</span>
                    <span>{sample.amount}</span>
                    {sample.current_category && <span>now: {sample.current_category}</span>}
                    <span className="text-success">
                      → {sample.result_category ?? "unchanged"}
                      {sample.result_merchant ? ` · ${sample.result_merchant}` : ""}
                      {sample.result_txn_type ? ` · ${sample.result_txn_type}` : ""}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        <div className="flex justify-between gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => previewMut.mutate()}
            disabled={previewMut.isPending}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {previewMut.isPending ? "Previewing…" : "Preview matches"}
          </Button>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMut.isPending}>
              {saveMut.isPending ? "Saving…" : rule ? "Save changes" : "Create rule"}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

// ── Rules manager ─────────────────────────────────────────────────────────────

function RulesCard() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [editor, setEditor] = useState<CategoryRuleRead | null | "new">(null);
  const [showRuns, setShowRuns] = useState(false);
  const [newGroup, setNewGroup] = useState("");
  const [applyFrom, setApplyFrom] = useState("");
  const [applyTo, setApplyTo] = useState("");
  const [applyingMode, setApplyingMode] = useState<"rules" | "llm" | null>(null);

  const { data: rules = [] } = useQuery({ queryKey: ["categoryRules"], queryFn: finosApi.categoryRules });
  const { data: groups = [] } = useQuery({ queryKey: ["categoryRuleGroups"], queryFn: finosApi.categoryRuleGroups });
  const { data: categories = [] } = useQuery({ queryKey: ["categories", "standard"], queryFn: finosApi.standardCategories });
  const { data: health } = useQuery({ queryKey: ["categoryRuleHealth"], queryFn: finosApi.categoryRuleHealth });
  const { data: runs = [] } = useQuery({
    queryKey: ["categoryRuleRuns"],
    queryFn: () => finosApi.categoryRuleRuns(undefined, 30),
    enabled: showRuns,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["categoryRules"] });
    qc.invalidateQueries({ queryKey: ["categoryRuleHealth"] });
    qc.invalidateQueries({ queryKey: ["categoryRuleRuns"] });
    qc.invalidateQueries({ queryKey: ["transactions"] });
  };

  const toggleMut = useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) =>
      finosApi.updateCategoryRule(id, { is_active }),
    onSuccess: invalidate,
    onError: (err: Error) => toast(err.message || "Could not update rule", "error"),
  });
  const deleteMut = useMutation({
    mutationFn: (id: string) => finosApi.deleteCategoryRule(id),
    onSuccess: invalidate,
    onError: (err: Error) => toast(err.message || "Could not delete rule", "error"),
  });
  const reorderMut = useMutation({
    mutationFn: (items: Array<{ id: string; group_id?: string | null; position?: number }>) =>
      finosApi.reorderCategoryRules(items),
    onSuccess: invalidate,
    onError: (err: Error) => toast(err.message || "Could not reorder rules", "error"),
  });

  const createGroupMut = useMutation({
    mutationFn: () => finosApi.createCategoryRuleGroup(newGroup.trim(), groups.length),
    onSuccess: () => {
      setNewGroup("");
      qc.invalidateQueries({ queryKey: ["categoryRuleGroups"] });
    },
    onError: (err: Error) => toast(err.message || "Could not create group", "error"),
  });
  const groupMut = useMutation({
    mutationFn: ({ id, body }: { id: string; body: { name?: string; is_active?: boolean } }) =>
      finosApi.updateCategoryRuleGroup(id, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["categoryRuleGroups"] });
      invalidate();
    },
  });
  const deleteGroupMut = useMutation({
    mutationFn: (id: string) => finosApi.deleteCategoryRuleGroup(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["categoryRuleGroups"] });
      invalidate();
    },
  });

  const runApply = async (useLlm: boolean) => {
    setApplyingMode(useLlm ? "llm" : "rules");
    try {
      let total = 0;
      let rulesApplied = 0;
      let llmApplied = 0;
      let skipped: string | null = null;
      for (let i = 0; i < 10; i++) {
        const res = await finosApi.applyCategoryRules(useLlm, applyFrom || undefined, applyTo || undefined);
        rulesApplied += res.rules_applied;
        llmApplied += res.llm_applied;
        total = res.total_updated;
        skipped = res.llm_skipped_reason;
        if (!res.total_updated) break;
      }
      toast(
        `Updated ${total} transaction(s) — rules ${rulesApplied}, AI ${llmApplied}${
          skipped ? ` (${skipped})` : ""
        }`,
        "success"
      );
      invalidate();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not apply rules", "error");
    } finally {
      setApplyingMode(null);
    }
  };

  const handleExport = async () => {
    try {
      const data = await finosApi.exportCategoryRules();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "finsure-rules.json";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not export rules", "error");
    }
  };

  const handleImport = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text());
      const list = Array.isArray(parsed) ? parsed : parsed.rules;
      if (!Array.isArray(list)) throw new Error("File must contain a rules array");
      const res = await finosApi.importCategoryRules(list);
      toast(`Imported ${res.created} rule(s), skipped ${res.skipped_duplicates} duplicate(s)`, "success");
      invalidate();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not import rules", "error");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const suggested = rules.filter((r) => r.source === "learned" && !r.is_active);
  const hasHealthIssues =
    (health?.never_matched.length ?? 0) + (health?.similar.length ?? 0) + (health?.recent_errors.length ?? 0) > 0;

  const moveRule = (groupKey: string | null, index: number, direction: -1 | 1) => {
    const subset = rules.filter((r) => (r.group_id ?? null) === groupKey);
    const target = index + direction;
    if (target < 0 || target >= subset.length) return;
    const reordered = [...subset];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    reorderMut.mutate(reordered.map((r, i) => ({ id: r.id, group_id: r.group_id ?? null, position: i })));
  };

  const renderRule = (rule: CategoryRuleRead, subsetIndex: number, subsetSize: number) => (
    <div key={rule.id} className="py-3 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm font-medium truncate">
              {rule.label || rule.category || rule.pattern || "Rule"}
            </span>
            <Badge variant="neutral">
              {rule.source === "seed" ? "Built-in" : rule.source === "learned" ? "Learned" : "Yours"}
            </Badge>
            {(rule.conditions ?? conditionsFromRule(rule)) && (
              <Badge variant="info" className="capitalize">{rule.priority} priority</Badge>
            )}
            {rule.hit_count === 0 && <Badge variant="warning">never matched</Badge>}
          </div>
          <div className="text-mini text-secondary break-words">
            <span className="text-primary">When</span> {summarizeConditions(rule.conditions ?? conditionsFromRule(rule))}
          </div>
          <div className="text-mini text-secondary break-words">
            <span className="text-primary">Then</span> {summarizeActions(rule.actions ?? actionsFromRule(rule))}
          </div>
          <div className="text-micro text-subdued">
            hit {rule.hit_count}×{rule.last_matched_at ? ` · last ${new Date(rule.last_matched_at).toLocaleDateString()}` : ""}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            aria-label="Move up"
            disabled={subsetIndex === 0}
            onClick={() => moveRule(rule.group_id ?? null, subsetIndex, -1)}
            className="p-1.5 rounded-lg text-secondary hover:text-primary disabled:opacity-30"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Move down"
            disabled={subsetIndex === subsetSize - 1}
            onClick={() => moveRule(rule.group_id ?? null, subsetIndex, 1)}
            className="p-1.5 rounded-lg text-secondary hover:text-primary disabled:opacity-30"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
          <Switch
            checked={rule.is_active}
            onChange={(v) => toggleMut.mutate({ id: rule.id, is_active: v })}
          />
          <button
            type="button"
            aria-label="Edit rule"
            onClick={() => setEditor(rule)}
            className="p-1.5 rounded-lg text-secondary hover:text-primary hover:bg-container-hover"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Delete rule"
            onClick={() => {
              if (window.confirm("Delete this rule?")) deleteMut.mutate(rule.id);
            }}
            className="p-1.5 rounded-lg text-secondary hover:text-destructive hover:bg-destructive/10"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  const groupedSections: Array<{ key: string | null; title: string; group: RuleGroupRead | null }> = [
    ...groups.map((g) => ({ key: g.id as string | null, title: g.name, group: g })),
    { key: null, title: "Ungrouped", group: null },
  ];

  return (
    <div className="space-y-4">
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-medium">Rules</h2>
            <p className="text-mini text-secondary">
              First matching rule (ordered by group, position, then priority) runs its actions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => setEditor("new")}>
              <Plus className="w-3.5 h-3.5" /> New rule
            </Button>
            <Button size="sm" variant="outline" onClick={() => setShowRuns(true)}>
              <History className="w-3.5 h-3.5" />
              {hasHealthIssues ? "Runs & health •" : "Runs & health"}
            </Button>
            <Button size="sm" variant="outline" onClick={() => void handleExport()}>
              <Download className="w-3.5 h-3.5" /> Export
            </Button>
            <Button size="sm" variant="outline" onClick={() => fileInputRef.current?.click()}>
              <Upload className="w-3.5 h-3.5" /> Import
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImport(f);
              }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-container-inset border border-divider p-3">
          <span className="text-xs font-medium">Apply rules</span>
          <Input type="date" value={applyFrom} onChange={(e) => setApplyFrom(e.target.value)} className="w-auto" />
          <Input type="date" value={applyTo} onChange={(e) => setApplyTo(e.target.value)} className="w-auto" />
          <Button variant="outline" size="sm" disabled={applyingMode !== null} onClick={() => void runApply(false)}>
            {applyingMode === "rules" ? "Applying…" : "Apply rules"}
          </Button>
          <Button size="sm" disabled={applyingMode !== null} onClick={() => void runApply(true)}>
            <Sparkles className="w-3.5 h-3.5" />
            {applyingMode === "llm" ? "Applying…" : "Apply rules + AI"}
          </Button>
        </div>

        {/* Groups */}
        <div className="space-y-2">
          <Label>Rule groups</Label>
          <div className="flex flex-wrap items-center gap-2">
            {groups.map((g) => (
              <div
                key={g.id}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border border-divider pl-3 pr-1.5 py-1 bg-container-inset",
                  !g.is_active && "opacity-60"
                )}
              >
                <button
                  type="button"
                  onClick={() => {
                    const name = window.prompt("Rename group", g.name)?.trim();
                    if (name && name !== g.name) groupMut.mutate({ id: g.id, body: { name } });
                  }}
                  className="text-micro font-medium text-primary hover:underline"
                  title={g.is_active ? "Active — click to rename" : "Inactive — click to rename"}
                >
                  {g.name}
                </button>
                <button
                  type="button"
                  title={g.is_active ? "Deactivate group" : "Activate group"}
                  onClick={() => groupMut.mutate({ id: g.id, body: { is_active: !g.is_active } })}
                  className="text-micro text-secondary hover:text-primary px-1"
                >
                  {g.is_active ? "on" : "off"}
                </button>
                <button
                  type="button"
                  aria-label={`Delete group ${g.name}`}
                  onClick={() => {
                    if (window.confirm(`Delete group "${g.name}"? Rules stay, but become ungrouped.`)) {
                      deleteGroupMut.mutate(g.id);
                    }
                  }}
                  className="p-1 rounded-full text-secondary hover:text-destructive"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
            <form
              className="inline-flex items-center gap-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                if (newGroup.trim()) createGroupMut.mutate();
              }}
            >
              <Input
                value={newGroup}
                onChange={(e) => setNewGroup(e.target.value)}
                placeholder="New group name"
                className="w-40"
              />
              <Button type="submit" size="sm" variant="secondary" disabled={!newGroup.trim() || createGroupMut.isPending}>
                Add group
              </Button>
            </form>
          </div>
        </div>

        {suggested.length > 0 && (
          <Card className="p-4 space-y-2 border-warning/30 bg-warning/5">
            <h3 className="text-sm font-medium text-warning">
              Suggested rules from your corrections ({suggested.length})
            </h3>
            <div className="divide-y divide-divider">
              {suggested.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0 text-mini">
                    <span className="font-medium">{r.pattern}</span>
                    <span className="text-secondary"> → {r.category}</span>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <Button size="sm" onClick={() => toggleMut.mutate({ id: r.id, is_active: true })}>
                      Approve
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => deleteMut.mutate(r.id)}>
                      Dismiss
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}
      </Card>

      {rules.length === 0 ? (
        <Card className="p-5">
          <EmptyState title="No rules yet" description="Create a rule to categorize transactions automatically." />
        </Card>
      ) : (
        groupedSections.map(({ key, title, group }) => {
          const subset = rules.filter((r) => (r.group_id ?? null) === key);
          if (key === null && subset.length === 0) return null;
          if (key !== null && !group) return null;
          return (
            <Card key={key ?? "ungrouped"} className={cn("p-5 space-y-3", group && !group.is_active && "opacity-60")}>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-medium">{title}</h3>
                <span className="text-mini text-secondary">{subset.length} rule{subset.length === 1 ? "" : "s"}</span>
                {group && !group.is_active && <Badge variant="neutral">inactive</Badge>}
              </div>
              {subset.length === 0 ? (
                <p className="text-mini text-subdued">No rules in this group.</p>
              ) : (
                <div className="divide-y divide-divider">
                  {subset.map((rule, i) => renderRule(rule, i, subset.length))}
                </div>
              )}
            </Card>
          );
        })
      )}

      {editor && (
        <RuleEditorModal
          rule={editor === "new" ? null : editor}
          groups={groups}
          categories={categories}
          onClose={() => setEditor(null)}
        />
      )}

      {showRuns && (
        <Modal open onClose={() => setShowRuns(false)} title="Rule runs & health" size="lg">
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <p className="text-mini text-secondary">Recent runs (newest first) and rule health signals.</p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  qc.invalidateQueries({ queryKey: ["categoryRuleRuns"] });
                  qc.invalidateQueries({ queryKey: ["categoryRuleHealth"] });
                }}
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh
              </Button>
            </div>
            {health && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { label: "Never matched (3d+)", items: health.never_matched },
                  { label: "Similar rules", items: health.similar },
                  { label: "Recent errors", items: health.recent_errors },
                ].map((section) => (
                  <div key={section.label} className="rounded-xl border border-divider p-3 space-y-1">
                    <div className="text-xs font-medium">{section.label}</div>
                    {section.items.length === 0 ? (
                      <div className="text-mini text-subdued">None</div>
                    ) : (
                      section.items.map((item) => (
                        <div key={item.id} className="text-mini text-secondary truncate">
                          {item.label || item.category || item.id}
                        </div>
                      ))
                    )}
                  </div>
                ))}
              </div>
            )}
            {runs.length === 0 ? (
              <div className="text-mini text-secondary">No rule runs recorded yet.</div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-divider">
                <table className="w-full text-mini">
                  <thead className="bg-container-inset text-secondary">
                    <tr>
                      <th className="text-left px-3 py-2 font-medium">When</th>
                      <th className="text-left px-3 py-2 font-medium">Trigger</th>
                      <th className="text-right px-3 py-2 font-medium">Scanned</th>
                      <th className="text-right px-3 py-2 font-medium">Matched</th>
                      <th className="text-right px-3 py-2 font-medium">Changed</th>
                      <th className="text-right px-3 py-2 font-medium">ms</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-divider">
                    {runs.map((run) => (
                      <tr key={run.id}>
                        <td className="px-3 py-1.5">{new Date(run.started_at).toLocaleString()}</td>
                        <td className="px-3 py-1.5 capitalize">{run.trigger}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{run.scanned}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{run.matched}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{run.changed}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{run.duration_ms ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

// ── Custom categories + merchants (kept from the old tab) ─────────────────────

function CustomCategoryCard() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const { data = [] } = useQuery({ queryKey: ["categories", "custom"], queryFn: finosApi.customCategories });
  const createMut = useMutation({
    mutationFn: () => finosApi.createCustomCategory(name.trim()),
    onSuccess: () => {
      setName("");
      qc.invalidateQueries({ queryKey: ["categories"] });
      toast("Category added", "success");
    },
    onError: (err: Error) => toast(err.message || "Could not add category", "error"),
  });
  const renameMut = useMutation({
    mutationFn: ({ id, next }: { id: string; next: string }) => finosApi.renameCustomCategory(id, next),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["categories"] });
      qc.invalidateQueries({ queryKey: ["transactions"] });
    },
    onError: (err: Error) => toast(err.message || "Could not rename category", "error"),
  });
  const deleteMut = useMutation({
    mutationFn: (id: string) => finosApi.deleteCustomCategory(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["categories"] }),
    onError: (err: Error) => toast(err.message || "Could not delete category", "error"),
  });
  return (
    <Card className="p-5 space-y-3">
      <h2 className="text-sm font-medium">Custom category</h2>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) createMut.mutate();
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Pet Care" />
        <Button type="submit" disabled={!name.trim() || createMut.isPending}>Add</Button>
      </form>
      {data.length > 0 && (
        <div className="divide-y divide-divider">
          {data.map((c) => (
            <div key={c.id} className="flex items-center justify-between py-2">
              <span className="text-sm">{c.name}</span>
              <div className="flex gap-1">
                <button
                  type="button"
                  className="text-mini text-secondary hover:text-primary px-2 py-1 rounded-lg hover:bg-container-hover"
                  onClick={() => {
                    const next = window.prompt("Rename category", c.name)?.trim();
                    if (next && next !== c.name) renameMut.mutate({ id: c.id, next });
                  }}
                >
                  Rename
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${c.name}`}
                  className="p-1.5 rounded-lg text-secondary hover:text-destructive hover:bg-destructive/10"
                  onClick={() => deleteMut.mutate(c.id)}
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

function MerchantsCard() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [aliases, setAliases] = useState("");
  const [category, setCategory] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [historyMerchant, setHistoryMerchant] = useState<string | null>(null);
  const [historyMatches, setHistoryMatches] = useState<Array<{ id: string; txn_date: string; description_raw: string; amount: string; merchant_clean: string | null }>>([]);
  const [historySelected, setHistorySelected] = useState<string[]>([]);

  const { data: merchants = [] } = useQuery({ queryKey: ["merchants"], queryFn: finosApi.merchants });

  const resetForm = () => {
    setName("");
    setAliases("");
    setCategory("");
    setEditingId(null);
  };
  const saveMut = useMutation({
    mutationFn: () => {
      const body = {
        canonical_name: name.trim(),
        aliases: aliases.split(",").map((a) => a.trim()).filter(Boolean),
        default_category: category.trim() || null,
      };
      return editingId ? finosApi.updateMerchant(editingId, body) : finosApi.createMerchant(body);
    },
    onSuccess: () => {
      resetForm();
      qc.invalidateQueries({ queryKey: ["merchants"] });
      toast("Merchant saved", "success");
    },
    onError: (err: Error) => toast(err.message || "Could not save merchant", "error"),
  });
  const deleteMut = useMutation({
    mutationFn: (id: string) => finosApi.deleteMerchant(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["merchants"] }),
    onError: (err: Error) => toast(err.message || "Could not delete merchant", "error"),
  });

  const openHistory = async (id: string) => {
    if (historyMerchant === id) {
      setHistoryMerchant(null);
      return;
    }
    try {
      const page = await finosApi.merchantMatches(id, 0);
      setHistoryMerchant(id);
      setHistoryMatches(page.items);
      setHistorySelected([]);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not load matches", "error");
    }
  };

  return (
    <Card className="p-5 space-y-3">
      <h2 className="text-sm font-medium">Merchants</h2>
      <form
        className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_1fr_auto] gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) saveMut.mutate();
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Canonical name" />
        <Input value={aliases} onChange={(e) => setAliases(e.target.value)} placeholder="Aliases (comma separated)" />
        <Input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Default category" />
        <Button type="submit" disabled={!name.trim() || saveMut.isPending}>
          {editingId ? "Save" : "Add"}
        </Button>
      </form>
      {merchants.map((m) => (
        <div key={m.id} className="py-2 border-b border-divider last:border-0">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-sm font-medium truncate">
                {m.canonical_name}
                {m.person_id && <Badge variant="neutral" className="ml-1.5">Yours</Badge>}
              </div>
              <div className="text-mini text-secondary truncate">
                {(m.aliases ?? []).join(", ") || "No aliases"}
                {m.default_category ? ` → ${m.default_category}` : ""}
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {m.person_id && (
                <button
                  type="button"
                  className="text-mini text-secondary hover:text-primary px-2 py-1 rounded-lg hover:bg-container-hover"
                  onClick={() => {
                    setEditingId(m.id);
                    setName(m.canonical_name);
                    setAliases((m.aliases ?? []).join(", "));
                    setCategory(m.default_category ?? "");
                  }}
                >
                  Edit
                </button>
              )}
              <button
                type="button"
                className="text-mini text-secondary hover:text-primary px-2 py-1 rounded-lg hover:bg-container-hover"
                onClick={() => void openHistory(m.id)}
              >
                History
              </button>
              {m.person_id && (
                <button
                  type="button"
                  aria-label={`Delete ${m.canonical_name}`}
                  className="p-1.5 rounded-lg text-secondary hover:text-destructive hover:bg-destructive/10"
                  onClick={() => deleteMut.mutate(m.id)}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
          {historyMerchant === m.id && (
            <div className="mt-2 rounded-xl border border-divider p-2 space-y-2 bg-container-inset">
              {historyMatches.length === 0 ? (
                <div className="text-mini text-subdued">No historical matches.</div>
              ) : (
                historyMatches.map((t) => (
                  <label key={t.id} className="flex items-center gap-2 text-mini">
                    <input
                      type="checkbox"
                      checked={historySelected.includes(t.id)}
                      onChange={(e) =>
                        setHistorySelected((prev) =>
                          e.target.checked ? [...prev, t.id] : prev.filter((x) => x !== t.id)
                        )
                      }
                    />
                    <span className="text-secondary">{t.txn_date}</span>
                    <span className="truncate flex-1">{t.description_raw}</span>
                    <span className="tabular-nums">{t.amount}</span>
                  </label>
                ))
              )}
              <Button
                size="sm"
                disabled={!historySelected.length}
                onClick={() => {
                  void confirmMerchantMatches(
                    { id: m.id, canonical_name: m.canonical_name },
                    historySelected
                  ).then((result) => {
                    if (!result) return;
                    toast(`Updated ${result.updated} transaction(s)`, "success");
                    setHistoryMerchant(null);
                    qc.invalidateQueries({ queryKey: ["transactions"] });
                  });
                }}
              >
                Apply selected
              </Button>
            </div>
          )}
        </div>
      ))}
    </Card>
  );
}

export function CategoriesTab() {
  return (
    <div className="space-y-4">
      <TagsCard />
      <CustomCategoryCard />
      <MerchantsCard />
      <RulesCard />
    </div>
  );
}
