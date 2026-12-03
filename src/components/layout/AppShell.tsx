import React from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  PieChart,
  CreditCard,
  CalendarClock,
  BarChart3,
  TrendingUp,
  Settings,
  PanelLeft,
  Eye,
  EyeOff,
  Sun,
  Moon,
  LogOut,
  X,
  ChevronRight,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { AccountSidebar } from "./AccountSidebar";
import { cn } from "@/lib/cn";

const NAV_ITEMS = [
  {
    to: "/",
    label: "Home",
    icon: PieChart,
    end: true,
    activeRing: "ring-1 ring-emerald-500/70 text-emerald-600 dark:text-emerald-400",
    barColor: "bg-emerald-500",
  },
  {
    to: "/transactions",
    label: "Transactions",
    icon: CreditCard,
    activeRing: "ring-1 ring-blue-500/70 text-blue-600 dark:text-blue-400",
    barColor: "bg-blue-500",
  },
  {
    to: "/bills",
    label: "Bills",
    icon: CalendarClock,
    activeRing: "ring-1 ring-amber-500/70 text-amber-600 dark:text-amber-400",
    barColor: "bg-amber-500",
  },
  {
    to: "/reports",
    label: "Reports",
    icon: BarChart3,
    activeRing: "ring-1 ring-violet-500/70 text-violet-600 dark:text-violet-400",
    barColor: "bg-violet-500",
  },
  {
    to: "/portfolio",
    label: "Portfolio",
    icon: TrendingUp,
    activeRing: "ring-1 ring-teal-500/70 text-teal-600 dark:text-teal-400",
    barColor: "bg-teal-500",
  },
  {
    to: "/settings",
    label: "Settings",
    icon: Settings,
    activeRing: "ring-1 ring-rose-500/70 text-rose-600 dark:text-rose-400",
    barColor: "bg-rose-500",
  },
];

function getBreadcrumb(pathname: string): string {
  if (pathname === "/") return "Dashboard";
  if (pathname.startsWith("/transactions")) return "Transactions";
  if (pathname.startsWith("/bills")) return "Bills & Recurring";
  if (pathname.startsWith("/reports")) return "Reports";
  if (pathname.startsWith("/portfolio")) return "Portfolio";
  if (pathname.startsWith("/accounts/")) return "Account Details";
  if (pathname.startsWith("/accounts")) return "Accounts";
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

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen flex bg-surface text-primary">
      {/* Desktop Left Icon Rail (84px, Sure style) */}
      <aside className="hidden lg:flex flex-col justify-between w-[84px] shrink-0 border-r border-divider bg-surface/95 backdrop-blur-xl sticky top-0 h-screen py-4">
        <div className="flex flex-col items-center gap-6">
          {/* Sure-style 2x2 typographic mark */}
          <Link
            to="/"
            className="w-9 h-9 rounded-lg flex flex-col items-center justify-center leading-none font-bold tracking-tighter text-[13px] select-none hover:opacity-80 transition-opacity"
            title="FinSure"
          >
            <div className="flex items-center gap-0.5">
              <span className="text-emerald-600 dark:text-emerald-400">f</span>
              <span className="text-amber-500">i</span>
            </div >
            <div className="flex items-center gap-0.5 -mt-0.5">
              <span className="text-primary">n</span>
              <span className="text-primary">s</span>
            </div >
          </Link>

          <nav className="flex flex-col items-center gap-2 w-full">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  // Enhanced transition classes for smoother hover/active state changes
                  className={({ isActive }) =>
                    cn(
                      "group relative w-full flex flex-col items-center gap-1 py-2 transition-colors duration-200",
                      isActive ? "text-primary" : "text-secondary hover:text-primary"
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span
                          className={cn(
                            "absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-r-full",
                            item.barColor
                          )}
                        />
                      )}
                      <div
                        className={cn(
                          // Added transition duration and ease for smoother hover/active state changes
                          cn("finos-nav-icon w-9 h-9 rounded-xl flex items-center justify-center border border-transparent", isActive ? cn("is-active bg-container shadow-border-xs", item.activeRing) : "group-hover:bg-surface-hover group-hover:border-border-subdued")
                        )}
                      >
                        <Icon className="w-4 h-4" />
                      </div >
                      <span
                        className={cn(
                          "text-[11px] leading-none",
                          isActive ? "font-semibold" : "font-medium"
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
        </div >

        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={handleLogout}
            title={`Signed in as ${user?.name ?? "User"} — Click to sign out`}
            className="w-8 h-8 rounded-full bg-container shadow-border-xs flex items-center justify-center text-[11px] font-semibold text-secondary hover:text-primary hover:bg-container-hover transition-colors"
          >
            {user?.name ? user.name.slice(0, 2).toUpperCase() : "FS"}
          </button>
        </div >
      </aside>

      {/* Desktop Left Account Sidebar (312px, collapsible) */}
      {accountSidebarOpen && (
        <aside className="hidden lg:block w-[312px] shrink-0 border-r border-divider sticky top-0 h-screen overflow-hidden animate-[finsure-enter_260ms_ease-out_both]">
          <AccountSidebar onNewAccount={() => navigate("/accounts?new=1")} />
        </aside>
      )}

      {/* Mobile Account Sidebar Drawer */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" style={{ animation: "finsure-pop 180ms ease-out both" }}>
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <div className="relative w-[300px] max-w-[85vw] h-full bg-surface border-r border-divider z-10 flex flex-col shadow-border-md" style={{ animation: "finsure-enter 240ms cubic-bezier(.2,.75,.25,1) both" }}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-divider">
              <span className="font-semibold text-sm">Accounts</span>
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
        <header className="sticky top-0 z-20 bg-container/85 backdrop-blur-xl border-b border-divider px-4 lg:px-10 py-3.5 flex items-center justify-between gap-4">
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
              className="p-2 rounded-lg text-secondary hover:text-destructive hover:bg-surface-hover transition-colors lg:hidden"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div >
        </header>

        <main className="flex-1 px-4 lg:px-10 py-7 lg:py-8 max-w-[1280px] w-full mx-auto">
          {children}
        </main>
      </div >

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface/90 backdrop-blur-xl border-t border-divider flex items-center justify-around py-2 px-2 shadow-[0_-8px_24px_rgba(16,24,40,0.04)]">
        {NAV_ITEMS.slice(0, 5).map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              // Added transition duration for mobile nav items
              className={({ isActive }) =>
                cn(
                  "flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl text-[10px] font-medium transition-colors duration-200",
                  isActive ? "text-primary" : "text-secondary hover:text-primary"
                )
              }
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div >
  );
}