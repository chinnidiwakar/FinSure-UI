import type { ReactElement, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { DashboardLoadError } from "./DashboardPage";

describe("DashboardLoadError", () => {
  it("renders an accessible retry action after a summary failure", () => {
    const html = renderToStaticMarkup(<DashboardLoadError onRetry={vi.fn()} />);
    expect(html).toContain('role="alert"');
    expect(html).toContain("Dashboard data could not be loaded");
    expect(html).toContain('aria-label="Try again"');
  });

  it("calls the supplied refetch action when retry is clicked", () => {
    const onRetry = vi.fn();
    const element = DashboardLoadError({ onRetry }) as ReactElement<{ children: ReactNode }>;
    const button = (element.props.children as ReactElement[])[1];

    button.props.onClick?.();

    expect(onRetry).toHaveBeenCalledOnce();
  });
});
