import { useState } from "react";
import { Check, Copy, KeyRound, Plus, Trash2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { finosApi } from "@/api/client";
import { useApp } from "@/context/AppContext";
import { Card } from "@/components/ds/Card";
import { Badge } from "@/components/ds/Badge";
import { Button } from "@/components/ds/Button";
import { useToast } from "@/components/ds/Toast";

export function InviteCodesCard() {
  const { user } = useApp();
  const qc = useQueryClient();
  const { toast } = useToast();
  const isAdmin = user?.role === "admin";

  const [label, setLabel] = useState("");
  const [maxUses, setMaxUses] = useState(5);
  const [expiresDays, setExpiresDays] = useState(7);
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const { data: settings } = useQuery({
    queryKey: ["signup-settings"],
    queryFn: finosApi.signupSettings,
    enabled: isAdmin,
  });

  const { data: codes = [] } = useQuery({
    queryKey: ["invite-codes"],
    queryFn: finosApi.inviteCodes,
    enabled: isAdmin,
  });

  const toggleSignupsMut = useMutation({
    mutationFn: (enabled: boolean) => finosApi.updateSignupSettings(enabled),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["signup-settings"] });
      toast(res.signups_enabled ? "Signups enabled" : "Signups turned off", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed to update signups", "error"),
  });

  const createMut = useMutation({
    mutationFn: () =>
      finosApi.createInviteCode({
        label: label.trim() || null,
        max_uses: maxUses,
        expires_in_days: expiresDays,
      }),
    onSuccess: (res) => {
      setCreatedCode(res.code);
      setCopied(false);
      setLabel("");
      qc.invalidateQueries({ queryKey: ["invite-codes"] });
      toast("Invite code created — copy it now", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed to create invite", "error"),
  });

  const revokeMut = useMutation({
    mutationFn: (id: string) => finosApi.revokeInviteCode(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["invite-codes"] });
      toast("Invite code revoked", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed to revoke", "error"),
  });

  if (!isAdmin) return null;

  const signupUrl = `${window.location.origin}/signup`;
  const copyText = (val: string) => {
    navigator.clipboard.writeText(val).then(() => {
      setCopied(true);
      toast("Copied to clipboard", "success");
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const signupsOn = settings?.signups_enabled ?? true;

  return (
    <Card className="p-5 space-y-4">
      <div className="flex items-center gap-2">
        <KeyRound className="w-4 h-4 text-secondary" />
        <h2 className="text-sm font-medium">Invite Codes & Signups</h2>
        <button
          type="button"
          onClick={() => toggleSignupsMut.mutate(!signupsOn)}
          disabled={toggleSignupsMut.isPending}
          className={`ml-auto px-3 py-1 rounded-full text-mini font-medium transition-colors ${
            signupsOn
              ? "bg-success/15 text-success hover:bg-success/25"
              : "bg-destructive/15 text-destructive hover:bg-destructive/25"
          }`}
        >
          {signupsOn ? "Signups ON" : "Signups OFF"}
        </button>
      </div>

      <p className="text-mini text-secondary">
        Turn signups completely on or off anytime without editing <code className="font-mono">.env</code> or restarting Docker.
        {settings?.env_code_configured && " Legacy env SIGNUP_CODE is also active when Signups are ON."}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-[1fr_90px_90px_auto] gap-2 items-end">
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Label (e.g. Friends)"
          className="px-3 py-2 rounded-lg text-sm bg-container-inset border border-divider focus:outline-none focus:border-primary"
        />
        <label className="text-mini text-secondary space-y-1">
          <span>Max uses</span>
          <input
            type="number"
            min={1}
            max={500}
            value={maxUses}
            onChange={(e) => setMaxUses(Math.max(1, Number(e.target.value) || 5))}
            className="w-full px-2.5 py-2 rounded-lg text-sm bg-container-inset border border-divider"
          />
        </label>
        <label className="text-mini text-secondary space-y-1">
          <span>Days</span>
          <input
            type="number"
            min={1}
            max={365}
            value={expiresDays}
            onChange={(e) => setExpiresDays(Math.max(1, Number(e.target.value) || 7))}
            className="w-full px-2.5 py-2 rounded-lg text-sm bg-container-inset border border-divider"
          />
        </label>
        <Button
          size="sm"
          onClick={() => createMut.mutate()}
          disabled={createMut.isPending}
          className="flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          Generate
        </Button>
      </div>

      {createdCode && (
        <div className="p-3 rounded-xl bg-container-inset border border-primary/30 space-y-2">
          <p className="text-mini text-secondary">Share this code once (it won&apos;t be shown again):</p>
          <div className="flex items-center gap-2">
            <code className="flex-1 text-sm font-mono bg-container px-2.5 py-1.5 rounded-lg select-all">
              {createdCode}
            </code>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => copyText(`Signup: ${signupUrl}\nInvite code: ${createdCode}`)}
              className="flex items-center gap-1.5 shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? "Copied" : "Copy invite"}
            </Button>
          </div>
        </div>
      )}

      {codes.length > 0 && (
        <div className="divide-y divide-divider">
          {codes.map((c) => (
            <div key={c.id} className="flex items-center justify-between gap-3 py-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <code className="text-mini font-mono">{c.code_prefix}••••</code>
                  {c.label && <span className="text-sm font-medium truncate">{c.label}</span>}
                  <Badge
                    variant={c.status === "active" ? "success" : "neutral"}
                    className="text-micro py-0"
                  >
                    {c.status}
                  </Badge>
                </div>
                <p className="text-micro text-secondary">
                  {c.use_count}/{c.max_uses} used
                  {c.expires_at ? ` · expires ${new Date(c.expires_at).toLocaleDateString()}` : ""}
                </p>
              </div>
              {c.status === "active" && (
                <button
                  type="button"
                  onClick={() => revokeMut.mutate(c.id)}
                  className="p-1.5 rounded-lg text-secondary hover:text-destructive hover:bg-destructive/10"
                  title="Revoke invite code"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
