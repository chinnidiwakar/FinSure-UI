import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CornerDownLeft, Search, X } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { NAV_ITEMS } from "@/lib/navigation";
import {
  filterCommands,
  settingsEntriesAsCommands,
  type CommandEntry,
  type CommandGroup,
} from "@/lib/commandSearch";
import { cn } from "@/lib/cn";

const GROUP_ORDER: CommandGroup[] = ["Pages", "Settings", "Actions"];

export function CommandPalette({
  open,
  onClose,
  onOpenWhatsNew,
}: {
  open: boolean;
  onClose: () => void;
  onOpenWhatsNew: () => void;
}) {
  const navigate = useNavigate();
  const { toggleTheme, togglePrivacyMode, themeSwitchingEnabled } = useApp();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const entries = useMemo<CommandEntry[]>(() => {
    const pages: CommandEntry[] = NAV_ITEMS.map((item) => ({
      id: `page-${item.to}`,
      title: item.label,
      subtitle: item.to === "/" ? "Dashboard overview" : `Open ${item.label}`,
      group: "Pages",
      keywords: [item.label, "page", item.to],
      to: item.to,
    }));
    pages.push(
      {
        id: "page-activity",
        title: "Ingest Activity",
        subtitle: "Parsed, skipped and failed SMS/email events",
        group: "Pages",
        keywords: ["activity", "ingest", "sms", "email"],
        to: "/activity",
      },
      {
        id: "page-mcp-connect",
        title: "MCP Connect",
        subtitle: "Connect AI agents to FinOS",
        group: "Pages",
        keywords: ["mcp", "agent", "ai", "claude"],
        to: "/mcp-connect",
      }
    );
    const actions: CommandEntry[] = [];
    if (themeSwitchingEnabled) {
      actions.push({
        id: "action-theme",
        title: "Toggle theme",
        subtitle: "Switch between light and dark mode",
        group: "Actions",
        keywords: ["theme", "dark", "light", "appearance"],
        actionId: "toggle-theme",
      });
    }
    actions.push(
      {
        id: "action-privacy",
        title: "Toggle privacy mode",
        subtitle: "Blur monetary values across the app",
        group: "Actions",
        keywords: ["privacy", "blur", "hide balances"],
        actionId: "toggle-privacy",
      },
      {
        id: "action-whats-new",
        title: "Open What's new",
        subtitle: "Show release highlights",
        group: "Actions",
        keywords: ["whats new", "release", "changelog", "updates"],
        actionId: "open-whats-new",
      },
    );
    return [...pages, ...settingsEntriesAsCommands(), ...actions];
  }, [themeSwitchingEnabled]);

  const results = useMemo(() => {
    const filtered = filterCommands(entries, query);
    // Keep groups visually ordered while preserving relevance inside each group.
    return GROUP_ORDER.flatMap((group) => filtered.filter((entry) => entry.group === group)).slice(0, 40);
  }, [entries, query]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (activeIndex >= results.length) {
      setActiveIndex(Math.max(0, results.length - 1));
    }
  }, [activeIndex, results.length]);

  const execute = (entry: CommandEntry | undefined) => {
    if (!entry) return;
    onClose();
    if (entry.actionId === "toggle-theme") toggleTheme();
    else if (entry.actionId === "toggle-privacy") togglePrivacyMode();
    else if (entry.actionId === "open-whats-new") onOpenWhatsNew();
    else if (entry.to) navigate(entry.to);
  };

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (results.length > 0) setActiveIndex((idx) => (idx + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (results.length > 0) setActiveIndex((idx) => (idx - 1 + results.length) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      execute(results[activeIndex]);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center px-4 pt-[10vh] sm:pt-[12vh]">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search FinSure"
        className="relative z-10 w-full max-w-xl overflow-hidden rounded-xl border border-border-subdued bg-container shadow-border-lg finos-dropdown"
      >
        <div className="flex items-center gap-2.5 border-b border-divider px-3.5 py-3">
          <Search className="w-4 h-4 text-subdued shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search pages, settings and actions…"
            aria-label="Search pages, settings and actions"
            role="combobox"
            aria-expanded="true"
            aria-controls="command-palette-results"
            aria-activedescendant={results[activeIndex] ? `command-${results[activeIndex].id}` : undefined}
            className="flex-1 bg-transparent text-sm text-primary placeholder:text-subdued focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1 rounded-md text-secondary hover:text-primary hover:bg-surface-hover"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div
          id="command-palette-results"
          role="listbox"
          aria-label="Search results"
          className="max-h-[60vh] overflow-y-auto p-2"
        >
          {results.length === 0 ? (
            <p className="px-3 py-8 text-center text-xs text-secondary">
              No pages, settings or actions match “{query}”.
            </p>
          ) : (
            results.map((entry, idx) => {
              const showGroup = idx === 0 || results[idx - 1].group !== entry.group;
              const active = idx === activeIndex;
              return (
                <div key={entry.id}>
                  {showGroup && (
                    <div className="px-2.5 pt-2.5 pb-1 text-micro font-semibold uppercase tracking-[0.08em] text-subdued">
                      {entry.group}
                    </div>
                  )}
                  <button
                    id={`command-${entry.id}`}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => execute(entry)}
                    className={cn(
                      "w-full flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left transition-colors",
                      active ? "bg-container-inset" : "hover:bg-container-hover"
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block text-bodySm font-medium text-primary truncate">
                        {entry.title}
                      </span>
                      {entry.subtitle && (
                        <span className="block text-mini text-secondary truncate">
                          {entry.subtitle}
                        </span>
                      )}
                    </span>
                    {active && (
                      <CornerDownLeft className="w-3.5 h-3.5 text-subdued shrink-0" aria-hidden="true" />
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-divider px-3.5 py-2 text-micro text-subdued">
          <span>↑↓ navigate · ↵ select · Esc close</span>
          <span className="hidden sm:inline">Cmd/Ctrl+K or /</span>
        </div>
      </div>
    </div>
  );
}
