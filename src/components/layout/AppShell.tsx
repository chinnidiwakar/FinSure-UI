import React, { useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  PieChart,
  CreditCard,
  Receipt,
  CalendarClock,
  BarChart3,
  TrendingUp,
  Landmark,
  Settings,
  PanelLeft,
  Eye,
  EyeOff,
  Sun,
  Moon,
  X,
  ChevronRight,
  MoreHorizontal,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { AccountSidebar } from "./AccountSidebar";
import { cn } from "@/lib/cn";

// One restrained accent across the rail. A different hue per section reads as
// decorative noise; a single accent reads as a considered system.
const NAV_ITEMS = [
  { to: "/", label: "Home", icon: PieChart, end: true },
  { to: "/transactions", label: "Transactions", icon: CreditCard },
  { to: "/spend", label: "Spend", icon: Receipt },
  { to: "/bills", label: "Bills", icon: CalendarClock },
  { to: "/reports", label: "Reports", icon: BarChart3 },
  { to: "/portfolio", label: "Portfolio", icon: TrendingUp },
  { to: "/accounts", label: "Accounts", icon: Landmark },
  { to: "/settings", label: "Settings", icon: Settings },
];

// First five stay in the mobile tab bar; the rest are reachable via "More".
const MOBILE_PRIMARY = new Set(["/", "/transactions", "/spend", "/bills", "/reports"]);

function getBreadcrumb(pathname: string): string {
  if (pathname === "/") return "Dashboard";
  if (pathname.startsWith("/transactions")) return "Transactions";
  if (pathname.startsWith("/spend")) return "Spend Analysis";
  if (pathname.startsWith("/bills")) return "Bills & Recurring";
  if (pathname.startsWith("/reports")) return "Reports";
  if (pathname.startsWith("/portfolio")) return "Portfolio";
  if (pathname.startsWith("/accounts/")) return "Account Details";
  if (pathname.startsWith("/accounts")) return "Accounts";
  if (pathname.startsWith("/activity")) return "Ingest Activity";
  if (pathname.startsWith("/mcp-connect")) return "MCP Connect";
  if (pathname.startsWith("/settings")) return "Settings";
  return "FinSure";
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    user,
    logout,
    theme,
    toggleTheme,
    privacyMode,
    togglePrivacyMode,
    accountSidebarOpen,
    setAccountSidebarOpen,
    mobileSidebarOpen,
    setMobileSidebarOpen,
  } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen flex bg-surface text-primary">
      {/* Desktop Left Icon Rail (72px) */}
      <aside className="hidden lg:flex flex-col justify-between w-[76px] shrink-0 border-r border-divider bg-surface sticky top-0 h-screen py-5">
        <div className="flex flex-col items-center gap-6">
          <Link
            to="/"
            className="w-9 h-9 rounded-xl flex flex-col items-center justify-center leading-none font-bold tracking-tighter text-[13px] select-none hover:opacity-80 transition-opacity"
            title="FinSure"
          >
            <div className="flex items-center gap-0.5">
              <span className="text-accent">f</span>
              <span className="text-primary/60">i</span>
            </div>
            <div className="flex items-center gap-0.5 -mt-0.5">
              <span className="text-primary">n</span>
              <span className="text-primary">s</span>
            </div>
          </Link>

          <nav className="flex flex-col items-center gap-0.5 w-full px-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      "group relative w-full flex flex-col items-center gap-1 py-2 rounded-xl transition-colors duration-200",
                      isActive ? "text-primary" : "text-subdued hover:text-secondary"
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <div
                        className={cn(
                          "w-8 h-8 rounded-[9px] flex items-center justify-center transition-colors duration-200",
                          isActive
                            ? "bg-accent/15 text-accent"
                            : "group-hover:bg-surface-hover"
                        )}
                      >
                        <Icon className="w-[17px] h-[17px]" strokeWidth={isActive ? 2.2 : 1.8} />
                      </div>
                      <span
                        className={cn(
                          "text-[10px] leading-none tracking-[0.01em]",
                          isActive ? "font-semibold text-primary" : "font-medium"
                        )}
                      >
                        {item.label}
                      </span>
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={handleLogout}
            title={`Signed in as ${user?.name ?? "User"} — Click to sign out`}
            className="w-8 h-8 rounded-full bg-accent/15 text-accent flex items-center justify-center text-[10px] font-semibold hover:bg-accent/25 transition-colors ring-1 ring-inset ring-accent/20"
          >
            {user?.name ? user.name.slice(0, 2).toUpperCase() : "FS"}
          </button>
        </div>
      </aside>

      {/* Desktop Left Account Sidebar (312px, collapsible) */}
      {accountSidebarOpen && (
        <aside className="hidden lg:block w-[312px] shrink-0 border-r border-divider sticky top-0 h-screen overflow-hidden">
          <AccountSidebar onNewAccount={() => navigate("/accounts?new=1")} />
        </aside>
      )}

      {/* Mobile Account Sidebar Drawer */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <div className="relative w-[300px] max-w-[85vw] h-full bg-surface border-r border-divider z-10 flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-divider">
              <span className="font-semibold text-sm">{getBreadcrumb(location.pathname)}</span>
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(false)}
                className="p-1.5 rounded-lg text-secondary hover:text-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </div >
            <div className="flex-1 overflow-hidden">
              <AccountSidebar
                onNavigate={() => setMobileSidebarOpen(false)}
                onNewAccount={() => {
                  setMobileSidebarOpen(false);
                  navigate("/accounts?new=1");
                }}
              />
            </div >
          </div>
        </div >
      )}

      {/* Main Content Area (Sure uses clean white/dark container canvas for main) */}
      <div className="flex-1 min-w-0 flex flex-col bg-container pb-16 lg:pb-0">
        {/* Sticky Top Bar */}
        <header className="sticky top-0 z-20 bg-container/90 backdrop-blur border-b border-divider px-4 lg:px-10 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 1024) {
                  setMobileSidebarOpen(true);
                } else {
                  setAccountSidebarOpen((o) => !o);
                }
              }}
              className="p-1.5 rounded-lg text-secondary hover:text-primary hover:bg-surface-hover transition-colors"
              title="Toggle accounts sidebar"
            >
              <PanelLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5 text-[13px] min-w-0">
              <Link to="/" className="text-secondary hover:text-primary hidden sm:inline">
                Home
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-subdued hidden sm:inline" />
              <span className="font-medium text-primary truncate">
                {getBreadcrumb(location.pathname)}
              </span>
            </div >
          </div >

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={togglePrivacyMode}
              title={privacyMode ? "Show balances" : "Hide balances (Privacy mode)"}
              className={cn(
                "p-2 rounded-lg text-secondary hover:text-primary hover:bg-surface-hover transition-colors",
                privacyMode && "bg-surface-inset text-primary"
              )}
            >
              {privacyMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="p-2 rounded-lg text-secondary hover:text-primary hover:bg-surface-hover transition-colors"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              className="w-8 h-8 rounded-full bg-surface-inset text-[10px] font-semibold text-secondary hover:text-primary hover:bg-surface-hover transition-colors ml-0.5"
            >
              {user?.name ? user.name.slice(0, 2).toUpperCase() : "FS"}
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 lg:px-10 py-7 max-w-[1200px] w-full mx-auto">
          {children}
        </main>
      </div >

      {/* Mobile Bottom Navigation — 5 primary + More */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface/95 backdrop-blur border-t border-divider flex items-center justify-around py-1.5 px-2">
        {NAV_ITEMS.filter((item) => MOBILE_PRIMARY.has(item.to)).map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "flex flex-col items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-medium transition-colors duration-200",
                  isActive ? "text-accent" : "text-subdued hover:text-secondary"
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className="w-[18px] h-[18px]" strokeWidth={isActive ? 2.2 : 1.8} />
                  <span>{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          className={cn(
            "flex flex-col items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-medium transition-colors duration-200",
            NAV_ITEMS.some(
              (item) => !MOBILE_PRIMARY.has(item.to) && location.pathname.startsWith(item.to)
            )
              ? "text-accent"
              : "text-subdued hover:text-secondary"
          )}
          aria-label="More navigation"
        >
          <MoreHorizontal className="w-[18px] h-[18px]" strokeWidth={1.8} />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile "More" sheet — every destination */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative bg-container rounded-t-2xl border-t border-divider p-4 pb-8 space-y-1 finos-dropdown">
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm font-medium">Go to</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 rounded-lg text-secondary hover:text-primary"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileNavOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-primary hover:bg-surface-hover transition-colors"
                >
                  <Icon className="w-4 h-4 text-secondary" />
                  {item.label}
                </Link>
              );
            })}
            <div className="pt-2 mt-2 border-t border-divider">
              <Link
                to="/activity"
                onClick={() => setMobileNavOpen(false)}
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-secondary hover:bg-surface-hover"
              >
                Ingest Activity
              </Link>
            </div>
          </div>
        </div>
      )}
    </div >
  );
}