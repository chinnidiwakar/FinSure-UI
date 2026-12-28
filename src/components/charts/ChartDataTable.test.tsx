import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ChartDataTable } from "./ChartDataTable";

describe("ChartDataTable", () => {
  it("renders an accessible disclosure with formatted rows", () => {
    const html = renderToStaticMarkup(
      <ChartDataTable
        title="Net worth values"
        rows={[
          { date: "2026-12-01", value: "100" },
          { date: "2026-12-02", value: "125" },
        ]}
        columns={[
          { key: "date", label: "Date", render: (row) => row.date },
          {
            key: "value",
            label: "Value",
            align: "right",
            render: (row) => <span data-privacy>{row.value}</span>,
          },
        ]}
      />,
    );
    expect(html).toContain("<details");
    expect(html).toContain("Net worth values");
    expect(html).toContain("2 rows");
    expect(html).toContain("2026-12-02");
    expect(html).toContain("text-right");
    expect(html).toContain("data-privacy");
  });

  it("renders nothing when there are no rows", () => {
    const html = renderToStaticMarkup(
      <ChartDataTable rows={[]} columns={[{ key: "a", label: "A", render: () => "x" }]} />,
    );
    expect(html).toBe("");
  });
});
