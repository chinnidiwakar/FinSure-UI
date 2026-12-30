import { useState } from "react";
import { AlertTriangle, ChevronDown, ChevronUp, X } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { finosApi } from "@/api/client";
import type { UnknownAccount } from "@/api/types";
import { Card } from "@/components/ds/Card";
import { Badge } from "@/components/ds/Badge";
import { BankBadge } from "@/components/ds/BankBadge";
import { useToast } from "@/components/ds/Toast";
import { AddHoldingButton } from "./HoldingActions";
import { formatCurrency, formatDate } from "@/lib/format";

function Row({ account }: { account: UnknownAccount }) {
  const [expanded, setExpanded] = useState(false);
  const qc = useQueryClient();
  const { toast } = useToast();

  const dismissMut = useMutation({
    mutationFn: () => finosApi.dismissUnknownAccount(account.bank, account.last4),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ingest", "unknown-accounts"] });
      toast("Dismissed", "success");
    },
    onError: (err: Error) => toast(err.message || "Could not dismiss", "error"),
  });

  const kindLabel =
    account.account_kind === "credit_card" ? "Credit Card" : "Savings Account";

  return (
    <div className="rounded-lg border border-border-subdued bg-container overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <BankBadge
            institution={account.institution}
            holdingType={account.account_kind === "credit_card" ? "credit_card" : "savings_account"}
          />
          <div className="min-w-0">
            <p className="text-sm font-medium truncate">
              {account.institution}
              <span className="text-secondary font-normal ml-1.5">…{account.last4}</span>
            </p>
            <p className="text-mini text-secondary truncate">
              {kindLabel} · {account.count} missed txn{account.count > 1 ? "s" : ""}
              {account.sample_amount && (
                <span className="ml-1" data-privacy>
                  (latest: {account.sample_direction === "debit" ? "−" : "+"}
                  {formatCurrency(account.sample_amount)})
                </span>
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-0.5 text-mini text-secondary hover:text-primary"
          >
            Why?
            {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
          <AddHoldingButton
            label="Add account"
            initialType={account.account_kind}
            initialNickname={account.suggested_nickname}
            initialInstitution={account.institution}
          />
          <button
            type="button"
            title="Dismiss — not a real account"
            onClick={() => dismissMut.mutate()}
            disabled={dismissMut.isPending}
            className="p-1 rounded-lg text-secondary hover:text-destructive hover:bg-destructive/10 disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {expanded && (
        <div className="px-3.5 pb-3 pt-2 border-t border-divider bg-container-inset space-y-2">
          {account.sample_subject && (
            <p className="text-xs">
              <span className="text-secondary font-medium">Subject: </span>
              {account.sample_subject}
            </p>
          )}
          {account.sample_sender && (
            <p className="text-xs text-secondary">
              From: <span className="font-mono">{account.sample_sender}</span>
            </p>
          )}
          {account.sample_raw_body ? (
            <pre className="text-mini bg-container border border-border-subdued rounded-md p-2 whitespace-pre-wrap break-words font-mono max-h-40 overflow-y-auto">
              {account.sample_raw_body}
            </pre>
          ) : (
            <p className="text-xs text-secondary italic">No message body stored.</p>
          )}
          <p className="text-mini text-secondary">
            Detected account digits <span className="font-mono">…{account.last4}</span> but
            found no matching {kindLabel.toLowerCase()} in your holdings. Last seen{" "}
            {formatDate(account.last_seen)}.
          </p>
        </div>
      )}
    </div>
  );
}

export function SuggestedAccountsCard() {
  const { data: accounts = [] } = useQuery({
    queryKey: ["ingest", "unknown-accounts"],
    queryFn: finosApi.unknownAccounts,
  });

  if (accounts.length === 0) return null;

  return (
    <Card className="p-5 sm:p-6 border-info/30 bg-info/5 space-y-3">
      <div className="flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-info" />
        <h2 className="text-sm font-medium text-info">Transactions from untracked accounts</h2>
        <Badge variant="info" className="ml-auto">
          {accounts.length} account{accounts.length > 1 ? "s" : ""} detected
        </Badge>
      </div>
      <p className="text-xs text-secondary">
        SMS or email alerts referenced these account numbers, but they aren&apos;t in your
        holdings yet. Add them, or dismiss if it&apos;s a false positive.
      </p>
      <div className="space-y-2">
        {accounts.map((a) => (
          <Row key={`${a.bank}-${a.last4}`} account={a} />
        ))}
      </div>
    </Card>
  );
}
