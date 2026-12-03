import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Trash2, Sparkles } from "lucide-react";
import { finosApi } from "@/api/client";
import { useApp } from "@/context/AppContext";
import { Card, InsetWell, InsetCard } from "@/components/ds/Card";
import { CategorySelect } from "@/components/ds/CategorySelect";
import { SegmentedTabs } from "@/components/ds/Tabs";
import { Badge } from "@/components/ds/Badge";

export function SettingsPage() {
  const { user, theme, toggleTheme, privacyMode, togglePrivacyMode } = useApp();
  const queryClient = useQueryClient();
  const [section, setSection] = useState<"general" | "connections" | "rules">("general");

  const [pattern, setPattern] = useState("");
  const [ruleCategory, setRuleCategory] = useState("Food & Dining");
  const [zerodhaKey, setZerodhaKey] = useState("");
  const [zerodhaSecret, setZerodhaSecret] = useState("");
  const [connectorMsg, setConnectorMsg] = useState<string | null>(null);

  const { data: connections } = useQuery({
    queryKey: ["connections"],
    queryFn: finosApi.connections,
    enabled: section === "connections",
  });

  const { data: zerodha } = useQuery({
    queryKey: ["connectors", "zerodha"],
    queryFn: finosApi.zerodhaStatus,
    enabled: section === "connections",
  });

  const { data: rules = [] } = useQuery({
    queryKey: ["categories", "rules"],
    queryFn: finosApi.categoryRules,
    enabled: section === "rules",
  });

  const { data: categories = [] } = useQuery({
    queryKey: ["categories", "standard"],
    queryFn: finosApi.standardCategories,
    enabled: section === "rules",
  });

  const syncGrowwMut = useMutation({
    mutationFn: finosApi.syncGroww,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["investments"] }),
  });

  const syncMfcMut = useMutation({
    mutationFn: finosApi.syncMfcentral,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["investments"] }),
  });

  const saveZerodhaMut = useMutation({
    mutationFn: () =>
      finosApi.zerodhaSave({ api_key: zerodhaKey, api_secret: zerodhaSecret }),
    onSuccess: () => {
      setZerodhaKey("");
      setZerodhaSecret("");
      setConnectorMsg("Zerodha API credentials saved.");
      queryClient.invalidateQueries({ queryKey: ["connectors", "zerodha"] });
    },
  });

  const connectZerodhaMut = useMutation({
    mutationFn: finosApi.zerodhaLoginUrl,
    onSuccess: (res) => {
      window.location.href = res.url;
    },
    onError: (err: Error) => setConnectorMsg(err.message),
  });

  const syncZerodhaMut = useMutation({
    mutationFn: finosApi.zerodhaSync,
    onSuccess: (res) => {
      setConnectorMsg(
        `Zerodha synced: ${res.stocks_count} stocks, ${res.mf_count} mutual funds.`
      );
      queryClient.invalidateQueries({ queryKey: ["investments"] });
      queryClient.invalidateQueries({ queryKey: ["connectors", "zerodha"] });
    },
    onError: (err: Error) => setConnectorMsg(err.message),
  });

  const disconnectZerodhaMut = useMutation({
    mutationFn: finosApi.zerodhaDisconnect,
    onSuccess: () => {
      setConnectorMsg("Zerodha disconnected.");
      queryClient.invalidateQueries({ queryKey: ["connectors", "zerodha"] });
    },
  });

  const syncConnMut = useMutation({
    mutationFn: (id: string) => finosApi.syncConnection(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["connections"] }),
  });

  const createRuleMut = useMutation({
    mutationFn: () =>
      finosApi.createCategoryRule({
        pattern,
        pattern_type: "contains",
        category: ruleCategory,
      }),
    onSuccess: () => {
      setPattern("");
      queryClient.invalidateQueries({ queryKey: ["categories", "rules"] });
    },
  });

  const deleteRuleMut = useMutation({
    mutationFn: (id: string) => finosApi.deleteCategoryRule(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["categories", "rules"] }),
  });

  const applyRulesMut = useMutation({
    mutationFn: () => finosApi.applyCategoryRules(true),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["transactions"] }),
  });

  const handleRuleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pattern.trim()) return;
    createRuleMut.mutate();
  };

  return (
    <div className="space-y-6 finos-page-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium tracking-tight">Settings</h1>
          <p className="text-sm text-secondary">
            Preferences, broker/bank sync, and categorization rules
          </p>
        </div>

        <SegmentedTabs
          value={section}
          onChange={setSection}
          items={[
            { id: "general", label: "General" },
            { id: "connections", label: "Connections & Sync" },
            { id: "rules", label: "Category Rules" },
          ]}
        />
      </div>

      {section === "general" && (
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
            <h2 className="text-sm font-medium">Appearance & Privacy</h2>
            <InsetWell className="space-y-0.5">
              <InsetCard className="px-3.5 py-2.5 flex items-center justify-between text-xs">
                <div>
                  <div className="font-medium">Theme</div>
                  <div className="text-[11px] text-subdued">
                    Currently using {theme} mode
                  </div>
                </div>
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="px-3 py-1.5 rounded-lg bg-container-inset hover:bg-container-inset-hover font-medium"
                >
                  Switch to {theme === "dark" ? "light" : "dark"}
                </button>
              </InsetCard>
              <InsetCard className="px-3.5 py-2.5 flex items-center justify-between text-xs">
                <div>
                  <div className="font-medium">Privacy Mode</div>
                  <div className="text-[11px] text-subdued">
                    Blur monetary balances across the UI
                  </div>
                </div>
                <button
                  type="button"
                  onClick={togglePrivacyMode}
                  className="px-3 py-1.5 rounded-lg bg-container-inset hover:bg-container-inset-hover font-medium"
                >
                  {privacyMode ? "Disable" : "Enable"}
                </button>
              </InsetCard>
            </InsetWell>
          </Card>
        </div>
      )}

      {section === "connections" && (
        <div className="space-y-4">
          {connectorMsg && (
            <Card className="p-3 text-xs text-secondary">{connectorMsg}</Card>
          )}
          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-medium">Investment Connectors</h2>
            <InsetWell className="grid grid-cols-1 sm:grid-cols-2 gap-1">
              <InsetCard className="p-3.5 flex items-center justify-between text-xs">
                <div>
                  <div className="font-medium">Groww</div>
                  <div className="text-[11px] text-subdued">Stocks & Mutual Funds</div>
                </div>
                <button
                  type="button"
                  disabled={syncGrowwMut.isPending}
                  onClick={() => syncGrowwMut.mutate()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary text-inverse font-medium disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-3 h-3 ${syncGrowwMut.isPending ? "animate-spin" : ""}`}
                  />
                  Sync
                </button>
              </InsetCard>
              <InsetCard className="p-3.5 flex items-center justify-between text-xs">
                <div>
                  <div className="font-medium">MFCentral</div>
                  <div className="text-[11px] text-subdued">CAS Mutual Fund Sync</div>
                </div>
                <button
                  type="button"
                  disabled={syncMfcMut.isPending}
                  onClick={() => syncMfcMut.mutate()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary text-inverse font-medium disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-3 h-3 ${syncMfcMut.isPending ? "animate-spin" : ""}`}
                  />
                  Sync
                </button>
              </InsetCard>
            </InsetWell>

            {/* Zerodha Kite Connect */}
            <InsetWell>
              <InsetCard className="p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-medium text-sm">Zerodha (Kite Connect)</div>
                    <div className="text-[11px] text-subdued">
                      Stocks, ETFs & Coin Mutual Funds
                      {zerodha?.holdings_count ? ` · ${zerodha.holdings_count} holdings` : ""}
                    </div>
                  </div>
                  <Badge
                    variant={
                      zerodha?.token_connected
                        ? "success"
                        : zerodha?.configured
                          ? "warning"
                          : "neutral"
                    }
                  >
                    {zerodha?.token_connected
                      ? "Connected"
                      : zerodha?.configured
                        ? "Login required"
                        : "Not configured"}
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
                    <input
                      type="text"
                      required
                      value={zerodhaKey}
                      onChange={(e) => setZerodhaKey(e.target.value)}
                      placeholder="Kite API Key"
                      className="rounded-lg bg-surface border border-border-secondary px-3 py-1.5"
                    />
                    <input
                      type="password"
                      required
                      value={zerodhaSecret}
                      onChange={(e) => setZerodhaSecret(e.target.value)}
                      placeholder="Kite API Secret"
                      className="rounded-lg bg-surface border border-border-secondary px-3 py-1.5"
                    />
                    <button
                      type="submit"
                      disabled={saveZerodhaMut.isPending}
                      className="px-3 py-1.5 rounded-lg bg-primary text-inverse font-medium hover:opacity-90"
                    >
                      {saveZerodhaMut.isPending ? "Saving..." : "Save credentials"}
                    </button>
                  </form>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={connectZerodhaMut.isPending}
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
                        <RefreshCw
                          className={`w-3 h-3 ${syncZerodhaMut.isPending ? "animate-spin" : ""}`}
                        />
                        Sync Zerodha
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => disconnectZerodhaMut.mutate()}
                      className="px-2.5 py-1.5 rounded-lg text-destructive hover:bg-red-500/10"
                    >
                      Disconnect
                    </button>
                  </div>
                )}
              </InsetCard>
            </InsetWell>
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-medium">Email & Provider Connections</h2>
            <InsetWell className="space-y-0.5">
              {(connections?.providers ?? []).length === 0 ? (
                <div className="py-6 text-center text-xs text-secondary">
                  No provider connections configured.
                </div>
              ) : (
                connections!.providers.map((p) => (
                  <InsetCard
                    key={p.provider_key}
                    className="px-4 py-3 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-medium">{p.name || p.provider_key}</div>
                      <div className="text-[11px] text-subdued">
                        {p.connections?.length ?? 0} linked account(s)
                      </div>
                    </div>
                    {p.connections?.[0] && (
                      <button
                        type="button"
                        onClick={() => syncConnMut.mutate(p.connections![0].id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-container-inset hover:bg-container-inset-hover font-medium"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Sync now
                      </button>
                    )}
                  </InsetCard>
                ))
              )}
            </InsetWell>
          </Card>
        </div>
      )}

      {section === "rules" && (
        <div className="space-y-4">
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium">New Categorization Rule</h2>
              <button
                type="button"
                disabled={applyRulesMut.isPending}
                onClick={() => applyRulesMut.mutate()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-container shadow-border-xs hover:bg-container-hover disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {applyRulesMut.isPending ? "Applying..." : "Apply all rules"}
              </button>
            </div>

            <form onSubmit={handleRuleSubmit} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                required
                value={pattern}
                onChange={(e) => setPattern(e.target.value)}
                placeholder="Merchant contains (e.g. SWIGGY, UBER)..."
                className="flex-1 rounded-lg bg-surface border border-border-secondary px-3 py-2 text-xs"
              />
              <CategorySelect
                variant="field"
                value={ruleCategory}
                options={categories}
                onChange={setRuleCategory}
                className="min-w-[180px]"
              />
              <button
                type="submit"
                disabled={createRuleMut.isPending}
                className="px-4 py-2 rounded-lg bg-primary text-inverse text-xs font-medium hover:opacity-90"
              >
                Add rule
              </button>
            </form>
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-medium">Active Rules ({rules.length})</h2>
            <InsetWell className="space-y-0.5 max-h-96 overflow-y-auto">
              {rules.map((r) => (
                <InsetCard
                  key={r.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0 flex items-center gap-2">
                    <span className="font-mono text-[11px] bg-container-inset px-2 py-0.5 rounded">
                      {r.pattern}
                    </span>
                    <span className="text-subdued">→</span>
                    <Badge variant="neutral">{r.category}</Badge>
                    <span className="text-[11px] text-subdued">{r.hit_count} hits</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteRuleMut.mutate(r.id)}
                    className="p-1 text-subdued hover:text-destructive"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </InsetCard>
              ))}
            </InsetWell>
          </Card>
        </div>
      )}
    </div>
  );
}
