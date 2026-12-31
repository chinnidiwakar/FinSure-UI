import { useState } from "react";
import type { HoldingRead } from "@/api/types";
import { Label, Input, Select } from "@/components/ds/Field";
import { Button } from "@/components/ds/Button";
import { BankSelect } from "@/components/ds/BankSelect";
import {
  ACCOUNT_TYPES,
  CURRENCY_OPTIONS,
  LIABILITY_TYPES,
  GOLD_FORMS,
  GOLD_PLATFORMS,
  GOLD_PURITIES,
  emptyFormData,
  formDataToHolding,
  holdingToFormData,
  type HoldingFormData,
  type HoldingPayload,
} from "./holdingModel";

const BANK_TYPES = new Set(["savings_account", "current_account"]);
const RETIREMENT_TYPES = new Set(["ppf", "nps"]);
const INSTITUTION_TYPES = new Set([
  "savings_account",
  "current_account",
  "fd",
  "credit_card",
  "wallet",
  "ppf",
  "nps",
]);

export function HoldingForm({
  initial,
  lockedType,
  editMode = false,
  onSubmit,
  onCancel,
  submitLabel,
}: {
  initial?: HoldingRead;
  lockedType?: string;
  editMode?: boolean;
  onSubmit: (payload: HoldingPayload) => Promise<void> | void;
  onCancel: () => void;
  submitLabel?: string;
}) {
  const [form, setForm] = useState<HoldingFormData>(
    initial ? holdingToFormData(initial) : emptyFormData(lockedType ?? "savings_account")
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (key: keyof HoldingFormData) => (value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  const type = form.holding_type;
  const isCC = type === "credit_card";
  const isBank = BANK_TYPES.has(type);
  const isRetirement = RETIREMENT_TYPES.has(type);
  const isGold = type === "gold";
  const isFD = type === "fd";
  const isNps = type === "nps";
  const isPPF = type === "ppf";
  const isLiveManual = ["stock", "etf", "mutual_fund", "crypto"].includes(type);
  const showInstitution = INSTITUTION_TYPES.has(type);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!form.nickname.trim()) {
      setError("Nickname is required.");
      return;
    }
    setLoading(true);
    try {
      await onSubmit(formDataToHolding(form));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {!editMode && !lockedType && (
        <div className="space-y-1.5">
          <Label>Type</Label>
          <Select
            value={form.holding_type}
            onChange={(e) => {
              const next = e.target.value;
              setForm((f) => ({
                ...f,
                holding_type: next,
                is_asset: !LIABILITY_TYPES.has(next),
              }));
            }}
          >
            {ACCOUNT_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </Select>
        </div>
      )}

      <div className="space-y-1.5">
        <Label>Nickname</Label>
        <Input
          required
          value={form.nickname}
          onChange={(e) => set("nickname")(e.target.value)}
          placeholder={
            isCC
              ? "e.g. Axis Select CC"
              : isGold
                ? "e.g. Gold coins, SGB"
                : "e.g. HDFC Salary Account"
          }
        />
      </div>

      <div className="space-y-1.5">
        <Label>Currency</Label>
        <Select value={form.currency} onChange={(e) => set("currency")(e.target.value)}>
          {CURRENCY_OPTIONS.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </Select>
      </div>

      {showInstitution && (
        <div className="space-y-1.5">
          <Label>{isRetirement ? "Bank / POP (optional)" : "Bank / Institution"}</Label>
          <BankSelect value={form.institution} onChange={set("institution")} />
        </div>
      )}

      {isBank && (
        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-divider">
          <div className="space-y-1.5 col-span-2">
            <Label>Account number</Label>
            <Input
              value={form.account_number}
              onChange={(e) => set("account_number")(e.target.value.replace(/\D/g, ""))}
              placeholder="e.g. 918010061390129"
            />
          </div>
          <div className="space-y-1.5 col-span-2">
            <Label>IFSC code</Label>
            <Input
              value={form.ifsc_code}
              maxLength={11}
              onChange={(e) => set("ifsc_code")(e.target.value.toUpperCase())}
              placeholder="e.g. UTIB0000131"
            />
          </div>
        </div>
      )}

      {isRetirement && (
        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-divider">
          <div className={`space-y-1.5 ${isNps ? "" : "col-span-2"}`}>
            <Label>{isNps ? "PRAN (optional)" : "PPF account number (optional)"}</Label>
            <Input
              value={form.account_number}
              maxLength={isNps ? 12 : undefined}
              onChange={(e) => set("account_number")(e.target.value.replace(/\s/g, ""))}
              placeholder={isNps ? "e.g. 110034567890" : "e.g. 1234567890123"}
            />
          </div>
          {isNps && (
            <div className="space-y-1.5">
              <Label>Tier</Label>
              <Select value={form.tier || "Tier I"} onChange={(e) => set("tier")(e.target.value)}>
                <option value="Tier I">Tier I</option>
                <option value="Tier II">Tier II</option>
              </Select>
            </div>
          )}
          {isNps && (
            <>
              <div className="space-y-1.5">
                <Label>Scheme code (npsnav.in)</Label>
                <Input
                  value={form.scheme_code}
                  onChange={(e) => set("scheme_code")(e.target.value.toUpperCase())}
                  placeholder="e.g. SM008018"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Units</Label>
                <Input
                  type="number"
                  min={0}
                  step="0.0001"
                  value={form.units}
                  onChange={(e) => set("units")(e.target.value)}
                  placeholder="e.g. 1848.5924"
                />
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label>Total invested / contribution (₹, optional)</Label>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.invested_value}
                  onChange={(e) => set("invested_value")(e.target.value)}
                  placeholder="e.g. 75000"
                />
              </div>
            </>
          )}
          {isPPF && (
            <div className="space-y-1.5 col-span-2">
              <Label>Opening date (optional)</Label>
              <Input
                type="date"
                value={form.opening_date}
                onChange={(e) => set("opening_date")(e.target.value)}
              />
            </div>
          )}
        </div>
      )}

      {isCC && (
        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-divider">
          <div className="space-y-1.5">
            <Label>Last 4 digits</Label>
            <Input
              maxLength={4}
              value={form.last4}
              onChange={(e) => set("last4")(e.target.value.replace(/\D/g, ""))}
              placeholder="e.g. 1689"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Credit limit (₹)</Label>
            <Input
              type="number"
              value={form.credit_limit}
              onChange={(e) => set("credit_limit")(e.target.value)}
              placeholder="e.g. 725000"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Statement day</Label>
            <Input
              type="number"
              min={1}
              max={31}
              value={form.statement_day}
              onChange={(e) => set("statement_day")(e.target.value)}
              placeholder="e.g. 3"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Due (days after statement)</Label>
            <Input
              type="number"
              min={1}
              max={60}
              value={form.due_days}
              onChange={(e) => set("due_days")(e.target.value)}
              placeholder="e.g. 20"
            />
          </div>
        </div>
      )}

      {isLiveManual && (
        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-divider">
          {type === "mutual_fund" ? (
            <div className="space-y-1.5 col-span-2">
              <Label>Scheme code</Label>
              <Input
                value={form.scheme_code}
                onChange={(e) => set("scheme_code")(e.target.value)}
                placeholder="e.g. 120503"
              />
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label>{type === "crypto" ? "Symbol" : "Trading symbol"}</Label>
              <Input
                value={form.trading_symbol}
                onChange={(e) => set("trading_symbol")(e.target.value)}
                placeholder={type === "crypto" ? "e.g. BTC" : "e.g. RELIANCE"}
              />
            </div>
          )}
          <div className="space-y-1.5">
            <Label>Quantity</Label>
            <Input
              type="number"
              step="any"
              value={form.quantity}
              onChange={(e) => set("quantity")(e.target.value)}
              placeholder="e.g. 10"
            />
          </div>
          <p className="col-span-2 text-xs text-secondary">
            Manual rows with quantity are live-priced unless a connector already owns them.
          </p>
        </div>
      )}

      {type === "wallet" && (
        <div className="space-y-1.5 pt-2 border-t border-divider">
          <Label>Card last 4 digits (optional)</Label>
          <Input
            maxLength={4}
            value={form.last4}
            onChange={(e) => set("last4")(e.target.value.replace(/\D/g, ""))}
            placeholder="e.g. 1440"
          />
        </div>
      )}

      {isFD && (
        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-divider">
          <div className="space-y-1.5 col-span-2">
            <Label>FD account / receipt number (optional)</Label>
            <Input
              value={form.account_number}
              onChange={(e) => set("account_number")(e.target.value)}
              placeholder="e.g. FD0012345678"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Principal amount (₹)</Label>
            <Input
              type="number"
              step="0.01"
              value={form.principal_amount}
              onChange={(e) => set("principal_amount")(e.target.value)}
              placeholder="e.g. 100000"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Interest rate (% p.a.)</Label>
            <Input
              type="number"
              step="0.01"
              value={form.interest_rate}
              onChange={(e) => set("interest_rate")(e.target.value)}
              placeholder="e.g. 7.1"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Start date</Label>
            <Input
              type="date"
              value={form.start_date}
              onChange={(e) => set("start_date")(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Maturity date</Label>
            <Input
              type="date"
              value={form.maturity_date}
              onChange={(e) => set("maturity_date")(e.target.value)}
            />
          </div>
        </div>
      )}

      {isGold && (
        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-divider">
          <div className="space-y-1.5">
            <Label>Metal</Label>
            <Select value={form.metal || "gold"} onChange={(e) => set("metal")(e.target.value)}>
              <option value="gold">Gold</option>
              <option value="silver">Silver</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Platform / Brand</Label>
            <Select value={form.platform} onChange={(e) => set("platform")(e.target.value)}>
              <option value="">Select platform</option>
              {GOLD_PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Quantity (grams)</Label>
            <Input
              type="number"
              step="0.0001"
              value={form.quantity_grams}
              onChange={(e) => set("quantity_grams")(e.target.value)}
              placeholder="e.g. 5.1234"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Invested (₹, optional)</Label>
            <Input
              type="number"
              step="0.01"
              value={form.invested_value}
              onChange={(e) => set("invested_value")(e.target.value)}
              placeholder="e.g. 5000"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Purity</Label>
            <Select value={form.purity} onChange={(e) => set("purity")(e.target.value)}>
              <option value="">Select purity</option>
              {GOLD_PURITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Form</Label>
            <Select value={form.form_type} onChange={(e) => set("form_type")(e.target.value)}>
              <option value="">Select form</option>
              {GOLD_FORMS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </Select>
          </div>
          {!editMode && (
            <div className="space-y-1.5 col-span-2">
              <Label>Purchase date (optional)</Label>
              <Input
                type="date"
                value={form.purchase_date}
                onChange={(e) => set("purchase_date")(e.target.value)}
              />
            </div>
          )}
        </div>
      )}

      {error && <p className="text-xs text-destructive">{error}</p>}

      <div className="flex justify-end gap-2 pt-2">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={loading}>
          {loading
            ? "Saving..."
            : submitLabel ?? (editMode ? "Save changes" : "Add account")}
        </Button>
      </div>
    </form>
  );
}
