import { useMemo, useState } from "react";
import type { CategorySpend } from "@/api/types";
import { Card } from "@/components/ds/Card";
import { useMoney } from "@/context/AppContext";
import { toNumber } from "@/lib/format";

interface FlowNode {
  id: string;
  label: string;
  value: number;
  color: string;
  y: number;
  h: number;
}

const CAT_COLORS = [
  "#9b7ad1",
  "#14865b",
  "#e2939d",
  "#f69a75",
  "#d99b26",
  "#60a5fa",
  "#34d399",
  "#94a3b8",
];

/**
 * Pure SVG Sankey cashflow diagram inspired by sure:
 * Left: Income sources -> Center: Cash Pool -> Right: Top spending categories + Saved/Surplus.
 */
export function SankeyCashflow({
  incomeCategories,
  expenseCategories,
  totalIncome,
  totalSpend,
}: {
  incomeCategories: CategorySpend[];
  expenseCategories: CategorySpend[];
  totalIncome: number;
  totalSpend: number;
}) {
  const [hoverId, setHoverId] = useState<string | null>(null);
  const { money } = useMoney();

  const layout = useMemo(() => {
    const H = 260;
    const W = 720;
    const padY = 16;
    const gap = 8;
    const barW = 14;

    const leftRaw =
      incomeCategories.length > 0
        ? incomeCategories.slice(0, 6).map((c, i) => ({
            id: `in-${c.category}`,
            label: c.category,
            value: Math.max(0, toNumber(c.total)),
            color: i === 0 ? "#10b981" : "#34d399",
          }))
        : totalIncome > 0
          ? [{ id: "in-total", label: "Income", value: totalIncome, color: "#10b981" }]
          : [];

    const rightItems = expenseCategories
      .slice(0, 6)
      .map((c, i) => ({
        id: `out-${c.category}`,
        label: c.category,
        value: Math.max(0, toNumber(c.total)),
        color: CAT_COLORS[i % CAT_COLORS.length],
      }))
      .filter((x) => x.value > 0);

    const restSpend = Math.max(
      0,
      totalSpend - rightItems.reduce((acc, r) => acc + r.value, 0)
    );
    if (restSpend > 1) {
      rightItems.push({ id: "out-other", label: "Other Spend", value: restSpend, color: "#64748b" });
    }
    const saved = Math.max(0, totalIncome - totalSpend);
    if (saved > 1) {
      rightItems.push({ id: "out-saved", label: "Net Saved", value: saved, color: "#22c55e" });
    }

    const leftSum = leftRaw.reduce((a, b) => a + b.value, 0);
    const rightSum = rightItems.reduce((a, b) => a + b.value, 0);
    const poolTotal = Math.max(leftSum, rightSum, 1);
    const usableH = H - padY * 2;

    const stack = (items: typeof leftRaw, totalVal: number): FlowNode[] => {
      const avail = Math.max(40, usableH - gap * Math.max(0, items.length - 1));
      let y = padY;
      return items.map((item) => {
        const h = Math.max(6, (item.value / Math.max(totalVal, 1)) * avail);
        const node = { ...item, y, h };
        y += h + gap;
        return node;
      });
    };

    const leftNodes = stack(leftRaw, poolTotal);
    const rightNodes = stack(rightItems, poolTotal);

    const poolH = Math.max(24, (Math.max(leftSum, rightSum) / poolTotal) * usableH);
    const poolY = padY + (usableH - poolH) / 2;

    return {
      W,
      H,
      barW,
      leftX: 140,
      midX: W / 2 - barW / 2,
      rightX: W - 180,
      poolY,
      poolH,
      leftNodes,
      rightNodes,
      leftSum,
      rightSum,
    };
  }, [incomeCategories, expenseCategories, totalIncome, totalSpend]);

  if (layout.leftNodes.length === 0 && layout.rightNodes.length === 0) {
    return null;
  }

  const ribbon = (x1: number, y1: number, h1: number, x2: number, y2: number, h2: number) => {
    const mx = (x1 + x2) / 2;
    return `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2} L ${x2} ${y2 + h2} C ${mx} ${y2 + h2}, ${mx} ${y1 + h1}, ${x1} ${y1 + h1} Z`;
  };

  let curLeftPoolY = layout.poolY;
  let curRightPoolY = layout.poolY;

  return (
    <Card className="p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-medium">Cashflow Sankey</h2>
          <p className="text-mini text-secondary">
            How income flows into spending categories &amp; net savings
          </p>
        </div>
        {hoverId && (
          <span className="text-xs font-medium tabular-nums text-primary">
            {(() => {
              const hit =
                layout.leftNodes.find((n) => n.id === hoverId) ||
                layout.rightNodes.find((n) => n.id === hoverId);
              return hit ? `${hit.label}: ${money(hit.value)}` : "";
            })()}
          </span>
        )}
      </div>

      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${layout.W} ${layout.H}`} className="w-full min-w-[540px] h-auto">
          {/* Left -> Center ribbons */}
          {layout.leftNodes.map((n) => {
            const sliceH = (n.value / Math.max(layout.leftSum, 1)) * layout.poolH;
            const d = ribbon(
              layout.leftX + layout.barW,
              n.y,
              n.h,
              layout.midX,
              curLeftPoolY,
              sliceH
            );
            curLeftPoolY += sliceH;
            const active = hoverId === null || hoverId === n.id;
            return (
              <path
                key={n.id}
                d={d}
                fill={n.color}
                fillOpacity={active ? 0.34 : 0.08}
                className="transition-opacity cursor-pointer"
                onMouseEnter={() => setHoverId(n.id)}
                onMouseLeave={() => setHoverId(null)}
              />
            );
          })}

          {/* Center -> Right ribbons */}
          {layout.rightNodes.map((n) => {
            const sliceH = (n.value / Math.max(layout.rightSum, 1)) * layout.poolH;
            const d = ribbon(
              layout.midX + layout.barW,
              curRightPoolY,
              sliceH,
              layout.rightX,
              n.y,
              n.h
            );
            curRightPoolY += sliceH;
            const active = hoverId === null || hoverId === n.id;
            return (
              <path
                key={n.id}
                d={d}
                fill={n.color}
                fillOpacity={active ? 0.34 : 0.08}
                className="transition-opacity cursor-pointer"
                onMouseEnter={() => setHoverId(n.id)}
                onMouseLeave={() => setHoverId(null)}
              />
            );
          })}

          {/* Left nodes + labels */}
          {layout.leftNodes.map((n) => (
            <g
              key={`nl-${n.id}`}
              className="cursor-pointer"
              onMouseEnter={() => setHoverId(n.id)}
              onMouseLeave={() => setHoverId(null)}
            >
              <title>{`${n.label}: ${money(n.value)}`}</title>
              <rect x={layout.leftX} y={n.y} width={layout.barW} height={n.h} rx={4} fill={n.color} />
              <text
                x={layout.leftX - 8}
                y={n.y + n.h / 2}
                textAnchor="end"
                dominantBaseline="middle"
                className="fill-current text-[12px]"
              >
                {n.label}
              </text>
            </g>
          ))}

          {/* Center Cash Pool node */}
          <rect
            x={layout.midX}
            y={layout.poolY}
            width={layout.barW}
            height={layout.poolH}
            rx={4}
            fill="#9b7ad1"
          />
          <text
            x={layout.midX + layout.barW / 2}
            y={Math.max(10, layout.poolY - 6)}
            textAnchor="middle"
            className="fill-current text-[12px] opacity-70"
          >
            Cash Flow
          </text>

          {/* Right nodes + labels */}
          {layout.rightNodes.map((n) => (
            <g
              key={`nr-${n.id}`}
              className="cursor-pointer"
              onMouseEnter={() => setHoverId(n.id)}
              onMouseLeave={() => setHoverId(null)}
            >
              <title>{`${n.label}: ${money(n.value)}`}</title>
              <rect x={layout.rightX} y={n.y} width={layout.barW} height={n.h} rx={4} fill={n.color} />
              <text
                x={layout.rightX + layout.barW + 8}
                y={n.y + n.h / 2}
                textAnchor="start"
                dominantBaseline="middle"
                className="fill-current text-[12px]"
              >
                {n.label} · {money(n.value)}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </Card>
  );
}
