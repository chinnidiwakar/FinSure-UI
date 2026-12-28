import { describe, expect, it } from "vitest";
import {
  filterCommands,
  isEditableTarget,
  settingsEntriesAsCommands,
  type CommandEntry,
} from "./commandSearch";

const entries: CommandEntry[] = [
  {
    id: "page-transactions",
    title: "Transactions",
    subtitle: "Open Transactions",
    group: "Pages",
    keywords: ["ledger"],
    to: "/transactions",
  },
  ...settingsEntriesAsCommands(),
  {
    id: "action-privacy",
    title: "Toggle privacy mode",
    subtitle: "Blur monetary values",
    group: "Actions",
    keywords: ["privacy", "blur"],
    actionId: "toggle-privacy",
  },
];

describe("commandSearch", () => {
  it("returns everything for an empty query and filters settings topics", () => {
    expect(filterCommands(entries, "   ")).toHaveLength(entries.length);
    const privacy = filterCommands(entries, "privacy");
    expect(privacy.some((e) => e.title === "Appearance & Privacy")).toBe(true);
    expect(privacy.some((e) => e.title === "Toggle privacy mode")).toBe(true);
  });

  it("matches multi-token queries across title/subtitle/keywords", () => {
    const results = filterCommands(entries, "sms token");
    expect(results.some((e) => e.id === "settings-sms-webhook")).toBe(true);
  });

  it("ranks exact/title-prefix matches above keyword-only matches", () => {
    const results = filterCommands(entries, "transactions");
    expect(results[0].id).toBe("page-transactions");
    expect(filterCommands(entries, "zzzz")).toEqual([]);
  });

  it("detects editable targets for the / shortcut", () => {
    expect(isEditableTarget({ tagName: "INPUT" })).toBe(true);
    expect(isEditableTarget({ tagName: "textarea" })).toBe(true);
    expect(isEditableTarget({ tagName: "select" })).toBe(true);
    expect(isEditableTarget({ tagName: "div", isContentEditable: true })).toBe(true);
    expect(isEditableTarget({ tagName: "BUTTON" })).toBe(false);
    expect(isEditableTarget(null)).toBe(false);
  });
});
