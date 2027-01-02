import { useState } from "react";
import { DashboardWidgetChromeProvider } from "@/components/dashboard/DashboardWidgetContext";

/** Gives a Dashboard widget a working collapse header inside Reports (no size/hide controls). */
export function ReportWidgetHost({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <DashboardWidgetChromeProvider
      value={{
        open,
        onOpenChange: setOpen,
        width: "full",
        height: "standard",
        customize: false,
      }}
    >
      {children}
    </DashboardWidgetChromeProvider>
  );
}
