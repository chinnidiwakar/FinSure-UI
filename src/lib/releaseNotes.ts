export interface ReleaseHighlight {
  title: string;
  description: string;
}

export interface ReleaseNote {
  version: string;
  title: string;
  subtitle: string;
  highlights: ReleaseHighlight[];
}

export const APP_RELEASE: ReleaseNote = {
  version: "2026.12.28-phase1",
  title: "What's new in FinSure",
  subtitle: "A faster dashboard, denser transactions, and quicker navigation.",
  highlights: [
    {
      title: "Dashboard cards you control",
      description:
        "Collapse, hide, resize, drag or keyboard-reorder dashboard cards. Your layout is remembered on this device.",
    },
    {
      title: "Compact transactions + bulk edit",
      description:
        "Switch between comfortable and compact rows, select transactions across pages, and set a category in one go.",
    },
    {
      title: "Search everything with Cmd/Ctrl+K or /",
      description:
        "Jump to any page, settings section, or quick action from one searchable palette.",
    },
    {
      title: "Smarter charts",
      description:
        "Click donut slices to drill into transactions, drag across net-worth/spending charts to focus a range, and open data tables under charts.",
    },
    {
      title: "Preview features",
      description:
        "Opt in or out of new UI experiments from Settings → Preview features.",
    },
  ],
};

export const RELEASE_SEEN_STORAGE_KEY = "finsure_seen_release";

export function hasSeenRelease(version = APP_RELEASE.version): boolean {
  try {
    if (typeof localStorage === "undefined") return true;
    return localStorage.getItem(RELEASE_SEEN_STORAGE_KEY) === version;
  } catch {
    return true;
  }
}

export function markReleaseSeen(version = APP_RELEASE.version): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(RELEASE_SEEN_STORAGE_KEY, version);
    }
  } catch {
    // ignore storage failures
  }
}
