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
const DEFICIT_COLOR = "var(--color-warning)";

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

  // Category totals can drift a few paise from the headline total (rounding);
  // scale the top nodes so the Sankey never overstates or understates flow.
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

interface PlacedNode extends SankeyFlowNode {
  x: number;
  y: number;
  h: number;
}

interface SankeyGeometry {
  width: number;
  height: number;
  barW: number;
  poolW: number;
  leftX: number;
  midX: number;
  rightX: number;
  poolY: number;
  poolH: number;
  left: PlacedNode[];
  right: PlacedNode[];
  leftGutter: number;
  rightGutter: number;
}

function ribbonPath(x1: number, y1: number, h1: number, x2: number, y2: number, h2: number): string {
  const cx = (x1 + x2) / 2;
  return [
    `M ${x1} ${y1}`,
    `C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`,
    `L ${x2} ${y2 + h2}`,
    `C ${cx} ${y2 + h2}, ${cx} ${y1 + h1}, ${x1} ${y1 + h1}`,
    "Z",
  ].join(" ");
}

function computeGeometry(model: SankeyFlowModel, width: number, compact: boolean): SankeyGeometry {
  const padY = 18;
  const gap = compact ? 12 : 16;
  const barW = 10;
  const poolW = 10;
  const leftGutter = compact
    ? 16
    : Math.min(154, Math.max(108, width * 0.19));
  const rightGutter = compact
    ? 16
    : Math.min(196, Math.max(138, width * 0.23));
  const leftX = leftGutter;
  const rightX = width - rightGutter - barW;
  const midX = width / 2 - poolW / 2;
  const maxNodes = Math.max(model.left.length, model.right.length, 1);
  const height = Math.max(compact ? 184 : 224, maxNodes * (compact ? 32 : 38) + padY * 2);
  const plotTop = padY;
  const plotHeight = height - padY * 2;
  const totalGaps = Math.max(0, maxNodes - 1) * gap;
  const scale = Math.max(0, (plotHeight - totalGaps) / Math.max(model.totalFlow, 1));

  const stackSide = (nodes: SankeyFlowNode[], x: number): PlacedNode[] => {
    if (nodes.length === 0) return [];
    const sideHeight =
      model.totalFlow * scale + Math.max(0, nodes.length - 1) * gap;
    let y = plotTop + (plotHeight - sideHeight) / 2;
    return nodes.map((node) => {
      const h = Math.max(0, node.value * scale);
      const placed: PlacedNode = { ...node, x, y, h };
      y += h + gap;
      return placed;
    });
  };

  const poolH = Math.max(0, model.totalFlow * scale);
  return {
    width,
    height,
    barW,
    poolW,
    leftX,
    midX,
    rightX,
    poolY: plotTop + (plotHeight - poolH) / 2,
    poolH,
    left: stackSide(model.left, leftX),
    right: stackSide(model.right, rightX),
    leftGutter,
    rightGutter,
  };
}

function truncateLabel(label: string, maxChars: number): string {
  if (label.length <= maxChars) return label;
  return `${label.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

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
 * Cashflow Sankey: income sources → cash pool → spending categories + saved.
 * Hand-drawn SVG with a shared scale across both sides (no ribbon flare),
 * reserved label gutters, keyboard/touch selection, theme-token colours and a
 * compact legend fallback on phones.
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
  const [activeId, setActiveId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(880);

  const model = useMemo(
    () =>
      buildSankeyFlow(incomeCategories, expenseCategories, totalIncome, totalSpend),
    [incomeCategories, expenseCategories, totalIncome, totalSpend]
  );
  const compact = width < 600;
  const geometry = useMemo(() => computeGeometry(model, width, compact), [model, width, compact]);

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

  const allNodes = useMemo(
    () => [
      ...(model.left.length ? [{ side: "income" as const, nodes: geometry.left }] : []),
      ...(model.right.length ? [{ side: "expense" as const, nodes: geometry.right }] : []),
    ],
    [model.left.length, model.right.length, geometry.left, geometry.right]
  );
  const activeNode = useMemo(() => {
    if (!activeId) return null;
    for (const group of allNodes) {
      const found = group.nodes.find((node) => node.id === activeId);
      if (found) return found;
    }
    return null;
  }, [activeId, allNodes]);

  const sharePct = (value: number) =>
    model.totalFlow > 0 ? (value / model.totalFlow) * 100 : 0;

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
            {percent(sharePct(activeNode.value), false)}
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
        <div className="h-60 rounded-xl bg-container-inset finos-skeleton" />
      </Card>
    );
  }

  if (model.totalFlow <= 0) {
    return (
      <Card className={cn("p-5 sm:p-6 space-y-3 finos-print-block", className)}>
        {header}
        <div className="h-48 rounded-xl bg-container-inset flex items-center justify-center text-xs text-secondary">
          No income or spending recorded{month ? ` for ${formatMonthKey(month)}` : ""} yet.
        </div>
      </Card>
    );
  }

  const nodeGroups = [
    ...geometry.left.map((node) => ({ side: "left" as const, node })),
    ...geometry.right.map((node) => ({ side: "right" as const, node })),
  ];

  let leftPoolY = geometry.poolY;
  const leftRibbons = geometry.left.map((node) => {
    const y = leftPoolY;
    leftPoolY += node.h;
    return {
      node,
      d: ribbonPath(node.x + geometry.barW, node.y, node.h, geometry.midX, y, node.h),
    };
  });
  let rightPoolY = geometry.poolY;
  const rightRibbons = geometry.right.map((node) => {
    const y = rightPoolY;
    rightPoolY += node.h;
    return {
      node,
      d: ribbonPath(geometry.midX + geometry.poolW, y, node.h, node.x, node.y, node.h),
    };
  });

  const leftMaxChars = compact
    ? 0
    : Math.max(6, Math.floor((geometry.leftGutter - 20) / 6.6));
  const rightAmountSpace = 48;
  const rightMaxChars = compact
    ? 0
    : Math.max(
        6,
        Math.floor(
          (geometry.rightGutter - geometry.barW - 20 - rightAmountSpace) / 6.6
        )
      );

  const tableRows = nodeGroups.map(({ side, node }) => ({
    side: side === "left" ? "Income / funding" : "Spending / saved",
    label: node.label,
    value: node.value,
    share: sharePct(node.value),
  }));

  return (
    <Card className={cn("p-5 sm:p-6 space-y-3 finos-print-block", className)}>
      {header}
      <div ref={containerRef} className="w-full">
        <svg
          viewBox={`0 0 ${geometry.width} ${geometry.height}`}
          className="block w-full h-auto select-none overflow-visible"
          role="img"
          aria-label="Cash flow Sankey diagram showing income sources and spending categories"
        >
          <defs>
            {nodeGroups.map(({ node }) => (
              <linearGradient
                key={`grad-${node.id}`}
                id={`${gradientId}-${node.id}`}
                x1="0"
                y1="0"
                x2="1"
                y2="0"
              >
                <stop offset="0%" stopColor={node.color} stopOpacity={0.44} />
                <stop offset="100%" stopColor={node.color} stopOpacity={0.2} />
              </linearGradient>
            ))}
          </defs>

          {/* Ribbons (behind nodes) */}
          {leftRibbons.map(({ node, d }) => {
            const active = activeId === null || activeId === node.id;
            const dim = activeId !== null && !active;
            return (
              <path
                key={`lr-${node.id}`}
                d={d}
                fill={`url(#${gradientId}-${node.id})`}
                className={cn(
                  "transition-[opacity] duration-200 motion-reduce:transition-none",
                  dim ? "opacity-25" : "opacity-100"
                )}
                aria-hidden="true"
              />
            );
          })}
          {rightRibbons.map(({ node, d }) => {
            const active = activeId === null || activeId === node.id;
            const dim = activeId !== null && !active;
            return (
              <path
                key={`rr-${node.id}`}
                d={d}
                fill={`url(#${gradientId}-${node.id})`}
                className={cn(
                  "transition-[opacity] duration-200 motion-reduce:transition-none",
                  dim ? "opacity-25" : "opacity-100"
                )}
                aria-hidden="true"
              />
            );
          })}

          {/* Cash pool spine */}
          <rect
            x={geometry.midX}
            y={geometry.poolY}
            width={geometry.poolW}
            height={geometry.poolH}
            rx={geometry.poolW / 2}
            fill="var(--color-text-subdued)"
            opacity={0.35}
          />
          {!compact && (
            <text
              x={geometry.midX + geometry.poolW / 2}
              y={Math.max(10, geometry.poolY - 7)}
              textAnchor="middle"
              fill="var(--color-text-subdued)"
              style={{ fontSize: 11 }}
            >
              Cash flow
            </text>
          )}

          {/* Nodes, labels and focus/keyboard affordances */}
          {nodeGroups.map(({ side, node }) => {
            const active = activeId === node.id;
            const dim = activeId !== null && !active;
            const nodeLabel = `${node.label}: ${money(node.value, "INR", { compact: true })} (${percent(
              sharePct(node.value),
              false
            )})`;
            const onActivate = () =>
              setActiveId((current) => (current === node.id ? null : node.id));
            return (
              <g
                key={node.id}
                role="button"
                tabIndex={compact ? -1 : 0}
                aria-label={nodeLabel}
                aria-pressed={active}
                onMouseEnter={() => setActiveId(node.id)}
                onMouseLeave={() =>
                  setActiveId((current) => (current === node.id ? null : current))
                }
                onFocus={() => setActiveId(node.id)}
                onBlur={() => setActiveId((current) => (current === node.id ? null : current))}
                onClick={onActivate}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onActivate();
                  }
                }}
                className={cn(
                  "cursor-pointer outline-none transition-opacity duration-200 motion-reduce:transition-none",
                  dim ? "opacity-35" : "opacity-100"
                )}
              >
                <title>{`${node.label}: ${money(node.value, "INR", { compact: true })}`}</title>
                <rect
                  x={node.x}
                  y={node.y}
                  width={geometry.barW}
                  height={node.h}
                  rx={geometry.barW / 2}
                  fill={node.color}
                  stroke={active ? "var(--color-focus-ring)" : "none"}
                  strokeWidth={active ? 1.5 : 0}
                />
                {!compact && side === "left" && (
                  <text
                    x={node.x - 10}
                    y={node.y + node.h / 2}
                    textAnchor="end"
                    dominantBaseline="middle"
                    fill="var(--color-text-primary)"
                    style={{ fontSize: 12 }}
                  >
                    {truncateLabel(node.label, leftMaxChars)}
                  </text>
                )}
                {!compact && side === "right" && (
                  <>
                    <text
                      x={node.x + geometry.barW + 10}
                      y={node.y + node.h / 2}
                      textAnchor="start"
                      dominantBaseline="middle"
                      fill="var(--color-text-primary)"
                      style={{ fontSize: 12 }}
                    >
                      {truncateLabel(node.label, rightMaxChars)}
                    </text>
                    <text
                      x={geometry.width - 6}
                      y={node.y + node.h / 2}
                      textAnchor="end"
                      dominantBaseline="middle"
                      fill="var(--color-text-secondary)"
                      data-privacy
                      style={{ fontSize: 11, fontVariantNumeric: "tabular-nums" }}
                    >
                      {money(node.value, "INR", { compact: true })}
                    </text>
                  </>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {compact && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 pt-1">
          {[
            { title: "Income & funding", side: "left" as const, nodes: geometry.left },
            { title: "Spending & saved", side: "right" as const, nodes: geometry.right },
          ].map((group) => (
            <div key={group.side} className="space-y-1.5">
              <div className="text-mini font-semibold uppercase tracking-[0.08em] text-subdued">
                {group.title}
              </div>
              {group.nodes.map((node) => {
                const active = activeId === node.id;
                return (
                  <button
                    key={node.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      setActiveId((current) => (current === node.id ? null : node.id))
                    }
                    onMouseEnter={() => setActiveId(node.id)}
                    onMouseLeave={() =>
                      setActiveId((current) => (current === node.id ? null : current))
                    }
                    className={cn(
                      "w-full flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-xs text-left transition-colors",
                      active ? "bg-container-inset" : "hover:bg-container-inset"
                    )}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: node.color }}
                      />
                      <span className="truncate text-primary">{node.label}</span>
                    </span>
                    <span className="shrink-0 tabular-nums text-secondary" data-privacy>
                      {money(node.value, "INR", { compact: true })}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}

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
