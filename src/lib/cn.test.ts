import { describe, expect, it } from "vitest";
import { cn } from "./cn";

describe("cn", () => {
  it("keeps a custom font-size token when a text color is also applied", () => {
    // Regression: tailwind-merge treated `text-micro` as a color and dropped it
    // whenever `text-subdued` followed, making inactive nav labels larger.
    const merged = cn("text-micro leading-none", "font-medium text-subdued");
    expect(merged).toContain("text-micro");
    expect(merged).toContain("text-subdued");
  });

  it("still resolves real conflicts", () => {
    expect(cn("text-subdued", "text-primary")).toBe("text-primary");
    expect(cn("text-micro", "text-xs")).toBe("text-xs");
  });

  it("merges arbitrary and scale sizes in the same group", () => {
    expect(cn("text-[10px]", "text-mini")).toBe("text-mini");
  });
});
