import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { finosApi } from "@/api/client";
import { ToastProvider } from "@/components/ds/Toast";
import { bulkEditFields, confirmMerchantMatches } from "@/lib/transactionList";
import { TransactionsPage } from "./TransactionsPage";

// The category picker positions its portal with a browser-only layout effect.
vi.mock("@/components/ds/CategorySelect", () => ({ CategorySelect: () => null }));

afterEach(() => vi.unstubAllGlobals());

describe("transaction changes", () => {
  it("exports the complete filtered ledger, overriding the period with custom dates", () => {
    const filters = {
      txn_id: "entry", account_id: "account", search: "shop", txn_type: "standard",
      needs_review: "true", tag_id: "trip", merchant: "A & B", amount_min: "0",
      amount_max: "200.99", from_date: "2025-08-01", to_date: "2025-08-31",
    };
    const query = new URLSearchParams({ ...filters, category: "Food", period: "this_month" });
    const html = renderToStaticMarkup(
      <StaticRouter location={`/transactions?${query}`}>
        <QueryClientProvider client={new QueryClient()}>
          <ToastProvider><TransactionsPage /></ToastProvider>
        </QueryClientProvider>
      </StaticRouter>,
    );
    const href = html.match(/href="([^"]+\/transactions\/export[^"]*)"/)?.[1];
    const params = new URL(href!.replace(/&amp;/g, "&"), "https://example.test").searchParams;
    expect(Object.fromEntries(params)).toEqual({ ...filters, categories: "Food" });
  });

  it("distinguishes unchanged tags, replacement, and intentional clearing", () => {
    const fields = { category: "", notes: " Note ", merchant: "" };
    expect(bulkEditFields({ ...fields, tagIds: null })).toStrictEqual({ notes: "Note" });
    expect(bulkEditFields({ ...fields, tagIds: ["trip"] })).toStrictEqual({ notes: "Note", tag_ids: ["trip"] });
    expect(bulkEditFields({ ...fields, tagIds: [] })).toStrictEqual({ notes: "Note", tag_ids: [] });
  });

  it("only applies the selected history after confirmation", async () => {
    const fetch = vi.fn(async () => Response.json({ updated: 1 }));
    vi.stubGlobal("fetch", fetch);
    const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
    vi.stubGlobal("window", { confirm });
    const merchant = { id: "m1", canonical_name: "Cafe" };
    await confirmMerchantMatches(merchant, ["second"]);
    expect(fetch).not.toHaveBeenCalled();
    await confirmMerchantMatches(merchant, ["second"]);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/merchants\/m1\/apply$/),
      expect.objectContaining({ method: "POST", body: '{"ids":["second"]}' }),
    );
  });

  it("requests AI hints only when explicitly enabled", async () => {
    const fetch = vi.fn(async () => Response.json({}));
    vi.stubGlobal("fetch", fetch);
    const file = new File(["Date,Amount"], "statement.csv");
    await finosApi.previewCsvImport(file);
    await finosApi.previewCsvImport(file, true);
    expect(fetch).toHaveBeenNthCalledWith(1, expect.stringMatching(/\/imports\/preview$/), expect.anything());
    expect(fetch).toHaveBeenNthCalledWith(2, expect.stringMatching(/\/imports\/preview\?use_ai=true$/), expect.anything());
  });
});
