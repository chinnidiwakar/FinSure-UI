import React, { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  PanelLeft,
  Eye,
  EyeOff,
  Sun,
  Moon,
  LogOut,
  X,
  ChevronRight,
  MoreHorizontal,
  Search,
  UserRound,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { AccountSidebar } from "./AccountSidebar";
import { BrandMark } from "@/components/ds/BrandMark";
import { CommandPalette } from "@/components/ds/CommandPalette";
import { WhatsNewModal } from "@/components/ds/WhatsNewModal";
import { MOBILE_PRIMARY, NAV_ITEMS } from "@/lib/navigation";
import { isEditableTarget } from "@/lib/commandSearch";
import { hasSeenRelease, markReleaseSeen } from "@/lib/releaseNotes";
import { cn } from "@/lib/cn";

function getBreadcrumb(pathname: string): string {
  if (pathname === "/") return "Dashboard";
  if (pathname.startsWith("/transactions")) return "Transactions";
  if (pathname.startsWith("/spend")) return "Spend Analysis";
  if (pathname.startsWith("/bills")) return "Bills & Recurring";
  if (pathname.startsWith("/reports")) return "Reports";
  if (pathname.startsWith("/portfolio")) return "Portfolio";
  if (pathname.startsWith("/accounts/")) return "Account Details";
  if (pathname.startsWith("/accounts")) return "Accounts";
  if (pathname.startsWith("/insurance/")) return "Policy Details";
  if (pathname.startsWith("/insurance")) return "Insurance Vault";
  if (pathname.startsWith("/statements")) return "Statement Vault";
  if (pathname.startsWith("/activity")) return "Ingest Activity";
  if (pathname.startsWith("/mcp-connect")) return "MCP Connect";
  if (pathname.startsWith("/settings")) {
    return new URLSearchParams(window.location.search).get("tab") === "account" ? "You" : "Settings";
  }
  return "FinSure";
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    user,
    logout,
    theme,
    themeSwitchingEnabled,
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
  const onAccountSettings =
    location.pathname.startsWith("/settings") &&
    new URLSearchParams(location.search).get("tab") === "account";
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [whatsNewOpen, setWhatsNewOpen] = useState(false);

  useEffect(() => {
    if (!hasSeenRelease()) setWhatsNewOpen(true);
  }, []);

  useEffect(() => {
    const openWhatsNew = () => setWhatsNewOpen(true);
    window.addEventListener("finsure:open-whats-new", openWhatsNew);
    return () => window.removeEventListener("finsure:open-whats-new", openWhatsNew);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && paletteOpen) {
        setPaletteOpen(false);
        return;
      }
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setPaletteOpen((open) => !open);
        return;
      }
      if (e.key === "/" && !isEditableTarget(e.target) && !paletteOpen) {
        e.preventDefault();
        setPaletteOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [paletteOpen]);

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
            className="rounded-xl hover:opacity-85 transition-opacity"
            title="FinSure — Home"
            aria-label="FinSure home"
          >
            <BrandMark size={38} />
          </Link>

          <nav className="flex flex-col items-center gap-0.5 w-full px-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => {
                    const active = item.to === "/settings" ? isActive && !onAccountSettings : isActive;
                    return cn(
                      "group relative w-full flex flex-col items-center gap-1 py-2 rounded-xl transition-colors duration-200",
                      active ? "text-primary" : "text-subdued hover:text-secondary"
                    );
                  }}
                >
                  {({ isActive }) => {
                    const active = item.to === "/settings" ? isActive && !onAccountSettings : isActive;
                    return (
                    <>
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors duration-200"
                        style={
                          active
                            ? {
                                backgroundColor: `${item.hue}18`,
                                color: item.hue,
                                boxShadow: `inset 0 0 0 1px ${item.hue}33`,
                              }
                            : { color: item.hue }
                        }
                      >
                        <Icon
                          className={cn(
                            "w-[18px] h-[18px] transition-opacity duration-200",
                            active ? "opacity-100" : "opacity-70 group-hover:opacity-100"
                          )}
                          strokeWidth={active ? 2.2 : 1.8}
                        />
                      </div>
                      <span
                        className={cn(
                          "text-micro leading-none tracking-[0.01em]",
                          active ? "font-semibold" : "font-medium text-subdued group-hover:text-secondary"
                        )}
                        style={active ? { color: item.hue } : undefined}
                      >
                        {item.label}
                      </span>
                    </>
                    );
                  }}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col items-center w-full px-2">
          <NavLink
            to="/settings?tab=account"
            title="You"
            aria-label="User settings"
            className={cn(
              "group relative w-full flex flex-col items-center gap-1 py-2 rounded-xl transition-colors duration-200",
              onAccountSettings ? "text-primary" : "text-subdued hover:text-secondary"
            )}
          >
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors duration-200"
              style={
                onAccountSettings
                  ? {
                      backgroundColor: "#73737318",
                      color: "#737373",
                      boxShadow: "inset 0 0 0 1px #73737333",
                    }
                  : { color: "#737373" }
              }
            >
              <UserRound
                className={cn(
                  "w-[18px] h-[18px] transition-opacity duration-200",
                  onAccountSettings ? "opacity-100" : "opacity-70 group-hover:opacity-100"
                )}
                strokeWidth={onAccountSettings ? 2.2 : 1.8}
              />
            </div>
            <span
              className={cn(
                "text-micro leading-none tracking-[0.01em]",
                onAccountSettings ? "font-semibold" : "font-medium text-subdued group-hover:text-secondary"
              )}
              style={onAccountSettings ? { color: "#737373" } : undefined}
            >
              You
            </span>
          </NavLink>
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
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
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

      {/* Main Content Area — unified AMOLED canvas matching sidebar */}
      <div className="flex-1 min-w-0 flex flex-col bg-surface pb-16 lg:pb-0">
        {/* Sticky Top Bar */}
        <header className="sticky top-0 z-20 bg-surface/90 backdrop-blur border-b border-divider px-4 sm:px-6 lg:px-10 py-3 flex items-center justify-between gap-4">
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
              className="finos-header-icon"
              title="Toggle accounts sidebar"
            >
              <span className="finos-header-icon-chip">
                <PanelLeft className="w-4 h-4" />
              </span>
            </button>
            <div className="flex items-center gap-2 text-bodySm min-w-0">
              <Link to="/" className="lg:hidden shrink-0" aria-label="FinSure home">
                <BrandMark size={24} />
              </Link>
              <Link to="/" className="text-secondary hover:text-primary hidden sm:inline">
                Home
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-subdued hidden sm:inline" />
              <span className="font-medium text-primary truncate">
                {onAccountSettings ? "You" : getBreadcrumb(location.pathname)}
              </span>
            </div >
          </div >

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Search pages, settings and actions"
              title="Search (Ctrl/⌘+K or /)"
              className="min-h-11 flex items-center gap-2 px-2.5 rounded-lg text-secondary hover:text-primary hover:bg-surface-hover transition-colors border border-border-subdued bg-container"
            >
              <Search className="w-4 h-4" />
              <span className="hidden xl:inline text-xs font-medium">Search</span>
              <kbd className="hidden xl:inline rounded border border-border-subdued bg-container-inset px-1.5 py-0.5 text-micro font-medium text-subdued">
                ⌘K
              </kbd>
            </button>
            <button
              type="button"
              onClick={togglePrivacyMode}
              title={privacyMode ? "Show balances" : "Hide balances (Privacy mode)"}
              aria-label={privacyMode ? "Show balances" : "Hide balances (Privacy mode)"}
              aria-pressed={privacyMode}
              className="finos-header-icon"
            >
              <span className="finos-header-icon-chip">
                {privacyMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </span>
            </button>
            {themeSwitchingEnabled && (
              <button
                type="button"
                onClick={toggleTheme}
                title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                className="finos-header-icon"
              >
                <span className="finos-header-icon-chip">
                  {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={handleLogout}
              title={user?.name ? `Sign out (${user.name})` : "Sign out"}
              aria-label="Sign out"
              className="finos-header-icon finos-header-icon-logout ml-0.5"
            >
              <span className="finos-header-icon-chip">
                <LogOut className="w-4 h-4" />
              </span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-10 py-7 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div >

      {/* Mobile Bottom Navigation — 5 primary + More + You */}
      <nav className="finos-bottom-nav lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface/95 backdrop-blur border-t border-divider">
        {NAV_ITEMS.filter((item) => MOBILE_PRIMARY.has(item.to)).map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "finos-bottom-nav-item",
                  isActive ? "is-active" : "text-subdued hover:text-secondary"
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className="h-[18px] w-[18px] shrink-0"
                    strokeWidth={isActive ? 2.2 : 1.8}
                    style={{ color: isActive ? item.hue : undefined }}
                  />
                  <span style={isActive ? { color: item.hue } : undefined}>{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          className={cn(
            "finos-bottom-nav-item",
            NAV_ITEMS.some(
              (item) => !MOBILE_PRIMARY.has(item.to) && location.pathname.startsWith(item.to)
            )
              ? "text-accent"
              : "text-subdued hover:text-secondary"
          )}
          aria-label="More navigation"
        >
          <MoreHorizontal className="h-[18px] w-[18px] shrink-0" strokeWidth={1.8} />
          <span>More</span>
        </button>
        <NavLink
          to="/settings?tab=account"
          className={cn(
            "finos-bottom-nav-item",
            onAccountSettings ? "is-active" : "text-subdued hover:text-secondary"
          )}
          aria-label="User settings"
        >
          <UserRound
            className="h-[18px] w-[18px] shrink-0"
            strokeWidth={onAccountSettings ? 2.2 : 1.8}
            style={{ color: onAccountSettings ? "#737373" : undefined }}
          />
          <span style={onAccountSettings ? { color: "#737373" } : undefined}>You</span>
        </NavLink>
      </nav>

      {/* Mobile "More" sheet — every destination */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative bg-container rounded-t-xl border-t border-divider p-4 pb-8 space-y-1 finos-dropdown">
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
                  <span
                    className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${item.hue}18`, color: item.hue }}
                  >
                    <Icon className="w-4 h-4" strokeWidth={2} />
                  </span>
                  {item.label}
                </Link>
              );
            })}
            <div className="pt-2 mt-2 border-t border-divider space-y-1">
              <Link
                to="/settings?tab=account"
                onClick={() => setMobileNavOpen(false)}
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-primary hover:bg-surface-hover transition-colors"
              >
                <span
                  className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                  style={{ backgroundColor: "#73737318", color: "#737373" }}
                >
                  <UserRound className="w-4 h-4" strokeWidth={2} />
                </span>
                You
              </Link>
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

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onOpenWhatsNew={() => {
          setPaletteOpen(false);
          setWhatsNewOpen(true);
        }}
      />
      <WhatsNewModal
        open={whatsNewOpen}
        onClose={() => {
          setWhatsNewOpen(false);
          markReleaseSeen();
        }}
      />
    </div >
  );
}