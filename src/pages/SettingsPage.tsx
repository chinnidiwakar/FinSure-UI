import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Trash2, Sparkles, Plug, Link2, ShieldCheck, KeyRound, Server } from "lucide-react";
import { finosApi, getServerUrl, setServerUrl, normalizeServerUrl } from "@/api/client";
import { useApp } from "@/context/AppContext";
import { Card, InsetWell, InsetCard } from "@/components/ds/Card";
import { CategorySelect } from "@/components/ds/CategorySelect";
import { SegmentedTabs } from "@/components/ds/Tabs";
import { PageHeader } from "@/components/ds/PageHeader";
import { Badge } from "@/components/ds/Badge";
import { Input, Label, Select, Switch } from "@/components/ds/Field";
import { EmptyState } from "@/components/ds/EmptyState";
import { useToast } from "@/components/ds/Toast";
import { TokenCard } from "./settings/TokenCard";
import { SmsSendersCard } from "./settings/SmsSendersCard";
import { StatementUnlockCard } from "./settings/StatementUnlockCard";
import { UsersCard } from "./settings/UsersCard";
import { SmsWebhookCard, StatementUploadCard } from "./settings/IngestCards";
import { formatDate } from "@/lib/format";

type TabId = "general" | "connections" | "categories" | "ingest" | "access";

const TABS: { id: TabId; label: string }[] = [
  { id: "general", label: "General" },
  { id: "connections", label: "Connections" },
  { id: "categories", label: "Categories" },
  { id: "ingest", label: "Ingest" },
  { id: "access", label: "Access" },
];

function isTabId(value: string | null): value is TabId {
  return !!value && TABS.some((t) => t.id === value);
}

export function SettingsPage() {
  const { user, theme, toggleTheme, privacyMode, togglePrivacyMode } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [section, setSection] = useState<TabId>(
    isTabId(searchParams.get("tab")) ? (searchParams.get("tab") as TabId) : "general"
  );

  // Keep the tab in the URL so /settings?tab=ingest deep-links work.
  useEffect(() => {
    const urlTab = searchParams.get("tab");
    if (isTabId(urlTab) && urlTab !== section) setSection(urlTab);
  }, [searchParams]);

  const changeTab = (next: TabId) => {
    setSection(next);
    const params = new URLSearchParams(searchParams);
    params.set("tab", next);
    setSearchParams(params, { replace: true });
  };

  return (
    <div className="space-y-6 finos-page-enter">
      <PageHeader
        title="Settings"
        description="Preferences, connections, ingest, and agent access."
        actions={<SegmentedTabs value={section} onChange={changeTab} items={TABS} />}
      />

      {section === "general" && <GeneralTab {...{ user, theme, toggleTheme, privacyMode, togglePrivacyMode }} />}
      {section === "connections" && <ConnectionsTab />}
      {section === "categories" && <CategoriesTab />}
      {section === "ingest" && <IngestTab />}
      {section === "access" && <AccessTab />}
    </div>
  );
}

function GeneralTab({
  user,
  theme,
  toggleTheme,
  privacyMode,
  togglePrivacyMode,
}: {
  user: ReturnType<typeof useApp>["user"];
  theme: "light" | "dark";
  toggleTheme: () => void;
  privacyMode: boolean;
  togglePrivacyMode: () => void;
}) {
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

      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-medium">Appearance &amp; Privacy</h2>
        <InsetWell className="space-y-0.5">
          <InsetCard className="px-3.5 py-2.5 flex items-center justify-between text-xs">
            <div>
              <div className="font-medium">Theme</div>
              <div className="text-mini text-subdued">Currently {theme} mode</div>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="px-3 py-1.5 rounded-lg bg-container border border-border-subdued hover:bg-container-hover font-medium transition-colors"
            >
              Switch to {theme === "dark" ? "light" : "dark"}
            </button>
          </InsetCard>
          <InsetCard className="px-3.5 py-2.5 flex items-center justify-between text-xs">
            <div>
              <div className="font-medium">Privacy Mode</div>
              <div className="text-mini text-subdued">Blur monetary balances</div>
            </div>
            <Switch checked={privacyMode} onChange={togglePrivacyMode} label="Privacy mode" />
          </InsetCard>
        </InsetWell>
      </Card>

      <ServerUrlCard />
      <ChangePasswordCard />
      <UsersCard />
    </div>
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
            className="text-xs text-secondary hover:text-primary underline"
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
        <button
          type="submit"
          className="px-4 py-2 rounded-lg text-xs font-medium bg-primary text-inverse hover:opacity-90 shrink-0"
        >
          Save server
        </button>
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
          <button
            type="submit"
            disabled={!current || !next || next !== confirm || mut.isPending}
            className="px-4 py-1.5 rounded-lg bg-primary text-inverse text-xs font-medium disabled:opacity-50"
          >
            {mut.isPending ? "Saving…" : "Update password"}
          </button>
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
      window.location.href = res.auth_url;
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
    mutationFn: () => finosApi.zerodhaSave({ api_key: zerodhaKey, api_secret: zerodhaSecret }),
    onSuccess: () => {
      setZerodhaKey("");
      setZerodhaSecret("");
      qc.invalidateQueries({ queryKey: ["connectors", "zerodha"] });
      toast("Zerodha credentials saved", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  const connectZerodhaMut = useMutation({
    mutationFn: finosApi.zerodhaLoginUrl,
    onSuccess: (res) => {
      window.location.href = res.url;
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
      <StatementUnlockCard />

      <Card className="p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Link2 className="w-4 h-4 text-secondary" />
          <h2 className="text-sm font-medium">Email &amp; Provider Connections</h2>
        </div>
        {providers.length === 0 ? (
          <EmptyState
            title="No provider connections"
            description="Gmail OAuth lets FinSure auto-import bank alerts and statement emails."
          />
        ) : (
          <InsetWell className="space-y-0.5">
            {providers.map((p) => {
              const conn = p.connections[0];
              const isActive = conn?.status === "active";
              const needsReconnect = !!conn && !isActive;
              return (
                <InsetCard key={p.key} className="px-4 py-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium">
                        {p.display_name || p.key}
                        {conn?.external_account ? (
                          <span className="text-secondary font-normal ml-1.5">
                            ({conn.external_account})
                          </span>
                        ) : null}
                      </div>
                      <div className="text-mini text-subdued truncate">{p.description}</div>
                    </div>
                    <Badge
                      variant={
                        isActive ? "success" : needsReconnect ? "destructive" : "neutral"
                      }
                    >
                      {isActive
                        ? "Connected"
                        : needsReconnect
                          ? conn.status === "error"
                            ? "Needs reconnect"
                            : conn.status
                          : p.configured
                            ? "Not connected"
                            : "Not configured"}
                    </Badge>
                  </div>
                  {conn?.last_error && (
                    <div className="text-mini text-destructive bg-destructive/5 border border-destructive/20 rounded-md px-2.5 py-1.5">
                      {conn.last_error}
                    </div>
                  )}
                  {conn ? (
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
                      {needsReconnect && (
                        <button
                          type="button"
                          disabled={authorizeMut.isPending}
                          onClick={() => authorizeMut.mutate(p.key)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-primary text-inverse font-medium hover:opacity-90 disabled:opacity-50"
                        >
                          <Plug className="w-3 h-3" />
                          {authorizeMut.isPending ? "Redirecting…" : "Reconnect"}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={syncConnMut.isPending}
                        onClick={() => syncConnMut.mutate(conn.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-container-inset hover:bg-container-inset-hover font-medium disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3 h-3 ${syncConnMut.isPending ? "animate-spin" : ""}`} /> Sync now
                      </button>
                      <button
                        type="button"
                        disabled={disconnectMut.isPending}
                        onClick={() => disconnectMut.mutate(conn.id)}
                        className="px-2.5 py-1 rounded-md text-destructive hover:bg-destructive/10 disabled:opacity-50"
                      >
                        Disconnect
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!p.configured || authorizeMut.isPending}
                      onClick={() => authorizeMut.mutate(p.key)}
                      title={!p.configured ? "OAuth credentials not configured on FinOS server" : undefined}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary text-inverse font-medium disabled:opacity-50"
                    >
                      <Plug className="w-3 h-3" />{" "}
                      {authorizeMut.isPending ? "Redirecting…" : `Connect ${p.display_name || p.key}`}
                    </button>
                  )}
                </InsetCard>
              );
            })}
          </InsetWell>
        )}
      </Card>

      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-medium">Investment Connectors</h2>
        <InsetWell className="space-y-0.5">
          <InsetCard className="px-4 py-3 flex items-center justify-between text-xs">
            <div>
              <div className="font-medium">Groww</div>
              <div className="text-mini text-subdued">
                {groww?.holdings_count ? `${groww.holdings_count} holdings` : "Stocks & funds"}
              </div>
            </div>
            <button
              type="button"
              disabled={syncGrowwMut.isPending}
              onClick={() => syncGrowwMut.mutate()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary text-inverse font-medium disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${syncGrowwMut.isPending ? "animate-spin" : ""}`} /> Sync
            </button>
          </InsetCard>
          <InsetCard className="px-4 py-3 flex items-center justify-between text-xs">
            <div>
              <div className="font-medium">MFCentral</div>
              <div className="text-mini text-subdued">
                {mfcentral?.pan_masked ? `PAN ${mfcentral.pan_masked}` : "CAS mutual fund sync"}
              </div>
            </div>
            <button
              type="button"
              disabled={syncMfcMut.isPending}
              onClick={() => syncMfcMut.mutate()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary text-inverse font-medium disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${syncMfcMut.isPending ? "animate-spin" : ""}`} /> Sync
            </button>
          </InsetCard>
        </InsetWell>

        <InsetCard className="p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="font-medium text-sm">Zerodha (Kite Connect)</div>
              <div className="text-mini text-subdued">
                Stocks, ETFs &amp; Coin mutual funds
                {zerodha?.holdings_count ? ` · ${zerodha.holdings_count} holdings` : ""}
              </div>
            </div>
            <Badge
              variant={zerodha?.token_connected ? "success" : zerodha?.configured ? "warning" : "neutral"}
            >
              {zerodha?.token_connected ? "Connected" : zerodha?.configured ? "Login required" : "Not configured"}
            </Badge>
          </div>
          {!zerodha?.configured ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (zerodhaKey && zerodhaSecret) saveZerodhaMut.mutate();
              }}
              className="grid grid-cols-1 sm:grid-cols-3 gap-2"
            >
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
              <button
                type="submit"
                disabled={saveZerodhaMut.isPending}
                className="px-3 py-1.5 rounded-lg bg-primary text-inverse font-medium disabled:opacity-50"
              >
                Save credentials
              </button>
            </form>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => connectZerodhaMut.mutate()}
                className="px-3 py-1.5 rounded-lg bg-container-inset hover:bg-container-inset-hover font-medium"
              >
                {zerodha.token_connected ? "Reconnect Kite" : "Connect with Zerodha"}
              </button>
              {zerodha.token_connected && (
                <button
                  type="button"
                  disabled={syncZerodhaMut.isPending}
                  onClick={() => syncZerodhaMut.mutate()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary text-inverse font-medium disabled:opacity-50"
                >
                  <RefreshCw className="w-3 h-3" /> Sync Zerodha
                </button>
              )}
            </div>
          )}
        </InsetCard>
      </Card>
    </div>
  );
}

function CategoriesTab() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [pattern, setPattern] = useState("");
  const [patternType, setPatternType] = useState<"contains" | "exact" | "regex">("contains");
  const [ruleCategory, setRuleCategory] = useState("Food & Dining");
  const [priority, setPriority] = useState("0");

  const { data: rules = [] } = useQuery({
    queryKey: ["categories", "rules"],
    queryFn: finosApi.categoryRules,
  });
  const { data: categories = [] } = useQuery({
    queryKey: ["categories", "standard"],
    queryFn: finosApi.standardCategories,
  });

  const createMut = useMutation({
    mutationFn: () =>
      finosApi.createCategoryRule({
        pattern,
        pattern_type: patternType,
        category: ruleCategory,
        priority: Number(priority) || 0,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["categories", "rules"] });
      toast("Rule added", "success");
      setPattern("");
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

  const applyMut = useMutation({
    mutationFn: () => finosApi.applyCategoryRules(true),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["transactions"] });
      toast(
        `Applied ${res.rules_applied} rules · ${res.llm_applied} via AI · ${res.total_updated} updated`,
        "success"
      );
    },
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  return (
    <div className="space-y-4">
      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium">New Categorization Rule</h2>
          <button
            type="button"
            disabled={applyMut.isPending}
            onClick={() => applyMut.mutate()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-container shadow-border-xs hover:bg-container-hover disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {applyMut.isPending ? "Applying…" : "Apply all rules"}
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (pattern.trim()) createMut.mutate();
          }}
          className="grid grid-cols-1 sm:grid-cols-12 gap-2"
        >
          <div className="sm:col-span-4">
            <Input
              required
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              placeholder="e.g. SWIGGY"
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
          <div className="sm:col-span-1">
            <Input
              type="number"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              placeholder="Pri"
            />
          </div>
          <button
            type="submit"
            disabled={createMut.isPending}
            className="sm:col-span-2 px-4 py-2 rounded-lg bg-primary text-inverse text-xs font-medium"
          >
            Add rule
          </button>
        </form>
      </Card>

      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-medium">Active Rules ({rules.length})</h2>
        <InsetWell className="space-y-0.5 max-h-96 overflow-y-auto">
          {rules.length === 0 ? (
            <div className="p-4 text-center text-xs text-secondary">No rules yet.</div>
          ) : (
            rules.map((r) => (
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
                  <span className="text-mini text-subdued">{r.hit_count} hits</span>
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
                    onClick={() => deleteMut.mutate(r.id)}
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
    </div>
  );
}

function IngestTab() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="space-y-4">
        <StatementUploadCard />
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
          <Link to="/activity" className="text-mini text-info hover:underline">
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
                  <div className="text-mini text-secondary truncate">{g.scopes}</div>
                </div>
                {!g.revoked_at && (
                  <button
                    type="button"
                    onClick={() => revokeMut.mutate(g.id)}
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
