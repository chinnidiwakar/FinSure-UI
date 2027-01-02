import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { CategorySpend } from "@/api/types";
import { Card } from "@/components/ds/Card";
import { ChartDataTable } from "@/components/charts/ChartDataTable";
import { useMoney } from "@/context/AppContext";
import { categoryColor } from "@/lib/categories";
import { formatMonthKey, toNumber } from "@/lib/format";
import { cn } from "@/lib/cn";

export type SankeyNodeKind =
  | "income"
  | "expense"
  | "saved"
  | "deficit"
  | "other-income"
  | "other-spend";

export interface SankeyFlowNode {
  id: string;
  label: string;
  value: number;
  color: string;
  kind: SankeyNodeKind;
}

export interface SankeyFlowModel {
  left: SankeyFlowNode[];
  right: SankeyFlowNode[];
  totalFlow: number;
  totalIncome: number;
  totalSpend: number;
  saved: number;
  deficit: number;
}

const TOP_N = 5;
const STRUCTURAL_OTHER_COLOR = "var(--color-text-subdued)";
const SAVED_COLOR = "var(--color-success)";
const DEFICIT_COLOR = "var(--color-destructive)";
const CASH_FLOW_COLOR = "var(--color-success)";
const LINK_OPACITY = 0.1;

function aggregateCategories(categories: CategorySpend[]): { label: string; value: number }[] {
  const merged = new Map<string, { label: string; value: number }>();
  for (const row of categories ?? []) {
    const label = (row.category || "Uncategorized").trim() || "Uncategorized";
    const value = Math.max(0, toNumber(row.total));
    if (value <= 0) continue;
    const key = label.toLowerCase();
    const existing = merged.get(key);
    if (existing) existing.value += value;
    else merged.set(key, { label, value });
  }
  return [...merged.values()].sort(
    (a, b) => b.value - a.value || a.label.localeCompare(b.label)
  );
}

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "node";
}

function buildSideNodes(
  items: { label: string; value: number }[],
  total: number,
  opts: {
    idPrefix: string;
    kind: SankeyNodeKind;
    otherKind: SankeyNodeKind;
    otherLabel: string;
    fallbackLabel: string;
    fallbackColor: string;
  }
): SankeyFlowNode[] {
  if (total <= 0) return [];
  if (items.length === 0) {
    return [
      {
        id: `${opts.idPrefix}-total`,
        label: opts.fallbackLabel,
        value: total,
        color: opts.fallbackColor,
        kind: opts.kind,
      },
    ];
  }

  const top = items.slice(0, TOP_N);
  let topSum = top.reduce((sum, item) => sum + item.value, 0);
  let nodes: SankeyFlowNode[] = top.map((item, idx) => ({
    id: `${opts.idPrefix}-${idx}-${slugify(item.label)}`,
    label: item.label,
    value: item.value,
    color: categoryColor(item.label),
    kind: opts.kind,
  }));

  if (topSum > total) {
    const ratio = total / topSum;
    nodes = nodes.map((node) => ({ ...node, value: node.value * ratio }));
    topSum = total;
  }

  const residual = total - topSum;
  if (residual > 0.01) {
    nodes.push({
      id: `${opts.idPrefix}-other`,
      label: opts.otherLabel,
      value: residual,
      color: STRUCTURAL_OTHER_COLOR,
      kind: opts.otherKind,
    });
  }
  return nodes;
}

/**
 * Pure Sankey model builder: top 5 categories + explicit Other bucket on each
 * side, plus a Saved or From Savings balancing node so left and right always
 * carry the same total flow.
 */
export function buildSankeyFlow(
  incomeCategories: CategorySpend[],
  expenseCategories: CategorySpend[],
  totalIncome: number,
  totalSpend: number
): SankeyFlowModel {
  const incomeItems = aggregateCategories(incomeCategories);
  const expenseItems = aggregateCategories(expenseCategories);
  const reportedIncome = Math.max(0, toNumber(totalIncome));
  const reportedSpend = Math.max(0, toNumber(totalSpend));
  const incomeTotal =
    reportedIncome > 0 ? reportedIncome : incomeItems.reduce((sum, item) => sum + item.value, 0);
  const spendTotal =
    reportedSpend > 0 ? reportedSpend : expenseItems.reduce((sum, item) => sum + item.value, 0);
  const totalFlow = Math.max(incomeTotal, spendTotal);

  if (totalFlow <= 0) {
    return {
      left: [],
      right: [],
      totalFlow: 0,
      totalIncome: 0,
      totalSpend: 0,
      saved: 0,
      deficit: 0,
    };
  }

  const left = buildSideNodes(incomeItems, incomeTotal, {
    idPrefix: "in",
    kind: "income",
    otherKind: "other-income",
    otherLabel: "Other Income",
    fallbackLabel: "Income",
    fallbackColor: "var(--color-success)",
  });
  const right = buildSideNodes(expenseItems, spendTotal, {
    idPrefix: "out",
    kind: "expense",
    otherKind: "other-spend",
    otherLabel: "Other Spend",
    fallbackLabel: "Spending",
    fallbackColor: "var(--color-text-subdued)",
  });

  const saved = Math.max(0, incomeTotal - spendTotal);
  const deficit = Math.max(0, spendTotal - incomeTotal);
  if (saved > 0.01) {
    right.push({
      id: "out-saved",
      label: "Saved",
      value: saved,
      color: SAVED_COLOR,
      kind: "saved",
    });
  }
  if (deficit > 0.01) {
    left.push({
      id: "in-deficit",
      label: "From Savings",
      value: deficit,
      color: DEFICIT_COLOR,
      kind: "deficit",
    });
  }

  return {
    left,
    right,
    totalFlow,
    totalIncome: incomeTotal,
    totalSpend: spendTotal,
    saved,
    deficit,
  };
}

export interface SankeyGraphNode {
  id: string;
  label: string;
  value: number;
  color: string;
  kind: string;
  side: "left" | "center" | "right";
  x: number;
  y: number;
  h: number;
  labelRight: boolean;
}

export interface SankeyGraphLink {
  id: string;
  sourceId: string;
  targetId: string;
  value: number;
  x1: number;
  x2: number;
  y1: number;
  y2: number;
  width: number;
  sourceColor: string;
  targetColor: string;
}

export interface SankeyGraphLayout {
  width: number;
  height: number;
  barW: number;
  margin: number;
  nodes: SankeyGraphNode[];
  links: SankeyGraphLink[];
}

const SANKEY_MARGIN = 16;
const SANKEY_BAR_W = 15;
const SANKEY_NODE_PADDING = 20;
const SANKEY_MIN_HEIGHT = 320;

/**
 * Lays out the Sankey in sure's three-column d3-sankey idiom: source nodes on
 * the left, a single green Cash Flow spine in the middle, and outflows on the
 * right. Links are thin cubic strokes whose width matches the source bar.
 */
export function buildSankeyGraphLayout(
  model: SankeyFlowModel,
  width: number
): SankeyGraphLayout {
  const safeWidth = Math.max(width, 280);
  const maxNodes = Math.max(model.left.length, model.right.length, 1);
  const height = Math.max(SANKEY_MIN_HEIGHT, maxNodes * 44 + 32);
  const top = SANKEY_MARGIN;
  const bottom = height - SANKEY_MARGIN;
  const usableH = bottom - top;
  const totalGaps = Math.max(0, maxNodes - 1) * SANKEY_NODE_PADDING;
  const scale = Math.max(0, (usableH - totalGaps) / Math.max(model.totalFlow, 1));

  const leftX = SANKEY_MARGIN;
  const rightX = safeWidth - SANKEY_MARGIN - SANKEY_BAR_W;
  const centerX = safeWidth / 2 - SANKEY_BAR_W / 2;

  const stackSide = (
    sideNodes: SankeyFlowNode[],
    side: "left" | "right",
    x: number
  ): SankeyGraphNode[] => {
    if (sideNodes.length === 0) return [];
    const sideHeight =
      model.totalFlow * scale + Math.max(0, sideNodes.length - 1) * SANKEY_NODE_PADDING;
    let y = top + (usableH - sideHeight) / 2;
    return sideNodes.map((node) => {
      const h = Math.max(0, node.value * scale);
      const placed: SankeyGraphNode = {
        ...node,
        side,
        x,
        y,
        h,
        // Labels face the middle of the chart, like sure's sankeyLabelOnRight.
        labelRight: side === "left",
      };
      y += h + SANKEY_NODE_PADDING;
      return placed;
    });
  };

  const left = stackSide(model.left, "left", leftX);
  const right = stackSide(model.right, "right", rightX);
  const centerH = Math.max(0, model.totalFlow * scale);
  const centerY = top + (usableH - centerH) / 2;
  const centerNode: SankeyGraphNode = {
    id: "cash-flow-node",
    label: "Cash Flow",
    value: model.totalFlow,
    color: CASH_FLOW_COLOR,
    kind: "cashflow",
    side: "center",
    x: centerX,
    y: centerY,
    h: centerH,
    labelRight: centerX < safeWidth / 2,
  };

  const links: SankeyGraphLink[] = [];
  let poolY = centerY;
  for (const node of left) {
    links.push({
      id: `l-${node.id}`,
      sourceId: node.id,
      targetId: centerNode.id,
      value: node.value,
      x1: node.x + SANKEY_BAR_W,
      x2: centerNode.x,
      y1: node.y + node.h / 2,
      y2: poolY + node.h / 2,
      width: node.h,
      sourceColor: node.color,
      targetColor: centerNode.color,
    });
    poolY += node.h;
  }

  poolY = centerY;
  for (const node of right) {
    links.push({
      id: `r-${node.id}`,
      sourceId: centerNode.id,
      targetId: node.id,
      value: node.value,
      x1: centerNode.x + SANKEY_BAR_W,
      x2: node.x,
      y1: poolY + node.h / 2,
      y2: node.y + node.h / 2,
      width: node.h,
      sourceColor: centerNode.color,
      targetColor: node.color,
    });
    poolY += node.h;
  }

  return {
    width: safeWidth,
    height,
    barW: SANKEY_BAR_W,
    margin: SANKEY_MARGIN,
    nodes: [...left, centerNode, ...right],
    links,
  };
}

function nodeShapePath(node: SankeyGraphNode, barW: number): string {
  const x0 = node.x;
  const x1 = node.x + barW;
  const y0 = node.y;
  const y1 = node.y + node.h;
  const height = y1 - y0;
  const radius = Math.max(0, Math.min(8, height / 2));
  const rect = `M ${x0},${y0} L ${x1},${y0} L ${x1},${y1} L ${x0},${y1} Z`;
  if (height < radius * 2) return rect;
  if (node.side === "left") {
    return [
      `M ${x0 + radius},${y0}`,
      `L ${x1},${y0}`,
      `L ${x1},${y1}`,
      `L ${x0 + radius},${y1}`,
      `Q ${x0},${y1} ${x0},${y1 - radius}`,
      `L ${x0},${y0 + radius}`,
      `Q ${x0},${y0} ${x0 + radius},${y0}`,
      "Z",
    ].join(" ");
  }
  if (node.side === "right") {
    return [
      `M ${x0},${y0}`,
      `L ${x1 - radius},${y0}`,
      `Q ${x1},${y0} ${x1},${y0 + radius}`,
      `L ${x1},${y1 - radius}`,
      `Q ${x1},${y1} ${x1 - radius},${y1}`,
      `L ${x0},${y1}`,
      "Z",
    ].join(" ");
  }
  return rect;
}

function linkPathD(link: SankeyGraphLink): string {
  const cx = (link.x1 + link.x2) / 2;
  return `M ${link.x1} ${link.y1} C ${cx} ${link.y1}, ${cx} ${link.y2}, ${link.x2} ${link.y2}`;
}

function truncateLabel(label: string, maxChars: number): string {
  if (maxChars < 1) return "";
  if (label.length <= maxChars) return label;
  if (maxChars <= 1) return "…";
  return `${label.slice(0, maxChars - 1).trimEnd()}…`;
}

interface LabelBox {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

function nodeLabelRoom(node: SankeyGraphNode, layout: SankeyGraphLayout): number {
  const center = layout.nodes.find((item) => item.side === "center");
  const rightBoundary = layout.width - layout.margin - layout.barW - 4;
  if (node.labelRight) {
    const start = node.x + layout.barW + 6;
    const end = node.side === "left" && center ? center.x - 4 : rightBoundary;
    return Math.max(24, end - start);
  }
  const end = node.x - 6;
  const start = node.side === "right" && center ? center.x + layout.barW + 4 : layout.margin + 4;
  return Math.max(24, end - start);
}

function calculateHiddenLabels(
  layout: SankeyGraphLayout,
  amountLabel: (node: SankeyGraphNode) => string
): Set<string> {
  const hidden = new Set<string>();
  const placed: LabelBox[] = [];
  // Prominence order (biggest first) matches sure's label rule: a large node
  // keeps its label, smaller overlapping labels hide and reveal on hover.
  [...layout.nodes]
    .sort((a, b) => b.value - a.value || a.y - b.y)
    .forEach((node) => {
      const room = nodeLabelRoom(node, layout);
      const maxChars = Math.max(5, Math.floor(room / 6.4));
      const labelText = truncateLabel(node.label, maxChars);
      const amountText = amountLabel(node);
      const width = Math.max(labelText.length * 6.6, amountText.length * 6.0);
      const labelX = node.labelRight ? node.x + layout.barW + 6 : node.x - 6;
      const centerY = node.y + node.h / 2;
      const box: LabelBox = {
        x0: node.labelRight ? labelX : labelX - width,
        x1: node.labelRight ? labelX + width : labelX,
        y0: centerY - 15,
        y1: centerY + 16,
      };
      const collides = placed.some(
        (other) =>
          box.x0 < other.x1 - 2 &&
          other.x0 < box.x1 - 2 &&
          box.y0 < other.y1 - 2 &&
          other.y0 < box.y1 - 2
      );
      if (collides) hidden.add(node.id);
      else placed.push(box);
    });
  return hidden;
}

type ActiveTarget =
  | { type: "node"; id: string }
  | { type: "link"; id: string }
  | null;

export interface SankeyCashflowProps {
  incomeCategories: CategorySpend[];
  expenseCategories: CategorySpend[];
  totalIncome: number;
  totalSpend: number;
  month?: string;
  className?: string;
  loading?: boolean;
}

/**
 * Cashflow Sankey in sure's visual idiom: thin node bars with outer corners
 * rounded, low-opacity gradient link strokes connecting through one green Cash
 * Flow node, and two-line labels (name + mono amount) facing the middle.
 */
export function SankeyCashflow({
  incomeCategories,
  expenseCategories,
  totalIncome,
  totalSpend,
  month,
  className,
  loading = false,
}: SankeyCashflowProps) {
  const { money, percent } = useMoney();
  const gradientId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [active, setActive] = useState<ActiveTarget>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(880);

  const model = useMemo(
    () => buildSankeyFlow(incomeCategories, expenseCategories, totalIncome, totalSpend),
    [incomeCategories, expenseCategories, totalIncome, totalSpend]
  );
  const layout = useMemo(() => buildSankeyGraphLayout(model, width), [model, width]);
  const hiddenLabels = useMemo(
    () =>
      calculateHiddenLabels(layout, (node) =>
        node.value === 0 ? "" : new Intl.NumberFormat("en-IN", {
          style: "currency",
          currency: "INR",
          notation: "compact",
          maximumFractionDigits: 1,
        }).format(node.value)
      ),
    [layout]
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const next = el.getBoundingClientRect().width;
      if (next > 0) setWidth(Math.round(next));
    };
    measure();
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(measure);
      observer.observe(el);
      return () => observer.disconnect();
    }
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [loading, model.totalFlow]);

  const nodeById = useMemo(
    () => new Map(layout.nodes.map((node) => [node.id, node])),
    [layout.nodes]
  );
  const connectedNodeIds = useMemo(() => {
    if (!active) return null;
    if (active.type === "node") {
      const set = new Set<string>([active.id]);
      if (active.id === "cash-flow-node") {
        layout.nodes.forEach((node) => set.add(node.id));
      } else {
        set.add("cash-flow-node");
      }
      return set;
    }
    const link = layout.links.find((item) => item.id === active.id);
    return link ? new Set([link.sourceId, link.targetId]) : new Set<string>();
  }, [active, layout.nodes, layout.links]);
  const connectedLinkIds = useMemo(() => {
    if (!active) return null;
    if (active.type === "link") return new Set([active.id]);
    if (active.id === "cash-flow-node") return new Set(layout.links.map((link) => link.id));
    return new Set(
      layout.links
        .filter((link) => link.sourceId === active.id || link.targetId === active.id)
        .map((link) => link.id)
    );
  }, [active, layout.links]);

  const activeNode =
    active?.type === "node" ? nodeById.get(active.id) ?? null : null;
  const activeLink =
    active?.type === "link" ? layout.links.find((item) => item.id === active.id) ?? null : null;
  const activeShare = activeNode
    ? (activeNode.value / Math.max(model.totalFlow, 1)) * 100
    : activeLink
      ? (activeLink.value / Math.max(model.totalFlow, 1)) * 100
      : 0;

  const header = (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h2 className="text-sm font-medium">Where your money flows</h2>
        <p className="text-mini text-secondary">
          Income sources through your cash pool into spending and savings
          {month ? ` · ${formatMonthKey(month)}` : ""}
        </p>
      </div>
      <div
        className="text-xs font-medium tabular-nums text-primary min-h-[1.25rem]"
        aria-live="polite"
      >
        {activeNode ? (
          <span data-privacy>
            {activeNode.label} · {money(activeNode.value, "INR", { compact: true })} ·{" "}
            {percent(activeShare, false)}
          </span>
        ) : activeLink ? (
          <span data-privacy>
            {nodeById.get(activeLink.sourceId)?.label ?? "Cash Flow"} →{" "}
            {nodeById.get(activeLink.targetId)?.label ?? "Cash Flow"} ·{" "}
            {money(activeLink.value, "INR", { compact: true })} · {percent(activeShare, false)}
          </span>
        ) : (
          <span className="text-micro text-subdued">Hover, focus or tap a flow</span>
        )}
      </div>
    </div>
  );

  if (loading) {
    return (
      <Card className={cn("p-5 sm:p-6 space-y-3 finos-print-block", className)}>
        {header}
        <div className="h-72 rounded-xl bg-container-inset finos-skeleton" />
      </Card>
    );
  }

  if (model.totalFlow <= 0) {
    return (
      <Card className={cn("p-5 sm:p-6 space-y-3 finos-print-block", className)}>
        {header}
        <div className="h-56 rounded-xl bg-container-inset flex items-center justify-center text-xs text-secondary">
          No income or spending recorded{month ? ` for ${formatMonthKey(month)}` : ""} yet.
        </div>
      </Card>
    );
  }

  const labelRoom = (node: SankeyGraphNode): number => nodeLabelRoom(node, layout);

  const tableRows = [
    ...model.left.map((node) => ({
      side: "Income / funding",
      label: node.label,
      value: node.value,
      share: model.totalFlow > 0 ? (node.value / model.totalFlow) * 100 : 0,
    })),
    ...model.right.map((node) => ({
      side: "Spending / saved",
      label: node.label,
      value: node.value,
      share: model.totalFlow > 0 ? (node.value / model.totalFlow) * 100 : 0,
    })),
  ];

  return (
    <Card className={cn("p-5 sm:p-6 space-y-3 finos-print-block", className)}>
      {header}
      <div ref={containerRef} className="w-full">
        <svg
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="block w-full h-auto select-none overflow-visible"
          role="img"
          aria-label="Cash flow Sankey diagram showing income sources and spending categories"
        >
          <defs>
            {layout.links.map((link, index) => (
              <linearGradient
                key={`grad-${link.id}`}
                id={`${gradientId}-${index}`}
                gradientUnits="userSpaceOnUse"
                x1={link.x1}
                x2={link.x2}
              >
                <stop offset="0%" stopColor={link.sourceColor} stopOpacity={LINK_OPACITY} />
                <stop offset="100%" stopColor={link.targetColor} stopOpacity={LINK_OPACITY} />
              </linearGradient>
            ))}
          </defs>

          {/* Flows: stroked cubic curves, thin low-opacity gradients like sure. */}
          {layout.links.map((link, index) => {
            const dim =
              connectedLinkIds !== null && !connectedLinkIds.has(link.id);
            const isActive = active?.type === "link" && active.id === link.id;
            const sourceLabel = nodeById.get(link.sourceId)?.label ?? "Cash Flow";
            const targetLabel = nodeById.get(link.targetId)?.label ?? "Cash Flow";
            return (
              <path
                key={link.id}
                d={linkPathD(link)}
                fill="none"
                stroke={`url(#${gradientId}-${index})`}
                strokeWidth={Math.max(1, link.width)}
                className="cursor-pointer transition-opacity duration-300 motion-reduce:transition-none"
                style={{
                  opacity: dim ? 0.4 : 1,
                  filter: isActive ? "saturate(1.3) brightness(1.1)" : undefined,
                }}
                onMouseEnter={() => setActive({ type: "link", id: link.id })}
                onMouseLeave={() =>
                  setActive((current) =>
                    current?.type === "link" && current.id === link.id ? null : current
                  )
                }
                onClick={() =>
                  setActive((current) =>
                    current?.type === "link" && current.id === link.id
                      ? null
                      : { type: "link", id: link.id }
                  )
                }
              >
                <title>{`${sourceLabel} → ${targetLabel}: ${money(link.value, "INR", {
                  compact: true,
                })}`}</title>
              </path>
            );
          })}

          {/* Nodes: 15px bars with outer corners rounded, matching sure's d3 nodePath. */}
          {layout.nodes.map((node) => {
            const dim =
              connectedNodeIds !== null && !connectedNodeIds.has(node.id);
            const isNodeActive = active?.type === "node" && active.id === node.id;
            const revealByHover =
              (active?.type === "link" && !!connectedNodeIds?.has(node.id)) ||
              (active?.type === "node" &&
                active.id !== "cash-flow-node" &&
                !!connectedNodeIds?.has(node.id)) ||
              isNodeActive;
            const labelVisible = !hiddenLabels.has(node.id) || revealByHover;
            const labelDimmed =
              connectedNodeIds !== null && !connectedNodeIds.has(node.id);
            const room = labelRoom(node);
            const maxChars = Math.max(5, Math.floor(room / 6.4));
            const labelText = truncateLabel(node.label, maxChars);
            const amountText = money(node.value, "INR", { compact: true });
            const labelX = node.labelRight ? node.x + layout.barW + 6 : node.x - 6;
            const centerY = node.y + node.h / 2;
            const onActivate = () =>
              setActive((current) =>
                current?.type === "node" && current.id === node.id
                  ? null
                  : { type: "node", id: node.id }
              );
            return (
              <g
                key={node.id}
                role="button"
                tabIndex={0}
                aria-label={`${node.label}: ${money(node.value, "INR", { compact: true })} (${percent(
                  (node.value / Math.max(model.totalFlow, 1)) * 100,
                  false
                )})`}
                aria-pressed={isNodeActive}
                onMouseEnter={() => setActive({ type: "node", id: node.id })}
                onMouseLeave={() =>
                  setActive((current) =>
                    current?.type === "node" && current.id === node.id ? null : current
                  )
                }
                onFocus={() => setActive({ type: "node", id: node.id })}
                onBlur={() =>
                  setActive((current) =>
                    current?.type === "node" && current.id === node.id ? null : current
                  )
                }
                onClick={onActivate}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onActivate();
                  }
                }}
                className="cursor-pointer outline-none transition-opacity duration-300 motion-reduce:transition-none"
                style={{ opacity: dim ? 0.4 : 1 }}
              >
                <title>{`${node.label}: ${money(node.value, "INR", { compact: true })}`}</title>
                {/* Generous invisible hit area so a sub-pixel bar is still reachable. */}
                <rect
                  x={node.x - 2}
                  y={Math.min(node.y, centerY - SANKEY_NODE_PADDING / 2)}
                  width={layout.barW + 4}
                  height={Math.max(node.h, SANKEY_NODE_PADDING)}
                  fill="transparent"
                />
                <path d={nodeShapePath(node, layout.barW)} fill={node.color} stroke="none" />
                <text
                  x={labelX}
                  y={centerY}
                  dy="-0.2em"
                  textAnchor={node.labelRight ? "start" : "end"}
                  fill="var(--color-text-primary)"
                  style={{
                    fontSize: 12,
                    fontWeight: 500,
                    opacity: labelVisible ? (labelDimmed ? 0.4 : 1) : 0,
                    pointerEvents: labelVisible ? "auto" : "none",
                    transition: "opacity 200ms ease",
                  }}
                >
                  <tspan>{labelText}</tspan>
                  <tspan
                    x={labelX}
                    dy="1.2em"
                    fill="var(--color-text-secondary)"
                    data-privacy
                    style={{
                      fontSize: 10,
                      fontWeight: 400,
                      fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                    }}
                  >
                    {amountText}
                  </tspan>
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <ChartDataTable
        title="Cash flow data"
        rows={tableRows}
        columns={[
          { key: "side", label: "Side", render: (row) => row.side },
          { key: "label", label: "Category", render: (row) => row.label },
          {
            key: "amount",
            label: "Amount",
            align: "right",
            render: (row) => (
              <span data-privacy>{money(row.value, "INR", { compact: true })}</span>
            ),
          },
          {
            key: "share",
            label: "Share",
            align: "right",
            render: (row) => <span>{percent(row.share, false)}</span>,
          },
        ]}
      />
    </Card>
  );
}
