import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { finosApi } from "@/api/client";
import { Card } from "@/components/ds/Card";
import { EmptyState } from "@/components/ds/EmptyState";

export function McpConnectPage() {
  const [searchParams] = useSearchParams();
  const requestId = searchParams.get("request_id");

  const [state, setState] = useState<"loading" | "ready" | "deciding" | "error">("loading");
  const [clientName, setClientName] = useState("An MCP client");
  const [scopes, setScopes] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!requestId) {
      setError("Missing connection request. Ask your MCP client to reconnect.");
      setState("error");
      return;
    }
    finosApi
      .mcpPendingAuthorization(requestId)
      .then((res) => {
        setClientName(res.client_name);
        setScopes(res.scopes);
        setState("ready");
      })
      .catch(() => {
        setError("This connection request has expired. Ask your client to reconnect.");
        setState("error");
      });
  }, [requestId]);

  const decide = async (action: "approve" | "deny") => {
    if (!requestId) return;
    setState("deciding");
    try {
      const { redirect_uri } =
        action === "approve"
          ? await finosApi.mcpApproveAuthorization(requestId)
          : await finosApi.mcpDenyAuthorization(requestId);
      if (!/^https?:\/\//i.test(redirect_uri)) {
        throw new Error("Invalid redirect URI");
      }
      window.location.href = redirect_uri;
    } catch {
      setError("Something went wrong. Ask your client to reconnect.");
      setState("error");
    }
  };

  return (
    <div className="mx-auto max-w-md py-10 finos-page-enter">
      <Card className="p-8 text-center space-y-4">
        <div className="flex flex-col items-center gap-2">
          <ShieldCheck className="w-9 h-9 text-success" />
          <h1 className="text-lg font-medium">Connect to FinSure</h1>
        </div>

        {state === "loading" && (
          <p className="text-sm text-secondary">Loading…</p>
        )}

        {state === "error" && (
          <EmptyState title="Connection unavailable" description={error ?? ""} />
        )}

        {(state === "ready" || state === "deciding") && (
          <>
            <p className="text-sm text-secondary">
              <span className="font-medium text-primary">{clientName}</span> wants
              read-only access to your FinSure data:
            </p>
            <ul className="text-sm text-secondary list-disc list-inside text-left mx-auto w-fit space-y-1">
              {scopes.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
            <div className="flex justify-center gap-3 pt-2">
              <button
                type="button"
                disabled={state === "deciding"}
                onClick={() => decide("deny")}
                className="px-4 py-2 rounded-lg text-xs font-medium bg-container-inset hover:bg-container-inset-hover disabled:opacity-50"
              >
                Deny
              </button>
              <button
                type="button"
                disabled={state === "deciding"}
                onClick={() => decide("approve")}
                className="px-4 py-2 rounded-lg text-xs font-medium bg-primary text-inverse hover:opacity-90 disabled:opacity-50"
              >
                {state === "deciding" ? "Connecting…" : "Approve"}
              </button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
