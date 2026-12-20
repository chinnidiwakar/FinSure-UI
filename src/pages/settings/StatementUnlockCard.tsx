import { useState } from "react";
import { Check, X, Lock, Eye, EyeOff } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { finosApi } from "@/api/client";
import { Card } from "@/components/ds/Card";
import { Input, Label } from "@/components/ds/Field";
import { useToast } from "@/components/ds/Toast";

function Flag({ on, label }: { on: boolean; label: string }) {
  return (
    <span className={`inline-flex items-center gap-1 text-mini ${on ? "text-success" : "text-secondary"}`}>
      {on ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
      {label}
    </span>
  );
}

export function StatementUnlockCard() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [dob, setDob] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data: status } = useQuery({
    queryKey: ["statementSecrets", "status"],
    queryFn: finosApi.statementSecretsStatus,
  });
  const { data: holdings = [] } = useQuery({
    queryKey: ["holdings", "accounts"],
    queryFn: () => finosApi.holdings(true),
  });

  const unlockable = holdings.filter((h) =>
    ["credit_card", "savings_account", "current_account"].includes(h.holding_type)
  );

  const saveDobMut = useMutation({
    mutationFn: () => finosApi.setStatementDob(dob),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["statementSecrets"] });
      toast("Date of birth saved", "success");
      setDob("");
    },
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  const clearDobMut = useMutation({
    mutationFn: () => finosApi.clearStatementDob(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["statementSecrets"] });
      toast("Date of birth cleared", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  return (
    <Card className="p-5 space-y-4">
      <div className="flex items-center gap-2">
        <Lock className="w-4 h-4 text-secondary" />
        <h2 className="text-sm font-medium">Statement unlock</h2>
      </div>
      <p className="text-xs text-secondary">
        Banks protect statement PDFs with passwords derived from your details. Set your
        DOB so FinSure can auto-derive passwords. Stored encrypted — never returned to
        the browser.
      </p>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label>Date of birth</Label>
          <Flag on={!!status?.dob_set} label={status?.dob_set ? "Set" : "Not set"} />
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (dob) saveDobMut.mutate();
          }}
          className="flex gap-2"
        >
          <Input
            type="date"
            required
            value={dob}
            onChange={(e) => setDob(e.target.value)}
            className="w-44"
          />
          <button
            type="submit"
            disabled={!dob || saveDobMut.isPending}
            className="px-3 py-1.5 rounded-lg bg-primary text-inverse text-xs font-medium disabled:opacity-50"
          >
            Save
          </button>
          {status?.dob_set && (
            <button
              type="button"
              onClick={() => clearDobMut.mutate()}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-secondary hover:text-destructive"
            >
              Clear
            </button>
          )}
        </form>
      </div>

      {unlockable.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-divider">
          <p className="text-xs font-medium">Per-account overrides</p>
          <p className="text-mini text-secondary">
            Optional. Set a name or password if the bank&apos;s scheme differs from the
            default name+DOB derivation.
          </p>
          <div className="space-y-2">
            {unlockable.map((h) => (
              <OverrideRow
                key={h.id}
                holdingId={h.id}
                nickname={h.nickname}
                institution={h.institution}
                expanded={expandedId === h.id}
                onToggle={() => setExpandedId(expandedId === h.id ? null : h.id)}
              />
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

function OverrideRow({
  holdingId,
  nickname,
  institution,
  expanded,
  onToggle,
}: {
  holdingId: string;
  nickname: string;
  institution: string | null;
  expanded: boolean;
  onToggle: () => void;
}) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [nameOnCard, setNameOnCard] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);

  const { data: status } = useQuery({
    queryKey: ["statementSecrets", "holding", holdingId],
    queryFn: () => finosApi.holdingSecretStatus(holdingId),
  });

  const saveMut = useMutation({
    mutationFn: () => {
      const payload: { name_on_card?: string; password?: string } = {};
      if (nameOnCard.trim()) payload.name_on_card = nameOnCard.trim();
      if (password.trim()) payload.password = password.trim();
      return finosApi.setHoldingSecret(holdingId, payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["statementSecrets"] });
      toast("Override saved", "success");
      setNameOnCard("");
      setPassword("");
    },
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  const clearMut = useMutation({
    mutationFn: () => finosApi.clearHoldingSecret(holdingId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["statementSecrets"] });
      toast("Override cleared", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  const hasAny = status?.name_on_card_set || status?.password_set;

  return (
    <div className="border border-border-subdued rounded-lg px-3 py-2 space-y-2">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between gap-2 text-left"
      >
        <span className="text-xs font-medium truncate">
          {nickname}
          {institution ? ` — ${institution}` : ""}
        </span>
        <span className="flex items-center gap-2 shrink-0">
          <Flag on={!!status?.name_on_card_set} label="Name" />
          <Flag on={!!status?.password_set} label="Password" />
        </span>
      </button>
      {expanded && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (nameOnCard || password) saveMut.mutate();
          }}
          className="space-y-2 pt-2 border-t border-divider"
        >
          <div className="space-y-1">
            <Label>Name on account / card</Label>
            <Input
              value={nameOnCard}
              onChange={(e) => setNameOnCard(e.target.value)}
              placeholder={status?.name_on_card_set ? "(already set)" : "e.g. ROHAN VERMA"}
            />
          </div>
          <div className="space-y-1">
            <Label>Statement password (override)</Label>
            <div className="relative">
              <Input
                type={showPw ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={status?.password_set ? "(already set)" : "If auto-derivation fails"}
                className="pr-10"
                autoComplete="off"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-secondary hover:text-primary"
                tabIndex={-1}
              >
                {showPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saveMut.isPending || (!nameOnCard && !password)}
              className="px-3 py-1.5 rounded-lg bg-primary text-inverse text-xs font-medium disabled:opacity-50"
            >
              Save
            </button>
            {hasAny && (
              <button
                type="button"
                onClick={() => clearMut.mutate()}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-secondary hover:text-destructive"
              >
                Clear all
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
