import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Trash2, Sparkles, Plug, Link2, ShieldCheck, KeyRound, Server, Pencil, Check, X } from "lucide-react";
import { finosApi, getServerUrl, setServerUrl, normalizeServerUrl } from "@/api/client";
import type { CategoryRuleRead } from "@/api/types";
import { useApp } from "@/context/AppContext";
import { Card, InsetWell, InsetCard, BrandAvatar } from "@/components/ds/Card";
import { CategorySelect } from "@/components/ds/CategorySelect";
import { SegmentedTabs } from "@/components/ds/Tabs";
import { PageHeader } from "@/components/ds/PageHeader";
import { Badge } from "@/components/ds/Badge";
import { Input, Label, Select, Switch } from "@/components/ds/Field";
import { EmptyState } from "@/components/ds/EmptyState";
import { Modal } from "@/components/ds/Modal";
import { Button } from "@/components/ds/Button";
import { SettingRow } from "@/components/ds/SettingRow";
import { useToast } from "@/components/ds/Toast";
import {
  PREVIEW_FEATURES,
  setPreviewFeature,
  usePreviewFeatures,
} from "@/lib/previewFeatures";
import { APP_RELEASE } from "@/lib/releaseNotes";
import { confirmMerchantMatches } from "@/lib/transactionList";
import { TokenCard } from "./settings/TokenCard";
import { SmsSendersCard } from "./settings/SmsSendersCard";
import { StatementUnlockCard } from "./settings/StatementUnlockCard";
import { UsersCard } from "./settings/UsersCard";
import { InviteCodesCard } from "./settings/InviteCodesCard";
import { BackupCard } from "./settings/BackupCard";
import { MfaCard } from "./settings/MfaCard";
import { WebPushCard } from "./settings/WebPushCard";
import { CsvImportCard, SmsWebhookCard, StatementUploadCard } from "./settings/IngestCards";
import { formatDate } from "@/lib/format";
import { resolveSettingsTab, type SettingsTab } from "@/lib/urlTabs";

const TABS: { id: SettingsTab; label: string }[] = [
  { id: "account", label: "You" },
  { id: "general", label: "General" },
  { id: "connections", label: "Connections" },
  { id: "categories", label: "Categories" },
  { id: "ingest", label: "Ingest" },
  { id: "access", label: "Access" },
];

export function SettingsPage() {
  const { user, theme, themeSwitchingEnabled, toggleTheme, privacyMode, togglePrivacyMode } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const section = resolveSettingsTab(searchParams.get("tab"));

  const changeTab = (next: SettingsTab) => {
    const params = new URLSearchParams(searchParams);
    params.set("tab", next);
    setSearchParams(params, { replace: true });
  };

  return (
    <div className="space-y-6 finos-page-enter">
      <PageHeader
        title={section === "account" ? "You" : "Settings"}
        description={
          section === "account"
            ? "Password, two-factor authentication, and other settings for this account."
            : "Connections, ingest, household controls, and agent access."
        }
        actions={
          <div className="max-w-full overflow-x-auto">
            <SegmentedTabs value={section} onChange={changeTab} items={TABS} />
          </div>
        }
      />

      {section === "account" && <AccountTab {...{ user, theme, themeSwitchingEnabled, toggleTheme, privacyMode, togglePrivacyMode }} />}
      {section === "general" && <GeneralTab />}
      {section === "connections" && <ConnectionsTab />}
      {section === "categories" && <CategoriesTab />}
      {section === "ingest" && <IngestTab />}
      {section === "access" && <AccessTab />}
    </div>
  );
}

function AccountTab({
  user,
  theme,
  themeSwitchingEnabled,
  toggleTheme,
  privacyMode,
  togglePrivacyMode,
}: {
  user: ReturnType<typeof useApp>["user"];
  theme: "light" | "dark";
  themeSwitchingEnabled: boolean;
  toggleTheme: () => void;
  privacyMode: boolean;
  togglePrivacyMode: () => void;
}) {
  const [spotlightOn, setSpotlightOn] = useState(() => {
    try {
      return localStorage.getItem("finsure_spotlight") !== "off";
    } catch {
      return true;
    }
  });
  const toggleSpotlight = () => {
    setSpotlightOn((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("finsure_spotlight", next ? "on" : "off");
      } catch {
        // ignore storage errors
      }
      if (next) delete document.documentElement.dataset.spotlight;
      else document.documentElement.dataset.spotlight = "off";
      return next;
    });
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-medium">Profile</h2>
        <InsetWell className="space-y-0.5">
          <InsetCard className="px-3.5 py-2.5 flex justify-between text-xs">
            <span className="text-secondary">Name</span>
            <span className="font-medium">{user?.name ?? "—"}</span>
          </InsetCard>
          <InsetCard className="px-3.5 py-2.5 flex justify-between text-xs">
            <span className="text-secondary">Email</span>
            <span className="font-medium">{user?.email ?? "—"}</span>
          </InsetCard>
          <InsetCard className="px-3.5 py-2.5 flex justify-between text-xs">
            <span className="text-secondary">Role</span>
            <Badge variant="neutral">{user?.role ?? "user"}</Badge>
          </InsetCard>
        </InsetWell>
      </Card>

      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-medium">Appearance &amp; Privacy</h2>
          <span className="text-micro text-subdued">Saves automatically</span>
        </div>
        <InsetWell className="space-y-0.5">
          {themeSwitchingEnabled && (
            <SettingRow
              id="setting-theme"
              title="Theme"
              hint={`Currently ${theme} mode`}
              control={
                <SegmentedTabs<"light" | "dark">
                  value={theme}
                  size="xs"
                  onChange={(next) => {
                    if (next !== theme) toggleTheme();
                  }}
                  items={[
                    { id: "light", label: "Light" },
                    { id: "dark", label: "Dark" },
                  ]}
                />
              }
            />
          )}
          <SettingRow
            id="setting-privacy"
            title="Privacy Mode"
            hint="Blur monetary balances"
            control={<Switch checked={privacyMode} onChange={togglePrivacyMode} label="Privacy mode" />}
          />
          <SettingRow
            id="setting-spotlight"
            title="Cursor Spotlight"
            hint="Subtle glow following mouse on hero cards"
            control={<Switch checked={spotlightOn} onChange={toggleSpotlight} label="Cursor spotlight" />}
          />
        </InsetWell>
      </Card>

      <ChangePasswordCard />
      <MfaCard />
      <WebPushCard />
      <StatementUnlockCard />
    </div>
  );
}

function GeneralTab() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <PreviewFeaturesCard />

      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-medium">About &amp; Updates</h2>
          <Badge variant="neutral">v{APP_RELEASE.version}</Badge>
        </div>
        <InsetWell className="space-y-0.5">
          <SettingRow
            title="What's new"
            hint="Release highlights for this version"
            control={
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event("finsure:open-whats-new"))}
                className="px-3 py-1.5 rounded-lg bg-container border border-border-subdued hover:bg-container-hover font-medium transition-colors"
              >
                View what&apos;s new
              </button>
            }
          />
        </InsetWell>
      </Card>

      <ServerUrlCard />
      <UsersCard />
      <ThemeSwitchingCard />
      <InviteCodesCard />
      <BackupCard />
    </div>
  );
}

function ThemeSwitchingCard() {
  const { user } = useApp();
  const qc = useQueryClient();
  const { toast } = useToast();
  const isAdmin = user?.role === "admin";

  const { data: appearance } = useQuery({
    queryKey: ["appearance"],
    queryFn: finosApi.appearanceSettings,
    enabled: isAdmin,
  });

  const toggleMut = useMutation({
    mutationFn: (enabled: boolean) => finosApi.updateAppearanceSettings(enabled),
    onSuccess: (res) => {
      qc.setQueryData(["appearance"], res);
      toast(
        res.theme_switching_enabled
          ? "Users can switch theme"
          : "Theme switching turned off — everyone stays on dark",
        "success",
      );
    },
    onError: (err: Error) => toast(err.message || "Failed to update theme switching", "error"),
  });

  if (!isAdmin) return null;

  const enabled = appearance?.theme_switching_enabled ?? true;

  return (
    <Card className="p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium">Theme switching</h2>
        <span className="text-micro text-subdued">Admin</span>
      </div>
      <InsetWell className="space-y-0.5">
        <SettingRow
          id="setting-theme-switching"
          title="Allow theme switching"
          hint={
            enabled
              ? "Users can switch between dark and light. Dark stays the default."
              : "Users have no theme toggle and stay on dark mode."
          }
          control={
            <Switch
              checked={enabled}
              disabled={toggleMut.isPending}
              onChange={(next) => toggleMut.mutate(next)}
              label="Allow theme switching"
            />
          }
        />
      </InsetWell>
    </Card>
  );
}

function PreviewFeaturesCard() {
  const preview = usePreviewFeatures();
  return (
    <Card className="p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-medium">Preview features</h2>
          <Badge variant="neutral">Preview</Badge>
        </div>
        <span className="text-micro text-subdued">Saves automatically</span>
      </div>
      <InsetWell className="space-y-0.5">
        {PREVIEW_FEATURES.map((feature) => (
          <SettingRow
            key={feature.key}
            id={`setting-${feature.key}`}
            title={feature.label}
            hint={feature.description}
            control={
              <Switch
                checked={preview[feature.key]}
                onChange={(enabled) => setPreviewFeature(feature.key, enabled)}
                label={feature.label}
              />
            }
          />
        ))}
      </InsetWell>
    </Card>
  );
}

function ServerUrlCard() {
  const { toast } = useToast();
  const { refetchAuth } = useApp();
  const queryClient = useQueryClient();
  const [url, setUrl] = useState(() => getServerUrl());

  const save = async (nextRaw: string) => {
    const normalized = normalizeServerUrl(nextRaw);
    if (normalized === null) {
      toast("Enter a valid http:// or https:// server URL", "error");
      return;
    }
    setServerUrl(normalized);
    setUrl(normalized);
    queryClient.clear();
    await refetchAuth();
    toast(
      normalized ? `Connected to ${normalized}` : "Using default FinOS proxy (/api/v1)",
      "success"
    );
  };

  return (
    <Card className="p-5 space-y-3 md:col-span-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Server className="w-4 h-4 text-secondary" />
          <h2 className="text-sm font-medium">FinOS Server</h2>
        </div>
        {url && (
          <button
            type="button"
            onClick={() => void save("")}
            className="text-xs text-secondary hover:text-primary finos-link"
          >
            Reset to default
          </button>
        )}
      </div>
      <p className="text-xs text-secondary">
        Point this UI at any FinOS backend instance, or leave blank to use the default same-origin proxy (<code className="font-mono">/api/v1</code>).
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save(url);
        }}
        className="flex flex-col sm:flex-row gap-2"
      >
        <Input
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://your-finos-server.example.com"
          className="flex-1"
        />
        <Button type="submit" className="shrink-0">
          Save server
        </Button>
      </form>
    </Card>
  );
}

function ChangePasswordCard() {
  const { toast } = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");

  const mut = useMutation({
    mutationFn: () => finosApi.changePassword(current, next),
    onSuccess: () => {
      toast("Password changed", "success");
      setCurrent("");
      setNext("");
      setConfirm("");
    },
    onError: (err: Error) => toast(err.message || "Could not change password", "error"),
  });

  const mismatch = next.length > 0 && confirm.length > 0 && next !== confirm;

  return (
    <Card className="p-5 space-y-3 md:col-span-2">
      <div className="flex items-center gap-2">
        <KeyRound className="w-4 h-4 text-secondary" />
        <h2 className="text-sm font-medium">Change Password</h2>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (next && next === confirm) mut.mutate();
        }}
        className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
      >
        <div className="space-y-1.5">
          <Label>Current password</Label>
          <Input
            type="password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            autoComplete="current-password"
          />
        </div>
        <div className="space-y-1.5">
          <Label>New password</Label>
          <Input
            type="password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            autoComplete="new-password"
          />
        </div>
        <div className="space-y-1.5">
          <Label>Confirm</Label>
          <Input
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
          />
        </div>
        {mismatch && (
          <p className="text-mini text-destructive sm:col-span-3">Passwords don&apos;t match.</p>
        )}
        <div className="sm:col-span-3">
          <Button
            type="submit"
            disabled={!current || !next || next !== confirm || mut.isPending}
          >
            {mut.isPending ? "Saving…" : "Update password"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function ConnectionsTab() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [zerodhaKey, setZerodhaKey] = useState("");
  const [zerodhaSecret, setZerodhaSecret] = useState("");
  const [editingZerodha, setEditingZerodha] = useState(false);

  const [growwToken, setGrowwToken] = useState("");
  const [growwSecret, setGrowwSecret] = useState("");
  const [editingGroww, setEditingGroww] = useState(false);

  const [mfcPan, setMfcPan] = useState("");
  const [mfcAnswer, setMfcAnswer] = useState("");
  const [editingMfc, setEditingMfc] = useState(false);

  const { data: connections } = useQuery({
    queryKey: ["connections"],
    queryFn: finosApi.connections,
  });
  const { data: zerodha } = useQuery({
    queryKey: ["connectors", "zerodha"],
    queryFn: finosApi.zerodhaStatus,
  });
  const { data: groww } = useQuery({
    queryKey: ["connectors", "groww"],
    queryFn: finosApi.growwStatus,
  });
  const { data: mfcentral } = useQuery({
    queryKey: ["connectors", "mfcentral"],
    queryFn: finosApi.mfcentralStatus,
  });

  const authorizeMut = useMutation({
    mutationFn: (provider: string) => finosApi.connectProvider(provider),
    onSuccess: (res) => {
      if (/^https?:\/\//i.test(res.auth_url)) {
        window.location.href = res.auth_url;
      } else {
        toast("Invalid authorization URL", "error");
      }
    },
    onError: (err: Error) => toast(err.message || "Could not start authorization", "error"),
  });

  const syncConnMut = useMutation({
    mutationFn: (id: string) => finosApi.syncConnection(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["connections"] });
      toast("Synced", "success");
    },
    onError: (err: Error) => {
      qc.invalidateQueries({ queryKey: ["connections"] });
      toast(err.message || "Sync failed — try reconnecting", "error");
    },
  });

  const autoSyncMut = useMutation({
    mutationFn: ({ id, value }: { id: string; value: boolean }) =>
      finosApi.setConnectionAutoSync(id, value),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["connections"] }),
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  const disconnectMut = useMutation({
    mutationFn: (id: string) => finosApi.disconnectConnection(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["connections"] });
      toast("Disconnected", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  const saveZerodhaMut = useMutation({
    mutationFn: () => finosApi.zerodhaSave({ api_key: zerodhaKey.trim(), api_secret: zerodhaSecret.trim() }),
    onSuccess: () => {
      setZerodhaKey("");
      setZerodhaSecret("");
      setEditingZerodha(false);
      qc.invalidateQueries({ queryKey: ["connectors", "zerodha"] });
      toast("Zerodha credentials saved", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  const disconnectZerodhaMut = useMutation({
    mutationFn: finosApi.zerodhaDisconnect,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["connectors", "zerodha"] });
      toast("Zerodha disconnected", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  const saveGrowwMut = useMutation({
    mutationFn: () => finosApi.growwSave({ totp_token: growwToken.trim(), totp_secret: growwSecret.trim() }),
    onSuccess: () => {
      setGrowwToken("");
      setGrowwSecret("");
      setEditingGroww(false);
      qc.invalidateQueries({ queryKey: ["connectors", "groww"] });
      toast("Groww credentials saved", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  const disconnectGrowwMut = useMutation({
    mutationFn: finosApi.growwDisconnect,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["connectors", "groww"] });
      toast("Groww disconnected", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  const saveMfcMut = useMutation({
    mutationFn: () => finosApi.mfcentralSave({ pan: mfcPan.trim().toUpperCase(), security_answer: mfcAnswer.trim() }),
    onSuccess: () => {
      setMfcPan("");
      setMfcAnswer("");
      setEditingMfc(false);
      qc.invalidateQueries({ queryKey: ["connectors", "mfcentral"] });
      toast("MFCentral credentials saved", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  const disconnectMfcMut = useMutation({
    mutationFn: finosApi.mfcentralDisconnect,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["connectors", "mfcentral"] });
      toast("MFCentral disconnected", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  const connectZerodhaMut = useMutation({
    mutationFn: finosApi.zerodhaLoginUrl,
    onSuccess: (res) => {
      if (/^https?:\/\//i.test(res.url)) {
        window.location.href = res.url;
      } else {
        toast("Invalid login URL", "error");
      }
    },
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  const syncZerodhaMut = useMutation({
    mutationFn: finosApi.zerodhaSync,
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["investments"] });
      toast(`Zerodha: ${res.stocks_count} stocks, ${res.mf_count} funds`, "success");
    },
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  const syncGrowwMut = useMutation({
    mutationFn: finosApi.syncGroww,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["investments"] });
      toast("Groww synced", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  const syncMfcMut = useMutation({
    mutationFn: finosApi.syncMfcentral,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["investments"] });
      toast("MFCentral synced", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  const providers = connections?.providers ?? [];
  const [searchParams] = useSearchParams();
  const connectedParam = searchParams.get("connected");
  const errorParam = searchParams.get("error");

  const OAUTH_ERRORS: Record<string, string> = {
    missing_code: "Authorization was cancelled.",
    expired_state: "The connection request expired — please try again.",
    token_exchange_failed: "Could not complete authorization with the provider.",
    no_refresh_token:
      "No refresh token returned — remove FinOS from your Google account permissions and try again.",
    gmail_permission_required:
      "You must allow the Gmail access permission on the consent screen for email sync to work.",
    unknown_provider: "Unknown provider.",
    access_denied: "Access was denied.",
  };

  return (
    <div className="space-y-4">
      {connectedParam && (
        <Card className="p-3.5 text-xs text-success bg-success/5 border border-success/20">
          Connected {connectedParam} successfully.
        </Card>
      )}
      {errorParam && (
        <Card className="p-3.5 text-xs text-destructive bg-destructive/5 border border-destructive/20">
          {OAUTH_ERRORS[errorParam] ?? `Connection failed: ${errorParam}`}
        </Card>
      )}
      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Link2 className="w-4 h-4 text-secondary" />
            <h2 className="text-sm font-medium">Email &amp; Provider Connections</h2>
          </div>
          <Link to="/activity?channel=email" className="text-mini text-info finos-link">
            Email ingest activity →
          </Link>
        </div>
        {providers.length === 0 ? (
          <EmptyState
            title="No provider connections"
            description="Gmail OAuth lets FinSure auto-import bank alerts and statement emails."
          />
        ) : (
          <InsetWell className="space-y-0.5">
            {providers.map((p) => {
              const hasAny = p.connections.length > 0;
              const allActive = hasAny && p.connections.every((c) => c.status === "active");
              return (
                <InsetCard key={p.key} className="px-4 py-3 space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium">{p.display_name || p.key}</div>
                      <div className="text-mini text-subdued truncate">{p.description}</div>
                    </div>
                    <Badge variant={allActive ? "success" : hasAny ? "destructive" : "neutral"}>
                      {allActive
                        ? `${p.connections.length} connected`
                        : hasAny
                          ? "Needs attention"
                          : p.configured
                            ? "Not connected"
                            : "Not configured"}
                    </Badge>
                  </div>

                  {p.connections.map((conn) => {
                    const isActive = conn.status === "active";
                    return (
                      <div
                        key={conn.id}
                        className="rounded-lg bg-container-inset/60 px-3 py-2.5 space-y-2 border border-divider"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium truncate">
                            {conn.external_account || "Connected account"}
                          </span>
                          <Badge variant={isActive ? "success" : "destructive"}>
                            {isActive ? "Active" : conn.status === "error" ? "Needs reconnect" : conn.status}
                          </Badge>
                        </div>
                        {conn.last_error && (
                          <div className="text-mini text-destructive bg-destructive/5 border border-destructive/20 rounded-md px-2.5 py-1.5">
                            {conn.last_error}
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-mini text-secondary">
                            {conn.last_synced_at ? `Last sync ${formatDate(conn.last_synced_at)}` : "Never synced"}
                          </span>
                          <span className="flex items-center gap-1 text-mini">
                            Auto-sync
                            <Switch
                              checked={conn.auto_sync}
                              onChange={(value) => autoSyncMut.mutate({ id: conn.id, value })}
                              label="Auto-sync"
                            />
                          </span>
                          {!isActive && (
                            <Button
                              size="sm"
                              disabled={authorizeMut.isPending}
                              onClick={() => authorizeMut.mutate(p.key)}
                            >
                              <Plug className="w-3 h-3" /> Reconnect
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={syncConnMut.isPending}
                            onClick={() => syncConnMut.mutate(conn.id)}
                          >
                            <RefreshCw className={`w-3 h-3 ${syncConnMut.isPending ? "animate-spin" : ""}`} /> Sync now
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={disconnectMut.isPending}
                            onClick={() => {
                              if (window.confirm(`Disconnect ${conn.external_account || p.display_name || p.key}?`)) {
                                disconnectMut.mutate(conn.id);
                              }
                            }}
                          >
                            Disconnect
                          </Button>
                        </div>
                      </div>
                    );
                  })}

                  <Button
                    size="sm"
                    disabled={!p.configured || authorizeMut.isPending}
                    onClick={() => authorizeMut.mutate(p.key)}
                    title={!p.configured ? "OAuth credentials not configured on FinOS server" : undefined}
                  >
                    <Plug className="w-3 h-3" />{" "}
                    {authorizeMut.isPending
                      ? "Redirecting…"
                      : hasAny
                        ? "Connect another account"
                        : `Connect ${p.display_name || p.key}`}
                  </Button>
                </InsetCard>
              );
            })}
          </InsetWell>
        )}
      </Card>

      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-medium">Investment Connectors</h2>
        <InsetWell className="space-y-0.5">
          {/* Groww */}
          <InsetCard className="p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <BrandAvatar label="Groww" size="md" />
                <div className="min-w-0">
                  <div className="font-medium text-sm">Groww</div>
                  <div className="text-mini text-subdued">
                    {groww?.holdings_count ? `${groww.holdings_count} holdings` : "Stocks & mutual funds (TOTP API)"}
                    {groww?.last_synced_at ? ` · Last sync ${formatDate(groww.last_synced_at)}` : ""}
                  </div>
                </div>
              </div>
              <Badge variant={groww?.configured ? "success" : "neutral"}>
                {groww?.configured ? "Configured" : "Not configured"}
              </Badge>
            </div>
            {!groww?.configured || editingGroww ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (growwToken.trim() && growwSecret.trim()) saveGrowwMut.mutate();
                }}
                className="grid grid-cols-1 sm:grid-cols-3 gap-2"
              >
                <Input
                  required
                  value={growwToken}
                  onChange={(e) => setGrowwToken(e.target.value)}
                  placeholder="Groww TOTP Token"
                />
                <Input
                  type="password"
                  required
                  value={growwSecret}
                  onChange={(e) => setGrowwSecret(e.target.value)}
                  placeholder="Groww TOTP Secret"
                />
                <div className="flex gap-2">
                  <Button type="submit" className="flex-1" disabled={saveGrowwMut.isPending}>
                    {saveGrowwMut.isPending ? "Saving…" : "Save"}
                  </Button>
                  {editingGroww && (
                    <Button variant="secondary" onClick={() => setEditingGroww(false)}>
                      Cancel
                    </Button>
                  )}
                </div>
              </form>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  disabled={syncGrowwMut.isPending}
                  onClick={() => syncGrowwMut.mutate()}
                >
                  <RefreshCw className={`w-3 h-3 ${syncGrowwMut.isPending ? "animate-spin" : ""}`} /> Sync Groww
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setEditingGroww(true)}>
                  Update credentials
                </Button>
                <button
                  type="button"
                  disabled={disconnectGrowwMut.isPending}
                  onClick={() => {
                    if (window.confirm("Disconnect Groww and remove saved credentials?")) {
                      disconnectGrowwMut.mutate();
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg text-destructive hover:bg-destructive/10 disabled:opacity-50"
                >
                  Disconnect
                </button>
              </div>
            )}
          </InsetCard>

          {/* MFCentral */}
          <InsetCard className="p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <BrandAvatar label="MFCentral" size="md" />
                <div className="min-w-0">
                  <div className="font-medium text-sm">MFCentral</div>
                  <div className="text-mini text-subdued">
                    {mfcentral?.pan_masked ? `PAN ${mfcentral.pan_masked}` : "CAS mutual fund sync"}
                    {mfcentral?.last_synced_at ? ` · Last sync ${formatDate(mfcentral.last_synced_at)}` : ""}
                  </div>
                </div>
              </div>
              <Badge variant={mfcentral?.token_connected ? "success" : mfcentral?.configured ? "warning" : "neutral"}>
                {mfcentral?.token_connected
                  ? "Connected"
                  : mfcentral?.configured
                    ? "Session required"
                    : "Not configured"}
              </Badge>
            </div>
            {!mfcentral?.configured || editingMfc ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (mfcPan.trim() && mfcAnswer.trim()) saveMfcMut.mutate();
                }}
                className="grid grid-cols-1 sm:grid-cols-3 gap-2"
              >
                <Input
                  required
                  value={mfcPan}
                  onChange={(e) => setMfcPan(e.target.value)}
                  placeholder="PAN (e.g. ABCDE1234F)"
                />
                <Input
                  type="password"
                  required
                  value={mfcAnswer}
                  onChange={(e) => setMfcAnswer(e.target.value)}
                  placeholder="Security answer"
                />
                <div className="flex gap-2">
                  <Button type="submit" className="flex-1" disabled={saveMfcMut.isPending}>
                    {saveMfcMut.isPending ? "Saving…" : "Save"}
                  </Button>
                  {editingMfc && (
                    <Button variant="secondary" onClick={() => setEditingMfc(false)}>
                      Cancel
                    </Button>
                  )}
                </div>
              </form>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  disabled={syncMfcMut.isPending}
                  onClick={() => syncMfcMut.mutate()}
                >
                  <RefreshCw className={`w-3 h-3 ${syncMfcMut.isPending ? "animate-spin" : ""}`} /> Sync MFCentral
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setEditingMfc(true)}>
                  Update credentials
                </Button>
                <button
                  type="button"
                  disabled={disconnectMfcMut.isPending}
                  onClick={() => {
                    if (window.confirm("Disconnect MFCentral and remove saved credentials?")) {
                      disconnectMfcMut.mutate();
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg text-destructive hover:bg-destructive/10 disabled:opacity-50"
                >
                  Disconnect
                </button>
              </div>
            )}
          </InsetCard>

          {/* Zerodha */}
          <InsetCard className="p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <BrandAvatar label="Zerodha" size="md" />
                <div className="min-w-0">
                  <div className="font-medium text-sm">Zerodha (Kite Connect)</div>
                  <div className="text-mini text-subdued">
                    Stocks, ETFs &amp; Coin mutual funds
                    {zerodha?.holdings_count ? ` · ${zerodha.holdings_count} holdings` : ""}
                    {zerodha?.last_synced_at ? ` · Last sync ${formatDate(zerodha.last_synced_at)}` : ""}
                  </div>
                </div>
              </div>
              <Badge
                variant={zerodha?.token_connected ? "success" : zerodha?.configured ? "warning" : "neutral"}
              >
                {zerodha?.token_connected ? "Connected" : zerodha?.configured ? "Login required" : "Not configured"}
              </Badge>
            </div>
            {!zerodha?.configured || editingZerodha ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (zerodhaKey.trim() && zerodhaSecret.trim()) saveZerodhaMut.mutate();
                }}
                className="space-y-2"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <Input
                    required
                    value={zerodhaKey}
                    onChange={(e) => setZerodhaKey(e.target.value)}
                    placeholder="Kite API Key"
                  />
                  <Input
                    type="password"
                    required
                    value={zerodhaSecret}
                    onChange={(e) => setZerodhaSecret(e.target.value)}
                    placeholder="Kite API Secret"
                  />
                  <div className="flex gap-2">
                    <Button type="submit" className="flex-1" disabled={saveZerodhaMut.isPending}>
                      Save credentials
                    </Button>
                    {editingZerodha && (
                      <Button variant="secondary" onClick={() => setEditingZerodha(false)}>
                        Cancel
                      </Button>
                    )}
                  </div>
                </div>
                <p className="break-words text-mini text-subdued">
                  Kite redirect URL: <code className="break-all">{window.location.origin}/api/v1/connectors/zerodha/callback</code>
                </p>
              </form>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="secondary" onClick={() => connectZerodhaMut.mutate()}>
                  {zerodha.token_connected ? "Reconnect Kite" : "Connect with Zerodha"}
                </Button>
                {zerodha.token_connected && (
                  <Button
                    size="sm"
                    disabled={syncZerodhaMut.isPending}
                    onClick={() => syncZerodhaMut.mutate()}
                  >
                    <RefreshCw className={`w-3 h-3 ${syncZerodhaMut.isPending ? "animate-spin" : ""}`} /> Sync Zerodha
                  </Button>
                )}
                <Button size="sm" variant="secondary" onClick={() => setEditingZerodha(true)}>
                  Update API key
                </Button>
                <button
                  type="button"
                  disabled={disconnectZerodhaMut.isPending}
                  onClick={() => {
                    if (window.confirm("Disconnect Zerodha and remove saved API credentials?")) {
                      disconnectZerodhaMut.mutate();
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg text-destructive hover:bg-destructive/10 disabled:opacity-50"
                >
                  Disconnect
                </button>
              </div>
            )}
          </InsetCard>
        </InsetWell>
      </Card>
    </div>
  );
}

function CategoriesTab() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [pattern, setPattern] = useState("");
  const [patternType, setPatternType] = useState<"contains" | "exact" | "regex">("contains");
  const [previewResult, setPreviewResult] = useState<{
    match_count: number;
    samples: Array<{ id: string; txn_date: string; description_raw: string; merchant_clean: string | null; amount: string; current_category: string | null }>;
  } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [ruleCategory, setRuleCategory] = useState("Food & Dining");
  const [subcategory, setSubcategory] = useState("");
  const [merchantClean, setMerchantClean] = useState("");
  const [amountMin, setAmountMin] = useState("");
  const [amountMax, setAmountMax] = useState("");
  const [customCategoryName, setCustomCategoryName] = useState("");
  const [priority, setPriority] = useState("0");
  const [editingRule, setEditingRule] = useState<CategoryRuleRead | null>(null);
  const [applyingMode, setApplyingMode] = useState<"rules" | "llm" | null>(null);

  const { data: rules = [] } = useQuery({
    queryKey: ["categories", "rules"],
    queryFn: finosApi.categoryRules,
  });
  const { data: categories = [] } = useQuery({
    queryKey: ["categories", "standard"],
    queryFn: finosApi.standardCategories,
  });
  const { data: customCategories = [] } = useQuery({
    queryKey: ["categories", "custom"],
    queryFn: finosApi.customCategories,
  });
  const { data: merchants = [] } = useQuery({
    queryKey: ["merchants"],
    queryFn: finosApi.merchants,
  });
  const [merchantName, setMerchantName] = useState("");
  const [merchantAliases, setMerchantAliases] = useState("");
  const [merchantCategory, setMerchantCategory] = useState("");
  const [editingMerchantId, setEditingMerchantId] = useState<string | null>(null);
  const [historyMerchant, setHistoryMerchant] = useState<{ id: string; canonical_name: string } | null>(null);
  const [historyRows, setHistoryRows] = useState<Array<{ id: string; txn_date: string; description_raw: string; merchant_clean: string | null }>>([]);
  const [historySelected, setHistorySelected] = useState<string[]>([]);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [applyFrom, setApplyFrom] = useState("");
  const [applyTo, setApplyTo] = useState("");

  const suggestedRules = rules.filter((r) => r.source === "learned" && !r.is_active);
  const mainRules = rules.filter((r) => !(r.source === "learned" && !r.is_active));

  const createMut = useMutation({
    mutationFn: () =>
      finosApi.createCategoryRule({
        pattern: pattern.trim(),
        pattern_type: patternType,
        category: ruleCategory,
        subcategory: subcategory.trim() || null,
        merchant_clean: merchantClean.trim() || null,
        amount_min: amountMin.trim() || null,
        amount_max: amountMax.trim() || null,
        priority: Number(priority) || 0,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["categories", "rules"] });
      qc.invalidateQueries({ queryKey: ["transactions"] });
      toast("Rule added", "success");
      setPattern("");
      setSubcategory("");
      setMerchantClean("");
      setAmountMin("");
      setAmountMax("");
      setPriority("0");
    },
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  const editMut = useMutation({
    mutationFn: (rule: CategoryRuleRead) =>
      finosApi.updateCategoryRule(rule.id, {
        pattern: rule.pattern.trim(),
        pattern_type: rule.pattern_type,
        category: rule.category,
        subcategory: rule.subcategory?.trim() || null,
        merchant_clean: rule.merchant_clean?.trim() || null,
        amount_min: rule.amount_min || null,
        amount_max: rule.amount_max || null,
        priority: Number(rule.priority) || 0,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["categories", "rules"] });
      setEditingRule(null);
      toast("Rule updated", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => finosApi.deleteCategoryRule(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["categories", "rules"] });
      toast("Rule deleted", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      finosApi.updateCategoryRule(id, { is_active: active }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["categories", "rules"] }),
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  const runApply = async (useLlm: boolean) => {
    if (applyingMode) return;
    setApplyingMode(useLlm ? "llm" : "rules");
    try {
      let totalRules = 0;
      let totalLlm = 0;
      let totalUpdated = 0;
      for (let pass = 0; pass < 10; pass++) {
        const res = await finosApi.applyCategoryRules(useLlm, applyFrom || undefined, applyTo || undefined);
        totalRules += res.rules_applied;
        totalLlm += res.llm_applied;
        totalUpdated += res.total_updated;
        if (res.total_updated === 0) break;
      }
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["categories", "rules"] });
      toast(
        useLlm
          ? `Applied ${totalRules} rules · ${totalLlm} via AI · ${totalUpdated} updated`
          : `Applied ${totalRules} rules · ${totalUpdated} updated`,
        "success"
      );
    } catch (err) {
      toast((err as Error).message || "Failed to apply rules", "error");
    } finally {
      setApplyingMode(null);
    }
  };

  const sourceLabel = (src: string) =>
    src === "seed" ? "Built-in" : src === "learned" ? "Learned" : "Yours";

  return (
    <div className="space-y-4">
      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-medium">Custom category</h2>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const name = customCategoryName.trim();
            if (!name) return;
            void finosApi.createCustomCategory(name).then(() => {
              setCustomCategoryName("");
              qc.invalidateQueries({ queryKey: ["categories"] });
              toast("Category added", "success");
            }).catch((err: Error) => toast(err.message || "Could not add category", "error"));
          }}
        >
          <Input
            value={customCategoryName}
            onChange={(e) => setCustomCategoryName(e.target.value)}
            placeholder="e.g. Pet Care"
          />
          <Button type="submit">Add</Button>
        </form>
        {customCategories.length > 0 && (
          <div className="space-y-1">
            {customCategories.map((category) => (
              <div key={category.id} className="flex items-center justify-between gap-2 text-xs">
                <span>{category.name}</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="text-secondary hover:text-primary"
                    onClick={() => {
                      const next = window.prompt("Rename category", category.name)?.trim();
                      if (!next || next === category.name) return;
                      void finosApi.renameCustomCategory(category.id, next).then(() => {
                        qc.invalidateQueries({ queryKey: ["categories"] });
                      }).catch((err: Error) => toast(err.message || "Could not rename category", "error"));
                    }}
                  >
                    Rename
                  </button>
                  <button
                    type="button"
                    className="text-destructive"
                    onClick={() => {
                      void finosApi.deleteCustomCategory(category.id).then(() => {
                        qc.invalidateQueries({ queryKey: ["categories"] });
                      }).catch((err: Error) => toast(err.message || "Could not delete category", "error"));
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-medium">Merchants</h2>
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            const name = merchantName.trim();
            if (!name) return;
            const aliases = merchantAliases.split(",").map((alias) => alias.trim()).filter(Boolean);
            const body = {
              canonical_name: name,
              aliases,
              default_category: merchantCategory.trim() || null,
            };
            const save = editingMerchantId
              ? finosApi.updateMerchant(editingMerchantId, body)
              : finosApi.createMerchant(body);
            void save.then(() => {
              setMerchantName("");
              setMerchantAliases("");
              setMerchantCategory("");
              setEditingMerchantId(null);
              qc.invalidateQueries({ queryKey: ["merchants"] });
              toast(editingMerchantId ? "Merchant updated" : "Merchant added", "success");
            }).catch((err: Error) => toast(err.message || "Could not save merchant", "error"));
          }}
        >
          <Input value={merchantName} onChange={(e) => setMerchantName(e.target.value)} placeholder="e.g. Blue Tokai" />
          <Input value={merchantAliases} onChange={(e) => setMerchantAliases(e.target.value)} placeholder="Aliases, comma separated" />
          <Input value={merchantCategory} onChange={(e) => setMerchantCategory(e.target.value)} placeholder="Default category" />
          <div className="flex gap-2">
            <Button type="submit">{editingMerchantId ? "Save merchant" : "Add"}</Button>
            {editingMerchantId && (
              <Button type="button" variant="outline" onClick={() => {
                setEditingMerchantId(null);
                setMerchantName("");
                setMerchantAliases("");
                setMerchantCategory("");
              }}>
                Cancel
              </Button>
            )}
          </div>
        </form>
        <div className="space-y-1 max-h-40 overflow-auto">
          {merchants.filter((m) => m.person_id).map((merchant) => (
            <div key={merchant.id} className="flex items-center justify-between gap-2 text-xs">
              <span>
                {merchant.canonical_name}
                {merchant.aliases?.length ? ` · ${merchant.aliases.join(", ")}` : ""}
                {merchant.default_category ? ` · ${merchant.default_category}` : ""}
              </span>
              <button
                type="button"
                className="text-secondary"
                onClick={() => {
                  setEditingMerchantId(merchant.id);
                  setMerchantName(merchant.canonical_name);
                  setMerchantAliases((merchant.aliases ?? []).join(", "));
                  setMerchantCategory(merchant.default_category ?? "");
                }}
              >
                Edit
              </button>
              <button
                type="button"
                className="text-secondary"
                onClick={() => {
                  void finosApi.merchantMatches(merchant.id).then((page) => {
                    setHistoryMerchant(merchant);
                    setHistoryRows(page.items);
                    setHistoryTotal(page.total);
                    setHistorySelected([]);
                  }).catch((err: Error) => toast(err.message || "Could not preview matches", "error"));
                }}
              >
                Review history
              </button>
              <button
                type="button"
                className="text-destructive"
                onClick={() => {
                  void finosApi.deleteMerchant(merchant.id).then(() => {
                    qc.invalidateQueries({ queryKey: ["merchants"] });
                  }).catch((err: Error) => toast(err.message || "Could not delete merchant", "error"));
                }}
              >
                Delete
              </button>
            </div>
          ))}
        </div>
        {historyMerchant && (
          <div className="space-y-2 border-t border-divider pt-3">
            <p className="text-xs text-secondary">
              {historyTotal} match(es) for {historyMerchant.canonical_name}. Showing {historyRows.length}. Nothing changes until you confirm.
            </p>
            {historyRows.map((row) => (
              <label key={row.id} className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={historySelected.includes(row.id)}
                  onChange={(e) => setHistorySelected((cur) => e.target.checked ? [...cur, row.id] : cur.filter((id) => id !== row.id))}
                />
                <span>{row.txn_date} · {row.merchant_clean || row.description_raw}</span>
              </label>
            ))}
            {historyRows.length < historyTotal && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  void finosApi.merchantMatches(historyMerchant.id, historyRows.length).then((page) => {
                    setHistoryRows((cur) => [...cur, ...page.items]);
                    setHistoryTotal(page.total);
                  }).catch((err: Error) => toast(err.message || "Could not load more matches", "error"));
                }}
              >
                Load more
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              disabled={!historySelected.length}
              onClick={() => {
                void confirmMerchantMatches(historyMerchant, historySelected).then((result) => {
                  if (!result) return;
                  toast(`Updated ${result.updated} transaction(s)`, "success");
                  setHistoryMerchant(null);
                  qc.invalidateQueries({ queryKey: ["transactions"] });
                }).catch((err: Error) => toast(err.message || "Could not apply matches", "error"));
              }}
            >
              Apply selected
            </Button>
          </div>
        )}
      </Card>
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-medium">New Categorization Rule</h2>
          <div className="flex items-center gap-2">
            <Input type="date" value={applyFrom} onChange={(e) => setApplyFrom(e.target.value)} className="w-auto" />
            <Input type="date" value={applyTo} onChange={(e) => setApplyTo(e.target.value)} className="w-auto" />
            <Button
              variant="outline"
              size="sm"
              disabled={applyingMode !== null}
              onClick={() => void runApply(false)}
            >
              {applyingMode === "rules" ? "Applying…" : "Apply rules"}
            </Button>
            <Button
              size="sm"
              disabled={applyingMode !== null}
              onClick={() => void runApply(true)}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {applyingMode === "llm" ? "Applying…" : "Apply rules + AI"}
            </Button>
          </div>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (pattern.trim() || amountMin.trim() || amountMax.trim()) createMut.mutate();
          }}
          className="grid grid-cols-1 sm:grid-cols-12 gap-2"
        >
          <div className="sm:col-span-4">
            <Input
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              placeholder="Pattern (e.g. SWIGGY)"
            />
          </div>
          <div className="sm:col-span-2">
            <Select value={patternType} onChange={(e) => setPatternType(e.target.value as typeof patternType)}>
              <option value="contains">contains</option>
              <option value="exact">exact</option>
              <option value="regex">regex</option>
            </Select>
          </div>
          <div className="sm:col-span-3">
            <CategorySelect
              variant="field"
              value={ruleCategory}
              options={categories}
              onChange={setRuleCategory}
            />
          </div>
          <div className="sm:col-span-3">
            <Input
              value={subcategory}
              onChange={(e) => setSubcategory(e.target.value)}
              placeholder="Subcategory (optional)"
            />
          </div>
          <div className="sm:col-span-5">
            <Input
              value={merchantClean}
              onChange={(e) => setMerchantClean(e.target.value)}
              placeholder="Clean merchant name (optional)"
            />
          </div>
          <div className="sm:col-span-3">
            <Input
              value={amountMin}
              onChange={(e) => setAmountMin(e.target.value)}
              placeholder="Min amount (optional)"
            />
          </div>
          <div className="sm:col-span-3">
            <Input
              value={amountMax}
              onChange={(e) => setAmountMax(e.target.value)}
              placeholder="Max amount (optional)"
            />
          </div>
          <div className="sm:col-span-3">
            <Input
              type="number"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              placeholder="Priority (0)"
            />
          </div>
          <div className="sm:col-span-4 flex items-center gap-2">
            <button
              type="button"
              disabled={(!pattern.trim() && !amountMin.trim() && !amountMax.trim()) || previewLoading}
              onClick={async () => {
                setPreviewLoading(true);
                try {
                  const res = await finosApi.previewCategoryRule({
                    pattern: pattern.trim(),
                    pattern_type: patternType,
                    merchant_clean: merchantClean.trim() || null,
                    amount_min: amountMin.trim() || null,
                    amount_max: amountMax.trim() || null,
                    limit: 5,
                  });
                  setPreviewResult(res);
                } catch (err) {
                  toast(err instanceof Error ? err.message : "Preview failed", "error");
                } finally {
                  setPreviewLoading(false);
                }
              }}
              className="px-3 py-2 rounded-lg bg-container-inset hover:bg-container-inset-hover text-xs font-medium disabled:opacity-50 whitespace-nowrap"
            >
              {previewLoading ? "Checking…" : "Preview"}
            </button>
            <Button type="submit" className="flex-1" disabled={createMut.isPending}>
              Add rule
            </Button>
          </div>
        </form>
        {previewResult && (
          <div className="p-3 rounded-xl bg-container-inset border border-divider space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-medium">
                Matches {previewResult.match_count} transaction{previewResult.match_count === 1 ? "" : "s"}
              </span>
              <button
                type="button"
                onClick={() => setPreviewResult(null)}
                className="text-mini text-secondary hover:text-primary"
              >
                Hide
              </button>
            </div>
            {previewResult.samples.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-2 text-mini text-secondary">
                <span className="truncate">{s.txn_date} · {s.merchant_clean || s.description_raw}</span>
                <span className="tabular-nums shrink-0">{s.amount}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {suggestedRules.length > 0 && (
        <Card className="p-5 space-y-3 border-warning/30 bg-warning/5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-warning">
              Suggested rules from your corrections ({suggestedRules.length})
            </h2>
          </div>
          <InsetWell className="space-y-0.5">
            {suggestedRules.map((r) => (
              <InsetCard key={r.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0 flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-mini bg-container-inset px-2 py-0.5 rounded-md">{r.pattern}</span>
                  <span className="text-subdued">→</span>
                  <Badge variant="neutral">{r.category}</Badge>
                  {r.merchant_clean && <span className="text-mini text-secondary">({r.merchant_clean})</span>}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleMut.mutate({ id: r.id, active: true })}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-success/15 text-success hover:bg-success/25 font-medium"
                  >
                    <Check className="w-3 h-3" /> Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteMut.mutate(r.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-destructive hover:bg-destructive/10"
                  >
                    <X className="w-3 h-3" /> Dismiss
                  </button>
                </div>
              </InsetCard>
            ))}
          </InsetWell>
        </Card>
      )}

      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-medium">Rules ({mainRules.length})</h2>
        <InsetWell className="space-y-0.5 max-h-96 overflow-y-auto">
          {mainRules.length === 0 ? (
            <div className="p-4 text-center text-xs text-secondary">No rules yet.</div>
          ) : (
            mainRules.map((r) => (
              <InsetCard
                key={r.id}
                className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0 flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-mini bg-container-inset px-2 py-0.5 rounded-md">
                    {r.pattern}
                  </span>
                  <Badge variant="neutral">{r.pattern_type}</Badge>
                  <span className="text-subdued">→</span>
                  <Badge variant="neutral">{r.category}</Badge>
                  {r.subcategory && <span className="text-mini text-secondary">/ {r.subcategory}</span>}
                  {r.merchant_clean && <span className="text-mini text-secondary">“{r.merchant_clean}”</span>}
                  <Badge variant="neutral">{sourceLabel(r.source)}</Badge>
                  <span className={r.hit_count === 0 ? "text-mini text-warning" : "text-mini text-subdued"}>
                    {r.hit_count} hits
                  </span>
                  {r.priority !== 0 && (
                    <span className="text-mini text-subdued">pri {r.priority}</span>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Switch
                    checked={r.is_active}
                    onChange={(active) => toggleMut.mutate({ id: r.id, active })}
                    label="Active"
                  />
                  <button
                    type="button"
                    onClick={() => setEditingRule(r)}
                    aria-label="Edit rule"
                    className="p-1 text-subdued hover:text-primary"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteMut.mutate(r.id)}
                    aria-label="Delete rule"
                    className="p-1 text-subdued hover:text-destructive"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </InsetCard>
            ))
          )}
        </InsetWell>
      </Card>

      <Modal open={editingRule !== null} onClose={() => setEditingRule(null)} title="Edit rule">
        {editingRule && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              editMut.mutate(editingRule);
            }}
            className="space-y-3 text-xs"
          >
            <div className="space-y-1">
              <Label>Pattern</Label>
              <Input
                required
                value={editingRule.pattern}
                onChange={(e) => setEditingRule({ ...editingRule, pattern: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Match type</Label>
                <Select
                  value={editingRule.pattern_type}
                  onChange={(e) => setEditingRule({ ...editingRule, pattern_type: e.target.value })}
                >
                  <option value="contains">contains</option>
                  <option value="exact">exact</option>
                  <option value="regex">regex</option>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Priority</Label>
                <Input
                  type="number"
                  value={editingRule.priority}
                  onChange={(e) => setEditingRule({ ...editingRule, priority: Number(e.target.value) || 0 })}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Category</Label>
              <CategorySelect
                variant="field"
                value={editingRule.category}
                options={categories}
                onChange={(v) => setEditingRule({ ...editingRule, category: v })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Subcategory (optional)</Label>
                <Input
                  value={editingRule.subcategory ?? ""}
                  onChange={(e) => setEditingRule({ ...editingRule, subcategory: e.target.value || null })}
                />
              </div>
              <div className="space-y-1">
                <Label>Clean merchant (optional)</Label>
                <Input
                  value={editingRule.merchant_clean ?? ""}
                  onChange={(e) => setEditingRule({ ...editingRule, merchant_clean: e.target.value || null })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Min amount (optional)</Label>
                <Input
                  value={editingRule.amount_min ?? ""}
                  onChange={(e) => setEditingRule({ ...editingRule, amount_min: e.target.value || null })}
                />
              </div>
              <div className="space-y-1">
                <Label>Max amount (optional)</Label>
                <Input
                  value={editingRule.amount_max ?? ""}
                  onChange={(e) => setEditingRule({ ...editingRule, amount_max: e.target.value || null })}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setEditingRule(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={editMut.isPending}>
                {editMut.isPending ? "Saving…" : "Save changes"}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

function IngestTab() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="space-y-4">
        <StatementUploadCard />
        <CsvImportCard />
      </div>
      <div className="space-y-4">
        <SmsWebhookCard />
        <SmsSendersCard />
      </div>
    </div>
  );
}

function AccessTab() {
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data: mcpToken } = useQuery({
    queryKey: ["mcp", "token"],
    queryFn: finosApi.mcpToken,
    // The token is a long-lived credential: keep it in memory only while this
    // tab is open, and never let it linger in the query cache after unmount
    // (cache entries can be persisted/shared with other screens).
    gcTime: 0,
  });
  useEffect(() => {
    return () => {
      qc.removeQueries({ queryKey: ["mcp", "token"] });
    };
  }, [qc]);
  const { data: grants = [] } = useQuery({ queryKey: ["mcp", "grants"], queryFn: finosApi.mcpGrants });

  const rotateMut = useMutation({
    mutationFn: finosApi.rotateMcpToken,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["mcp", "token"] });
      toast("MCP key regenerated", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  const revokeMut = useMutation({
    mutationFn: (id: string) => finosApi.mcpRevokeGrant(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["mcp", "grants"] });
      toast("Access revoked", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  const apiBase = getServerUrl() || `${window.location.origin}/api`;

  return (
    <div className="space-y-4">
      <TokenCard
        title="MCP Access"
        description="Lets an MCP client (Claude Code, Claude Desktop) read your data — read-only. Every call is audited server-side."
        token={mcpToken?.token ?? null}
        onRotate={() => rotateMut.mutate()}
        rotating={rotateMut.isPending}
        configTemplate={(revealed) => `{
  "mcpServers": {
    "finsure": {
      "command": "/path/to/finos/api/mcp/.venv/bin/python",
      "args": ["/path/to/finos/api/mcp/server.py"],
      "env": {
        "FINOS_MCP_TOKEN": "${revealed
          ? mcpToken?.token
          : `${mcpToken?.token.slice(0, 4)}${"•".repeat(
              Math.max((mcpToken?.token.length ?? 8) - 8, 4)
            )}${mcpToken?.token.slice(-4)}`}",
        "FINOS_API_BASE_URL": "${apiBase}"
      }
    }
  }
}`}
        footer={
          <Link to="/activity" className="text-mini text-info finos-link">
            View activity log →
          </Link>
        }
      />

      <Card className="p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-secondary" />
          <h2 className="text-sm font-medium">Connected Apps</h2>
        </div>
        {grants.length === 0 ? (
          <EmptyState
            title="No connected apps"
            description="MCP clients you approve will appear here."
          />
        ) : (
          <div className="divide-y divide-divider">
            {grants.map((g) => (
              <div key={g.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                <div className="min-w-0">
                  <div className="font-medium truncate flex items-center gap-1.5">
                    {g.client_name}
                    {g.revoked_at && <Badge variant="destructive" className="text-micro py-0">revoked</Badge>}
                  </div>
                  <div className="text-mini text-secondary truncate">
                    {g.scopes}
                    {g.created_at ? ` · Added ${formatDate(g.created_at)}` : ""}
                    {g.last_used_at ? ` · Last used ${formatDate(g.last_used_at)}` : ""}
                  </div>
                </div>
                {!g.revoked_at && (
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Revoke access for ${g.client_name}?`)) {
                        revokeMut.mutate(g.id);
                      }
                    }}
                    className="shrink-0 px-2.5 py-1 rounded-md text-destructive hover:bg-destructive/10"
                  >
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
