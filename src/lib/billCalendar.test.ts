import { describe, expect, it } from "vitest";
import { addDaysISO, groupEventsByDate, monthMatrix, monthRange } from "./billCalendar";

describe("billCalendar helpers", () => {
  it("builds a Sunday-start month grid", () => {
    const cells = monthMatrix("2027-02");
    // 2027-02-01 is a Monday → one leading null.
    expect(cells[0]).toBeNull();
    expect(cells[1]).toBe("2027-02-01");
    expect(cells[28]).toBe("2027-02-28");
    expect(cells.length % 7).toBe(0);
  });

  it("returns month bounds and day arithmetic", () => {
    expect(monthRange("2027-02")).toEqual({ from: "2027-02-01", to: "2027-02-28" });
    expect(addDaysISO("2027-01-30", 3)).toBe("2027-02-02");
  });

  it("groups events by date with paychecks first", () => {
    const grouped = groupEventsByDate([
      { date: "2027-02-15", type: "bill", title: "B Electricity", amount: 100, status: "upcoming" },
      { date: "2027-02-15", type: "bill", title: "A Internet", amount: 50, status: "upcoming" },
      { date: "2027-02-15", type: "paycheck", title: "Salary", amount: 1000, status: "planned" },
      { date: "2027-02-01", type: "paycheck", title: "Salary", amount: 1000, status: "planned" },
    ]);
    expect(grouped["2027-02-15"].map((e) => e.title)).toEqual(["Salary", "A Internet", "B Electricity"]);
    expect(Object.keys(grouped).sort()).toEqual(["2027-02-01", "2027-02-15"]);
  });
});
