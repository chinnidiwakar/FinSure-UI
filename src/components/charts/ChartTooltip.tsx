import type { CSSProperties } from "react";

export const chartTooltipStyle: CSSProperties = {
  backgroundColor: "var(--color-container)",
  border: "1px solid var(--color-border-subdued)",
  borderRadius: 10,
  boxShadow: "var(--shadow-border-md)",
  fontSize: 12,
  color: "var(--color-text-primary)",
  padding: "8px 10px",
};

export const chartTooltipLabelStyle: CSSProperties = {
  color: "var(--color-text-secondary)",
  fontSize: 11,
  marginBottom: 4,
};

export const chartTooltipItemStyle: CSSProperties = {
  color: "var(--color-text-primary)",
  fontSize: 12,
  padding: 0,
};
