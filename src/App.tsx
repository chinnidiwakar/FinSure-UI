import React, { useEffect } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { setUnauthorizedHandler } from "@/api/client";
import { AppProvider, useApp } from "@/context/AppContext";
import { AppShell } from "@/components/layout/AppShell";
import { ErrorBoundary } from "@/components/layout/ErrorBoundary";
import { ToastProvider } from "@/components/ds/Toast";
import { BrandMark } from "@/components/ds/BrandMark";
import { LoginPage } from "@/pages/LoginPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { TransactionsPage } from "@/pages/TransactionsPage";
import { AccountsPage } from "@/pages/AccountsPage";
import { AccountDetailPage } from "@/pages/AccountDetailPage";
import { BillsPage } from "@/pages/BillsPage";
import { PortfolioPage } from "@/pages/PortfolioPage";
import { ReportsPage } from "@/pages/ReportsPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { SpendPage } from "@/pages/SpendPage";
import { ActivityPage } from "@/pages/ActivityPage";
import { McpConnectPage } from "@/pages/McpConnectPage";
import { InsurancePage } from "@/pages/InsurancePage";
import { InsuranceDetailPage } from "@/pages/InsuranceDetailPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (!window.location.hash) window.scrollTo({ top: 0, behavior: "auto" });
  }, [pathname]);
  return null;
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoadingAuth } = useApp();

  if (isLoadingAuth) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <BrandMark size={40} />
          <span className="text-xs text-secondary">Loading accounts and balances…</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <AppShell>
      <ErrorBoundary>{children}</ErrorBoundary>
    </AppShell>
  );
}

function ConnectionsRedirect() {
  const { search } = useLocation();
  const extra = search ? `&${search.slice(1)}` : "";
  return <Navigate to={`/settings?tab=connections${extra}`} replace />;
}

export function App() {
  useEffect(() => {
    setUnauthorizedHandler(() => {
      queryClient.clear();
      if (window.location.pathname !== "/login" && window.location.pathname !== "/signup") {
        const from = encodeURIComponent(window.location.pathname + window.location.search);
        window.location.assign(`/login?reason=session_expired&from=${from}`);
      }
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
      <AppProvider>
        <ToastProvider>
          <BrowserRouter>
            <ScrollToTop />
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<LoginPage />} />
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/transactions"
                element={
                  <ProtectedRoute>
                    <TransactionsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/spend"
                element={
                  <ProtectedRoute>
                    <SpendPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/accounts"
                element={
                  <ProtectedRoute>
                    <AccountsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/accounts/:id"
                element={
                  <ProtectedRoute>
                    <AccountDetailPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/bills"
                element={
                  <ProtectedRoute>
                    <BillsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/portfolio"
                element={
                  <ProtectedRoute>
                    <PortfolioPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/reports"
                element={
                  <ProtectedRoute>
                    <ReportsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/activity"
                element={
                  <ProtectedRoute>
                    <ActivityPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/mcp-connect"
                element={
                  <ProtectedRoute>
                    <McpConnectPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute>
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/insurance"
                element={
                  <ProtectedRoute>
                    <InsurancePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/insurance/:id"
                element={
                  <ProtectedRoute>
                    <InsuranceDetailPage />
                  </ProtectedRoute>
                }
              />
              {/* FinOS-compatible redirects so deep links keep working */}
              <Route path="/net-worth" element={<Navigate to="/reports?tab=networth" replace />} />
              <Route path="/upload" element={<Navigate to="/settings?tab=ingest" replace />} />
              <Route path="/dashboard" element={<Navigate to="/" replace />} />
              <Route path="/reconciliation" element={<Navigate to="/reports?tab=reconciliation" replace />} />
              <Route path="/counterparties" element={<Navigate to="/reports?tab=counterparties" replace />} />
              <Route path="/investments/ppf" element={<Navigate to="/portfolio?tab=ppf" replace />} />
              <Route path="/investments/nps" element={<Navigate to="/portfolio?tab=nps" replace />} />
              <Route path="/investments/gold" element={<Navigate to="/portfolio?tab=gold" replace />} />
              <Route path="/investments/*" element={<Navigate to="/portfolio" replace />} />
              <Route path="/categories" element={<Navigate to="/settings?tab=categories" replace />} />
              <Route path="/connections" element={<ConnectionsRedirect />} />
              <Route path="/recurring" element={<Navigate to="/bills?tab=recurring" replace />} />
              <Route path="/*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </ToastProvider>
      </AppProvider>
    </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
