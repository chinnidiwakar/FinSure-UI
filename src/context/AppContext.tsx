import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { finosApi } from "@/api/client";
import type { PersonInfo } from "@/api/types";
import { currentMonthKey } from "@/lib/format";
import { createMoneyFormatters, type MoneyFormatters } from "@/lib/privacy";

export type PeriodOption = "1M" | "3M" | "6M" | "YTD" | "1Y" | "ALL";

interface AppContextValue {
  user: PersonInfo | null;
  isLoadingAuth: boolean;
  refetchAuth: () => Promise<PersonInfo | null>;
  logout: () => Promise<void>;
  theme: "light" | "dark";
  themeSwitchingEnabled: boolean;
  toggleTheme: () => void;
  privacyMode: boolean;
  togglePrivacyMode: () => void;
  accountSidebarOpen: boolean;
  setAccountSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>;
  mobileSidebarOpen: boolean;
  setMobileSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>;
  period: PeriodOption;
  setPeriod: (p: PeriodOption) => void;
  selectedMonth: string;
  setSelectedMonth: (m: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function readSavedTheme(): "light" | "dark" {
  const saved = localStorage.getItem("finsure_theme");
  if (saved === "dark" || saved === "light") return saved;
  return "dark";
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();

  const [themePreference, setThemePreference] = useState<"light" | "dark">(readSavedTheme);

  const [privacyMode, setPrivacyMode] = useState<boolean>(() => {
    return localStorage.getItem("finsure_privacy") === "true";
  });

  const [accountSidebarOpen, setAccountSidebarOpen] = useState<boolean>(() => {
    const saved = localStorage.getItem("finsure_sidebar");
    return saved !== "false";
  });
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [period, setPeriod] = useState<PeriodOption>("6M");
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey());

  const { data: appearance } = useQuery({
    queryKey: ["appearance"],
    queryFn: finosApi.appearanceSettings,
    retry: false,
    staleTime: 15_000,
  });

  // Fail closed until the server policy loads: stay dark and hide the toggle.
  const themeSwitchingEnabled = appearance?.theme_switching_enabled === true;
  const theme: "light" | "dark" = themeSwitchingEnabled ? themePreference : "dark";

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("finsure_theme", themePreference);
  }, [themePreference]);

  useEffect(() => {
    localStorage.setItem("finsure_privacy", String(privacyMode));
  }, [privacyMode]);

  useEffect(() => {
    localStorage.setItem("finsure_sidebar", String(accountSidebarOpen));
  }, [accountSidebarOpen]);

  const { data: user = null, isLoading: isLoadingAuth, refetch } = useQuery({
    queryKey: ["auth", "me"],
    queryFn: finosApi.me,
    retry: false,
    staleTime: 60_000,
    // Session identity is not data worth keeping once nothing is watching it.
    gcTime: 0,
  });

  const refetchAuth = async () => {
    const result = await refetch();
    return result.data ?? null;
  };

  const logout = async () => {
    try {
      await finosApi.logout();
    } finally {
      queryClient.setQueryData(["auth", "me"], null);
      queryClient.clear();
    }
  };

  const toggleTheme = () => {
    if (!themeSwitchingEnabled) return;
    setThemePreference((t) => (t === "light" ? "dark" : "light"));
  };
  const togglePrivacyMode = () => setPrivacyMode((p) => !p);

  return (
    <AppContext.Provider
      value={{
        user,
        isLoadingAuth,
        refetchAuth,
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
        period,
        setPeriod,
        selectedMonth,
        setSelectedMonth,
      }}
    >
      <div className={privacyMode ? "privacy-blur" : ""}>{children}</div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}

/** Non-throwing accessor for render helpers that may run outside AppProvider in tests. */
export function usePrivacyMode(): boolean {
  return useContext(AppContext)?.privacyMode ?? false;
}

/** Privacy-aware currency/percent formatters for charts, tooltips and accessible labels. */
export function useMoney(): MoneyFormatters {
  const masked = usePrivacyMode();
  return useMemo(() => createMoneyFormatters(masked), [masked]);
}
