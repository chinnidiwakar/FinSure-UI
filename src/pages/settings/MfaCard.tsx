import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, KeyRound, ShieldCheck, ShieldOff } from "lucide-react";
import { finosApi } from "@/api/client";
import type { MfaSetupResponse } from "@/api/types";
import { Card, InsetCard, InsetWell } from "@/components/ds/Card";
import { Badge } from "@/components/ds/Badge";
import { Input, Label } from "@/components/ds/Field";
import { useToast } from "@/components/ds/Toast";

export function MfaCard() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [setup, setSetup] = useState<MfaSetupResponse | null>(null);
  const [code, setCode] = useState("");
  const [disableCode, setDisableCode] = useState("");
  const [showDisable, setShowDisable] = useState(false);
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const { data: status } = useQuery({
    queryKey: ["mfa", "status"],
    queryFn: finosApi.mfaStatus,
  });

  const setupMut = useMutation({
    mutationFn: finosApi.mfaSetup,
    onSuccess: (res) => {
      setSetup(res);
      setCode("");
    },
    onError: (e: Error) => toast(e.message || "Could not start MFA setup", "error"),
  });

  const enableMut = useMutation({
    mutationFn: () => finosApi.mfaEnable(code.trim()),
    onSuccess: (res) => {
      setSetup(null);
      setCode("");
      setBackupCodes(res.backup_codes);
      qc.invalidateQueries({ queryKey: ["mfa", "status"] });
      toast("Two-factor authentication enabled", "success");
    },
    onError: (e: Error) => toast(e.message || "Invalid verification code", "error"),
  });

  const disableMut = useMutation({
    mutationFn: () => finosApi.mfaDisable(disableCode.trim()),
    onSuccess: () => {
      setDisableCode("");
      setShowDisable(false);
      setBackupCodes(null);
      qc.invalidateQueries({ queryKey: ["mfa", "status"] });
      toast("Two-factor authentication disabled", "success");
    },
    onError: (e: Error) => toast(e.message || "Invalid code", "error"),
  });

  const copy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(id);
      toast("Copied to clipboard", "success");
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      toast("Copy failed", "error");
    }
  };

  const enabled = !!status?.enabled;

  return (
    <Card className="p-5 space-y-4 md:col-span-2">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-container-inset border border-divider flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4 text-primary" />
          </div>
          <div>
            <h2 className="text-sm font-semibold tracking-[-0.01em] text-primary">
              Two-Factor Authentication (TOTP)
            </h2>
            <p className="text-mini text-subdued">
              Protect sign-in with Google Authenticator, 1Password, or any TOTP app.
            </p>
          </div>
        </div>
        <Badge variant={enabled ? "success" : "neutral"}>
          {enabled ? "Enabled" : "Off"}
        </Badge>
      </div>

      {backupCodes && (
        <InsetWell className="p-3.5 space-y-3 border border-warning/30">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-primary">Save your recovery codes</p>
              <p className="text-mini text-subdued">
                Each code works once if you lose your authenticator app. They won&apos;t be shown again.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void copy(backupCodes.join("\n"), "codes")}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-container border border-border-subdued text-xs font-medium hover:bg-container-hover"
            >
              {copiedKey === "codes" ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
              Copy all
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {backupCodes.map((c) => (
              <div
                key={c}
                className="font-mono text-xs text-center py-1.5 px-2 rounded-md bg-container border border-divider text-primary"
              >
                {c}
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setBackupCodes(null)}
            className="text-mini text-secondary hover:text-primary underline"
          >
            I&apos;ve saved these codes
          </button>
        </InsetWell>
      )}

      {!enabled && !setup && (
        <InsetWell className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-xs text-secondary">
            Add an extra layer of security with 6-digit authenticator codes and 8 recovery codes.
          </span>
          <button
            type="button"
            onClick={() => setupMut.mutate()}
            disabled={setupMut.isPending}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-primary text-inverse hover:opacity-90 disabled:opacity-60 shrink-0"
          >
            <KeyRound className="w-3.5 h-3.5" />
            Set up TOTP
          </button>
        </InsetWell>
      )}

      {!enabled && setup && (
        <InsetWell className="p-4 space-y-4">
          <InsetCard className="p-3.5 space-y-2">
            <p className="text-xs font-medium text-primary">
              1. Add this setup key to your authenticator app
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 px-3 py-2 rounded-md bg-surface border border-divider font-mono text-xs tracking-wider text-primary break-all">
                {setup.secret}
              </code>
              <button
                type="button"
                onClick={() => void copy(setup.secret, "secret")}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-md bg-container border border-border-subdued text-xs font-medium hover:bg-container-hover shrink-0"
              >
                {copiedKey === "secret" ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
                Copy
              </button>
            </div>
            <a
              href={setup.otpauth_uri}
              className="inline-block text-mini text-info hover:underline"
            >
              Open directly in authenticator app →
            </a>
          </InsetCard>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              enableMut.mutate();
            }}
            className="flex flex-col sm:flex-row sm:items-end gap-2.5"
          >
            <div className="flex-1 space-y-1.5">
              <Label>2. Enter the 6-digit code to verify</Label>
              <Input
                inputMode="numeric"
                maxLength={8}
                placeholder="123456"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="font-mono tracking-[0.2em]"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSetup(null);
                  setCode("");
                }}
                className="px-3 py-2 rounded-lg text-xs font-medium border border-border-subdued text-secondary hover:text-primary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={code.trim().length < 6 || enableMut.isPending}
                className="px-4 py-2 rounded-lg text-xs font-medium bg-accent text-inverse hover:opacity-90 disabled:opacity-50"
              >
                {enableMut.isPending ? "Verifying…" : "Verify & Enable"}
              </button>
            </div>
          </form>
        </InsetWell>
      )}

      {enabled && (
        <InsetWell className="p-3.5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <span className="text-secondary">
              Active · <span className="font-mono text-primary">{status?.backup_codes_remaining ?? 0}</span> recovery codes remaining
            </span>
            {!showDisable && (
              <button
                type="button"
                onClick={() => setShowDisable(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-destructive hover:underline"
              >
                <ShieldOff className="w-3.5 h-3.5" />
                Disable MFA
              </button>
            )}
          </div>
          {showDisable && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                disableMut.mutate();
              }}
              className="flex flex-col sm:flex-row gap-2"
            >
              <Input
                placeholder="6-digit TOTP or recovery code"
                value={disableCode}
                onChange={(e) => setDisableCode(e.target.value)}
                className="flex-1 font-mono"
              />
              <button
                type="button"
                onClick={() => {
                  setShowDisable(false);
                  setDisableCode("");
                }}
                className="px-3 py-2 rounded-lg text-xs border border-border-subdued text-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={disableCode.trim().length < 6 || disableMut.isPending}
                className="px-3.5 py-2 rounded-lg text-xs font-medium bg-destructive text-inverse hover:opacity-90 disabled:opacity-50"
              >
                Confirm disable
              </button>
            </form>
          )}
        </InsetWell>
      )}
    </Card>
  );
}
