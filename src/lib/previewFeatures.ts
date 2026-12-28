import { useSyncExternalStore } from "react";

export type PreviewFeatureKey = "compactTransactions" | "chartDataTables";

export interface PreviewFeatureDefinition {
  key: PreviewFeatureKey;
  label: string;
  description: string;
  defaultEnabled: boolean;
}

export const PREVIEW_FEATURES: PreviewFeatureDefinition[] = [
  {
    key: "compactTransactions",
    label: "Compact transaction rows",
    description: "Slimmer two-line transaction rows with the density toggle in Transactions.",
    defaultEnabled: true,
  },
  {
    key: "chartDataTables",
    label: "Chart data tables",
    description: "Expandable numeric tables under charts for keyboard and screen-reader access.",
    defaultEnabled: true,
  },
];

export type PreviewFeatureState = Record<PreviewFeatureKey, boolean>;

export const PREVIEW_FEATURES_STORAGE_KEY = "finsure_preview_features";

const DEFAULTS: PreviewFeatureState = PREVIEW_FEATURES.reduce((acc, feature) => {
  acc[feature.key] = feature.defaultEnabled;
  return acc;
}, {} as PreviewFeatureState);

function loadState(): PreviewFeatureState {
  try {
    if (typeof localStorage === "undefined") return { ...DEFAULTS };
    const raw = localStorage.getItem(PREVIEW_FEATURES_STORAGE_KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<Record<PreviewFeatureKey, unknown>>;
    const next = { ...DEFAULTS };
    for (const feature of PREVIEW_FEATURES) {
      const value = parsed?.[feature.key];
      if (typeof value === "boolean") next[feature.key] = value;
    }
    return next;
  } catch {
    return { ...DEFAULTS };
  }
}

let state: PreviewFeatureState = loadState();
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function getPreviewFeatures(): PreviewFeatureState {
  return state;
}

export function isPreviewFeatureEnabled(key: PreviewFeatureKey): boolean {
  return state[key];
}

export function setPreviewFeature(key: PreviewFeatureKey, enabled: boolean): void {
  state = { ...state, [key]: enabled };
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(PREVIEW_FEATURES_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // ignore storage failures
  }
  emit();
}

export function subscribePreviewFeatures(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function usePreviewFeatures(): PreviewFeatureState {
  return useSyncExternalStore(subscribePreviewFeatures, getPreviewFeatures, getPreviewFeatures);
}

export function usePreviewFeature(key: PreviewFeatureKey): boolean {
  return usePreviewFeatures()[key];
}
