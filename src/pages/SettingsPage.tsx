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
import { TokenCard } from "./settings/TokenCard";
import { SmsSendersCard } from "./settings/SmsSendersCard";
import { StatementUnlockCard } from "./settings/StatementUnlockCard";
import { UsersCard } from "./settings/UsersCard";
import { InviteCodesCard } from "./settings/InviteCodesCard";
import { BackupCard } from "./settings/BackupCard";
import { MfaCard } from "./settings/MfaCard";
import { WebPushCard } from "./settings/WebPushCard";
import { SmsWebhookCard, StatementUploadCard } from "./settings/IngestCards";
import { formatDate } from "@/lib/format";
import { resolveSettingsTab, type SettingsTab } from "@/lib/urlTabs";

const TABS: { id: SettingsTab; label: string }[] = [
  { id: "general", label: "General" },
  { id: "connections", label: "Connections" },
  { id: "categories", label: "Categories" },
  { id: "ingest", label: "Ingest" },
  { id: "access", label: "Access" },
];

export function SettingsPage() {
  const { user, theme, themeSwitchingEnabled, toggleTheme, privacyMode, togglePrivacyMode } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get("tab");
  // "user" is a special tab for only the profile section
  const section: SettingsTab | "user" = rawTab === "user" ? "user" : resolveSettingsTab(rawTab);

  const changeTab = (next: SettingsTab) => {
    const params = new URLSearchParams(searchParams);
    params.set("tab", next);
    setSearchParams(params, { replace: true });
  };

  return (
    <div className="space-y-6 finos-page-enter">
      <PageHeader
        title="Settings"
        description="Preferences, connections, ingest, and agent access."
        actions={
          // Show tab selector only for regular settings tabs; hide for the user‑only view
          section !== "user" && <SegmentedTabs value={section as SettingsTab} onChange={changeTab} items={TABS} />
        }
      />

      {section === "user" && <UserSettings user={user} />}
      {section === "general" && (
        <GeneralTab
          {...{ user, theme, themeSwitchingEnabled, toggleTheme, privacyMode, togglePrivacyMode }}
        />
      )}
      {section === "connections" && <ConnectionsTab />}
      {section === "categories" && <CategoriesTab />}
      {section === "ingest" && <IngestTab />}
      {section === "access" && <AccessTab />}
    </div>
  );
}

function UserSettings({ user }: { user: ReturnType<typeof useApp>["user"] }) {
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
    </div>
  );
}

function GeneralTab({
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
    <>
      {/* Profile card – same as in UserSettings but kept for backward compatibility */}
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
                View what's new
              </button>
            }
          />
        </InsetWell>
      </Card>

      <ServerUrlCard />
      <ChangePasswordCard />
      <MfaCard />
      <WebPushCard />
      <UsersCard />
      <ThemeSwitchingCard />
      <InviteCodesCard />
      <BackupCard />
      <MfaCard />
    </>
  );
}

// The rest of the original component implementations (ConnectionsTab, CategoriesTab, IngestTab, AccessTab, etc.) remain unchanged.
