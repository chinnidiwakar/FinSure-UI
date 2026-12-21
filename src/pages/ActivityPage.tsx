import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Mail,
  MessageSquare,
  RefreshCw,
} from "lucide-react";
import { finosApi } from "@/api/client";
import type { IngestEvent, UnsupportedSender } from "@/api/types";
import { Card } from "@/components/ds/Card";
import { Badge } from "@/components/ds/Badge";
import { ScrollHint } from "@/components/ds/EmptyState";
import { PageHeader } from "@/components/ds/PageHeader";
import { ReconcileButton } from "@/components/holdings/HoldingActions";
import { cn } from "@/lib/cn";

function fmtTs(ts: string | null) {
  if (!ts) return "—";
  try {
    const d = new Date(ts.endsWith("Z") || ts.includes("+") ? ts : `${ts}Z`);
    return d.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  } catch {
    return ts;
  }
}

const CLASSIFICATION_LABEL: Record<string, string> = {
  unrouted: "Build parser",
  parser_drift: "Format changed",
  noise: "Noise",
};

const STATUS_TONE: Record<string, "success" | "destructive" | "warning" | "neutral"> = {
  parsed: "success",
  ok: "success",
  skipped: "warning",
  unresolved_account: "warning",
  error: "destructive",
  duplicate: "neutral",
};

function UnsupportedCard({ items }: { items: UnsupportedSender[] }) {
  if (items.length === 0) return null;
  const candidates = items.filter((s) => s.parser_candidate);
  return (
    <Card className="p-5 sm:p-6 border-warning/30 bg-warning/5 space-y-3">
      <div className="flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-warning" />
        <h2 className="text-sm font-medium text-warning">Needs attention</h2>
        <Badge variant="warning" className="ml-auto">
          {candidates.length > 0
            ? `${candidates.length} parser gap${candidates.length > 1 ? "s" : ""}`
            : `${items.length} unsupported sender${items.length > 1 ? "s" : ""}`}
        </Badge>
      </div>
      <p className="text-xs text-secondary">
        Rows with a <strong>Build parser</strong> or <strong>Format changed</strong> badge
        have enough transaction-signal failures to act on.
      </p>
      <ScrollHint />
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="text-micro uppercase tracking-[0.08em] text-secondary border-b border-divider">
              <th className="pb-1.5 pr-3 font-medium">Channel</th>
              <th className="pb-1.5 pr-3 font-medium">Sender</th>
              <th className="pb-1.5 pr-3 font-medium text-right">Txn signal</th>
              <th className="pb-1.5 pr-3 font-medium text-right">Count</th>
              <th className="pb-1.5 font-medium">Last seen</th>
            </tr>
          </thead>
          <tbody>
            {items.map((s, i) => (
              <tr
                key={`${s.channel}-${s.sender}-${i}`}
                className={cn(
                  "border-b border-divider last:border-0 align-top",
                  !s.parser_candidate && "opacity-50"
                )}
              >
                <td className="py-2 pr-3 text-xs capitalize whitespace-nowrap">
                  {s.channel}
                </td>
                <td className="py-2 pr-3 text-xs font-mono break-all">
                  {s.sender}
                  {s.parser_candidate && (
                    <span className="ml-2 inline-block px-1.5 py-0.5 rounded-md bg-warning/15 text-warning text-micro font-semibold">
                      {CLASSIFICATION_LABEL[s.classification] ?? s.classification}
                    </span>
                  )}
                </td>
                <td className="py-2 pr-3 text-xs tabular-nums text-right text-secondary">
                  {s.txn_signal ?? "—"}
                </td>
                <td className="py-2 pr-3 text-xs tabular-nums text-right font-medium">
                  {s.count}
                </td>
                <td className="py-2 text-xs text-secondary whitespace-nowrap">
                  {fmtTs(s.last_seen)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function ActivityRow({ event }: { event: IngestEvent }) {
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  const retryMut = useMutation({
    mutationFn: () => finosApi.retryIngestEvent(event.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ingest"] }),
  });
  const isFailure = ["skipped", "unresolved_account", "error"].includes(event.status);
  const Icon = event.channel === "email" ? Mail : MessageSquare;

  return (
    <>
      <tr
        className={cn(
          "border-b border-divider last:border-0 align-top cursor-pointer hover:bg-container-hover",
          isFailure && "bg-destructive/[0.03]"
        )}
        onClick={() => setOpen((o) => !o)}
      >
        <td className="py-2 pr-3 text-xs text-secondary whitespace-nowrap">
          {fmtTs(event.received_at)}
        </td>
        <td className="py-2 pr-3 text-xs capitalize whitespace-nowrap">
          <Icon className="w-3.5 h-3.5 inline-block mr-1" />
          {event.channel}
        </td>
        <td className="py-2 pr-3 text-xs font-mono break-all max-w-[180px] truncate">
          {event.sender ?? "—"}
        </td>
        <td className="py-2 pr-3 text-xs text-secondary max-w-[220px] truncate">
          {event.subject ?? event.error ?? event.bank ?? "—"}
        </td>
        <td className="py-2 pr-3">
          <Badge variant={STATUS_TONE[event.status] ?? "neutral"}>{event.status}</Badge>
        </td>
        <td className="py-2 text-secondary">
          {open ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </td>
      </tr>
      {open && (
        <tr className="border-b border-divider last:border-0 bg-container-inset">
          <td colSpan={6} className="px-3 py-3 space-y-2">
            {event.error && (
              <p className="text-xs text-destructive">Error: {event.error}</p>
            )}
            {event.raw_body ? (
              <pre className="text-mini bg-container border border-border-subdued rounded-lg p-2.5 whitespace-pre-wrap break-words font-mono max-h-56 overflow-y-auto">
                {event.raw_body}
              </pre>
            ) : (
              <p className="text-xs text-secondary italic">No raw message body stored.</p>
            )}
            {event.txn_id && (
              <Link
                to={`/transactions?txn_id=${encodeURIComponent(event.txn_id)}`}
                className="text-xs text-info hover:underline mr-3"
              >
                View linked transaction →
              </Link>
            )}
            {isFailure && (
              <button
                type="button"
                disabled={retryMut.isPending}
                onClick={() => retryMut.mutate()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-container shadow-border-xs text-xs font-medium hover:bg-container-hover disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${retryMut.isPending ? "animate-spin" : ""}`} />
                {retryMut.isPending ? "Retrying…" : "Retry ingest"}
              </button>
            )}
          </td>
        </tr>
      )}
    </>
  );
}

export function ActivityPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const channel = searchParams.get("channel") ?? undefined;
  const failuresOnly = searchParams.get("failures_only") === "true";

  const { data: events = [], isLoading } = useQuery({
    queryKey: ["ingest", "activity", channel, failuresOnly],
    queryFn: () =>
      finosApi.ingestActivity({ channel, failures_only: failuresOnly, limit: 200 }),
  });

  const { data: unsupported = [] } = useQuery({
    queryKey: ["ingest", "unsupported"],
    queryFn: finosApi.unsupportedSenders,
  });

  const smsCt = useMemo(() => events.filter((e) => e.channel === "sms").length, [events]);
  const emailCt = useMemo(() => events.filter((e) => e.channel === "email").length, [events]);
  const failCt = useMemo(
    () => events.filter((e) => ["skipped", "unresolved_account", "error"].includes(e.status)).length,
    [events]
  );

  const setFilter = (next: { channel?: string; failures_only?: boolean }) => {
    const params = new URLSearchParams();
    if (next.channel) params.set("channel", next.channel);
    if (next.failures_only) params.set("failures_only", "true");
    setSearchParams(params);
  };

  const filters = [
    { label: "All", active: !channel && !failuresOnly, apply: () => setFilter({}) },
    { label: "SMS", active: channel === "sms", apply: () => setFilter({ channel: "sms" }) },
    { label: "Email", active: channel === "email", apply: () => setFilter({ channel: "email" }) },
    { label: "Failures", active: failuresOnly, apply: () => setFilter({ failures_only: true }) },
  ];

  return (
    <div className="max-w-4xl space-y-6 finos-page-enter">
      <PageHeader
        title={
          <span className="inline-flex items-center gap-2">
            <Activity className="w-5 h-5 text-accent" /> Ingest Activity
          </span>
        }
        description="Every SMS and email the system has read — parsed, failed, and skipped. Expand a row to see the raw message."
        actions={<ReconcileButton label="Retry failed" />}
      />

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Total events", value: events.length, count: failCt },
          { label: "SMS", value: smsCt },
          { label: "Email", value: emailCt },
        ].map(({ label, value, count }) => (
          <Card key={label} className="p-4">
            <div className="text-mini font-medium text-secondary">{label}</div>
            <div className="mt-1 text-figure leading-tight font-semibold tabular-nums">{value}</div>
            {count !== undefined && count > 0 && (
              <div className="text-micro text-destructive mt-0.5">{count} failed</div>
            )}
          </Card>
        ))}
      </div>

      <UnsupportedCard items={unsupported} />

      <Card className="p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-medium">Activity Feed</h2>
          <span className="ml-auto text-xs text-secondary">
            {failCt > 0 && (
              <span className="text-destructive mr-2">
                {failCt} failure{failCt > 1 ? "s" : ""}
              </span>
            )}
            {events.length} shown
          </span>
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {filters.map((f) => (
            <button
              key={f.label}
              type="button"
              onClick={f.apply}
              className={cn(
                "px-2.5 py-1 rounded-full text-xs font-medium transition-colors",
                f.active
                  ? "bg-primary text-inverse"
                  : "bg-container-inset text-secondary hover:text-primary"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-9 rounded-lg bg-container-inset finos-skeleton" />
            ))}
          </div>
        ) : events.length === 0 ? (
          <p className="py-6 text-center text-xs text-secondary">
            No activity yet — send an SMS or trigger an email sync.
          </p>
        ) : (
          <>
            <ScrollHint />
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-micro uppercase tracking-[0.08em] text-secondary border-b border-divider">
                    <th className="pb-1.5 pr-3 font-medium">Received</th>
                    <th className="pb-1.5 pr-3 font-medium">Channel</th>
                    <th className="pb-1.5 pr-3 font-medium">Sender</th>
                    <th className="pb-1.5 pr-3 font-medium">Detail</th>
                    <th className="pb-1.5 font-medium">Result</th>
                    <th className="w-6" />
                  </tr>
                </thead>
                <tbody>
                  {events.map((e) => (
                    <ActivityRow key={e.id} event={e} />
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
