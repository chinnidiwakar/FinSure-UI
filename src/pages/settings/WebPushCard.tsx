import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, BellOff, Send, Trash2 } from "lucide-react";
import { finosApi } from "@/api/client";
import { Card, InsetCard, InsetWell } from "@/components/ds/Card";
import { Badge } from "@/components/ds/Badge";
import { Switch } from "@/components/ds/Field";
import { useToast } from "@/components/ds/Toast";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function WebPushCard() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [notifyBills, setNotifyBills] = useState(true);
  const [notifyLargeTxns, setNotifyLargeTxns] = useState(true);
  const [notifyPriceChanges, setNotifyPriceChanges] = useState(true);
  const [busy, setBusy] = useState(false);

  const supported =
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window;

  const { data: config } = useQuery({
    queryKey: ["web-push", "config"],
    queryFn: finosApi.webPushConfig,
  });

  const { data: subs = [] } = useQuery({
    queryKey: ["web-push", "subscriptions"],
    queryFn: finosApi.webPushSubscriptions,
  });

  const unsubMut = useMutation({
    mutationFn: (id: string) => finosApi.webPushUnsubscribe(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["web-push"] });
      toast("Device unsubscribed", "success");
    },
    onError: (e: Error) => toast(e.message || "Could not remove device", "error"),
  });

  const testMut = useMutation({
    mutationFn: finosApi.webPushTest,
    onSuccess: (res) => {
      if (res.sent > 0) {
        toast(`Test notification sent (${res.sent})`, "success");
      } else if (res.reason === "vapid_not_configured") {
        toast("Server VAPID keys not configured yet", "info");
      } else if (res.reason === "pywebpush_not_installed") {
        toast("Install pywebpush on the FinOS server to dispatch pushes", "info");
      } else {
        toast("No active subscriptions to notify", "info");
      }
    },
    onError: (e: Error) => toast(e.message || "Test push failed", "error"),
  });

  const enableBrowserPush = async () => {
    if (!supported) {
      toast("Web Push is not supported in this browser", "error");
      return;
    }
    if (!config?.vapid_public_key) {
      toast("Configure VAPID_PUBLIC_KEY & VAPID_PRIVATE_KEY on FinOS first", "info");
      return;
    }
    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        toast("Notification permission denied", "error");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(config.vapid_public_key) as BufferSource,
      });
      const json = sub.toJSON();
      if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
        throw new Error("Incomplete push subscription keys");
      }
      await finosApi.webPushSubscribe({
        endpoint: json.endpoint,
        keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
        notify_bills: notifyBills,
        notify_large_txns: notifyLargeTxns,
        notify_price_changes: notifyPriceChanges,
      });
      qc.invalidateQueries({ queryKey: ["web-push"] });
      toast("Web Push enabled for this browser", "success");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not enable push notifications", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="p-5 space-y-4 md:col-span-2">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-container-inset border border-divider flex items-center justify-center shrink-0">
            {subs.length > 0 ? <Bell className="w-4 h-4 text-primary" /> : <BellOff className="w-4 h-4 text-secondary" />}
          </div>
          <div>
            <h2 className="text-sm font-semibold tracking-[-0.01em] text-primary">
              Web Push Notifications
            </h2>
            <p className="text-mini text-subdued">
              Receive bill reminders, large transaction alerts, and subscription price hikes in your browser.
            </p>
          </div>
        </div>
        <Badge variant={config?.enabled ? (subs.length > 0 ? "success" : "neutral") : "warning"}>
          {config?.enabled ? `${subs.length} device${subs.length === 1 ? "" : "s"}` : "VAPID unset"}
        </Badge>
      </div>

      <InsetWell className="space-y-0.5">
        <InsetCard className="px-3.5 py-2.5 flex items-center justify-between text-xs">
          <div>
            <div className="font-medium text-primary">Bill due reminders</div>
            <div className="text-mini text-subdued">Upcoming and overdue credit card or utility bills</div>
          </div>
          <Switch checked={notifyBills} onChange={setNotifyBills} label="Bill reminders" />
        </InsetCard>
        <InsetCard className="px-3.5 py-2.5 flex items-center justify-between text-xs">
          <div>
            <div className="font-medium text-primary">Large transactions</div>
            <div className="text-mini text-subdued">Instant alert for high-value debits</div>
          </div>
          <Switch checked={notifyLargeTxns} onChange={setNotifyLargeTxns} label="Large transactions" />
        </InsetCard>
        <InsetCard className="px-3.5 py-2.5 flex items-center justify-between text-xs">
          <div>
            <div className="font-medium text-primary">Recurring price changes</div>
            <div className="text-mini text-subdued">When a subscription or bill increases</div>
          </div>
          <Switch checked={notifyPriceChanges} onChange={setNotifyPriceChanges} label="Price changes" />
        </InsetCard>
      </InsetWell>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void enableBrowserPush()}
          disabled={busy || !supported}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-primary text-inverse hover:opacity-90 disabled:opacity-50"
        >
          <Bell className="w-3.5 h-3.5" />
          {busy ? "Subscribing…" : "Enable on this browser"}
        </button>
        {subs.length > 0 && (
          <button
            type="button"
            onClick={() => testMut.mutate()}
            disabled={testMut.isPending}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-border-subdued bg-container hover:bg-container-hover text-primary"
          >
            <Send className="w-3.5 h-3.5" />
            Send test
          </button>
        )}
      </div>

      {subs.length > 0 && (
        <div className="space-y-1.5 pt-1">
          <p className="text-micro uppercase tracking-[0.08em] text-subdued">Active browsers</p>
          {subs.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-container-inset border border-divider text-xs"
            >
              <span className="truncate text-secondary">{s.user_agent || s.endpoint}</span>
              <button
                type="button"
                onClick={() => unsubMut.mutate(s.id)}
                className="p-1 text-subdued hover:text-destructive transition-colors shrink-0"
                title="Unsubscribe device"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
