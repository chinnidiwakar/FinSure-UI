export type CommandGroup = "Pages" | "Settings" | "Actions";

export interface CommandEntry {
  id: string;
  title: string;
  subtitle?: string;
  group: CommandGroup;
  keywords?: string[];
  to?: string;
  actionId?: string;
}

export interface SettingsSearchEntry {
  id: string;
  title: string;
  subtitle: string;
  tab: "account" | "general" | "connections" | "categories" | "ingest" | "access";
  keywords: string[];
}

export const SETTINGS_SEARCH_ENTRIES: SettingsSearchEntry[] = [
  {
    id: "settings-appearance",
    title: "Appearance & Privacy",
    subtitle: "Theme and privacy blur",
    tab: "account",
    keywords: ["theme", "dark", "light", "privacy", "blur"],
  },
  {
    id: "settings-preview",
    title: "Preview features",
    subtitle: "Opt in or out of new UI experiments",
    tab: "general",
    keywords: ["preview", "experimental", "flags", "features"],
  },
  {
    id: "settings-whats-new",
    title: "What's new",
    subtitle: "Release highlights for this version",
    tab: "general",
    keywords: ["release", "changelog", "updates"],
  },
  {
    id: "settings-server",
    title: "FinOS Server",
    subtitle: "Point the UI at a FinOS backend",
    tab: "general",
    keywords: ["server", "url", "backend", "api", "endpoint"],
  },
  {
    id: "settings-password",
    title: "Change Password",
    subtitle: "Update your account password",
    tab: "account",
    keywords: ["password", "security", "credentials"],
  },
  {
    id: "settings-mfa",
    title: "Two-Factor Authentication",
    subtitle: "TOTP MFA and recovery codes",
    tab: "account",
    keywords: ["mfa", "totp", "2fa", "two factor", "authenticator", "security"],
  },
  {
    id: "settings-webpush",
    title: "Web Push Notifications",
    subtitle: "Browser push alerts for statements and bills",
    tab: "account",
    keywords: ["push", "notifications", "vapid", "alerts"],
  },
  {
    id: "settings-users",
    title: "Profiles & Users",
    subtitle: "Manage household profiles",
    tab: "general",
    keywords: ["users", "profiles", "family", "people", "admin"],
  },
  {
    id: "settings-invites",
    title: "Invite Codes",
    subtitle: "Signup invites and signup toggle",
    tab: "general",
    keywords: ["invite", "codes", "signup", "registration"],
  },
  {
    id: "settings-theme-switching",
    title: "Theme switching",
    subtitle: "Admin master control for light and dark mode",
    tab: "general",
    keywords: ["theme", "dark", "light", "admin", "appearance", "switching"],
  },
  {
    id: "settings-backup",
    title: "Backup & Restore",
    subtitle: "Export or import a full ZIP backup",
    tab: "general",
    keywords: ["backup", "restore", "export", "import", "zip"],
  },
  {
    id: "settings-connections",
    title: "Email & Provider Connections",
    subtitle: "Gmail OAuth and bank/provider sync",
    tab: "connections",
    keywords: ["gmail", "google", "oauth", "connections", "email", "sync"],
  },
  {
    id: "settings-statement-passwords",
    title: "Statement Passwords (DOB)",
    subtitle: "PDF unlock passwords",
    tab: "account",
    keywords: ["statement", "password", "dob", "pdf", "unlock"],
  },
  {
    id: "settings-investments",
    title: "Investment Connectors",
    subtitle: "Groww, MFCentral and Zerodha Kite",
    tab: "connections",
    keywords: ["groww", "mfcentral", "zerodha", "kite", "investments", "broker"],
  },
  {
    id: "settings-categories",
    title: "Category Rules",
    subtitle: "Categorization rules and Apply rules + AI",
    tab: "categories",
    keywords: ["categories", "rules", "categorization", "ai", "llm", "merchant"],
  },
  {
    id: "settings-statement-upload",
    title: "Statement Upload",
    subtitle: "Upload bank/credit-card statements",
    tab: "ingest",
    keywords: ["upload", "statement", "pdf", "csv", "xlsx"],
  },
  {
    id: "settings-sms-webhook",
    title: "SMS Webhook",
    subtitle: "SMS ingest status and token",
    tab: "ingest",
    keywords: ["sms", "webhook", "ingest", "key", "token"],
  },
  {
    id: "settings-sms-senders",
    title: "SMS Senders",
    subtitle: "Manage allowed bank sender patterns",
    tab: "ingest",
    keywords: ["sms", "senders", "patterns", "allowlist"],
  },
  {
    id: "settings-mcp",
    title: "MCP Access",
    subtitle: "Agent access token and rotation",
    tab: "access",
    keywords: ["mcp", "agent", "token", "ai", "claude", "oauth"],
  },
];

export function settingsEntriesAsCommands(): CommandEntry[] {
  return SETTINGS_SEARCH_ENTRIES.map((entry) => ({
    id: entry.id,
    title: entry.title,
    subtitle: entry.subtitle,
    group: "Settings",
    keywords: [...entry.keywords, entry.subtitle, entry.tab],
    to: `/settings?tab=${entry.tab}`,
  }));
}

function scoreEntry(entry: CommandEntry, query: string): number {
  const title = entry.title.toLowerCase();
  const subtitle = (entry.subtitle ?? "").toLowerCase();
  const keywords = (entry.keywords ?? []).map((k) => k.toLowerCase());
  if (title === query) return 100;
  if (title.startsWith(query)) return 80;
  if (title.includes(query)) return 60;
  if (keywords.some((k) => k === query)) return 50;
  if (keywords.some((k) => k.startsWith(query))) return 40;
  if (subtitle.includes(query)) return 30;
  if (keywords.some((k) => k.includes(query))) return 20;

  // All query tokens present somewhere (e.g. "sms token").
  const tokens = query.split(/\s+/).filter(Boolean);
  if (tokens.length > 1) {
    const haystack = [title, subtitle, ...keywords].join(" ");
    if (tokens.every((token) => haystack.includes(token))) return 10;
  }
  return 0;
}

export function filterCommands(entries: CommandEntry[], query: string): CommandEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return entries;
  return entries
    .map((entry, index) => ({ entry, index, score: scoreEntry(entry, q) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((item) => item.entry);
}

export function isEditableTarget(target: unknown): boolean {
  if (!target || typeof target !== "object") return false;
  const el = target as { tagName?: string; isContentEditable?: boolean };
  const tag = el.tagName?.toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select") return true;
  return el.isContentEditable === true;
}
