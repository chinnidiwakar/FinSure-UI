import React, { createContext, useContext } from "react";
import type { WidgetHeight, WidgetWidth } from "@/lib/dashboardLayout";

export interface DashboardWidgetChrome {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  controls?: React.ReactNode;
  width: WidgetWidth;
  height: WidgetHeight;
  customize: boolean;
}

const DEFAULT_CHROME: DashboardWidgetChrome = {
  open: true,
  onOpenChange: () => {},
  width: "full",
  height: "standard",
  customize: false,
};

const DashboardWidgetContext = createContext<DashboardWidgetChrome>(DEFAULT_CHROME);

export const DashboardWidgetChromeProvider = DashboardWidgetContext.Provider;

export function useDashboardWidgetChrome(): DashboardWidgetChrome {
  return useContext(DashboardWidgetContext);
}
