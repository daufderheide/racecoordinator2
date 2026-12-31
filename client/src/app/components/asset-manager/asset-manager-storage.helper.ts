import { AssetLayoutMode } from "@app/models/asset";

export const ASSET_MANAGER_FILTER_STORAGE_KEY = "am_filter_tab";
export const ASSET_MANAGER_FILTER_FALLBACK_STORAGE_KEY = "am_filter_type";
export const ASSET_MANAGER_LAYOUT_STORAGE_KEY = "am_layout_mode";
export const ASSET_MANAGER_FOLDER_STORAGE_KEY = "am_current_folder";
export const ASSET_MANAGER_FLATTEN_STORAGE_KEY = "am_flatten_folders";
export const ASSET_MANAGER_STATS_COLLAPSED_STORAGE_KEY = "am_stats_collapsed";

export type AssetFilterType =
  | "all"
  | "image"
  | "sound"
  | "audio"
  | "image_set"
  | "audio_set";

const VALID_FILTER_TYPES: ReadonlySet<string> = new Set([
  "all",
  "image",
  "sound",
  "audio",
  "image_set",
  "audio_set",
]);

export function loadSavedAssetFilterType(
  fallback: AssetFilterType = "all",
): AssetFilterType {
  try {
    const saved = (localStorage.getItem(ASSET_MANAGER_FILTER_STORAGE_KEY) ||
      localStorage.getItem(
        ASSET_MANAGER_FILTER_FALLBACK_STORAGE_KEY,
      )) as AssetFilterType;
    if (saved && VALID_FILTER_TYPES.has(saved)) {
      return saved;
    }
  } catch {
    // Ignore localStorage errors
  }
  return fallback;
}

export function saveAssetFilterType(type: AssetFilterType): void {
  try {
    localStorage.setItem(ASSET_MANAGER_FILTER_STORAGE_KEY, type);
  } catch {
    // Ignore localStorage errors
  }
}

export function loadSavedAssetLayoutMode(
  fallback: AssetLayoutMode = "medium",
): AssetLayoutMode {
  try {
    const saved = localStorage.getItem(
      ASSET_MANAGER_LAYOUT_STORAGE_KEY,
    ) as AssetLayoutMode;
    if (
      saved === "list" ||
      saved === "small" ||
      saved === "medium" ||
      saved === "large"
    ) {
      return saved;
    }
  } catch {
    // Ignore localStorage errors
  }
  return fallback;
}

export function saveAssetLayoutMode(mode: AssetLayoutMode): void {
  try {
    localStorage.setItem(ASSET_MANAGER_LAYOUT_STORAGE_KEY, mode);
  } catch {
    // Ignore localStorage errors
  }
}

export function loadSavedAssetFolder(fallback: string = ""): string {
  try {
    const saved = localStorage.getItem(ASSET_MANAGER_FOLDER_STORAGE_KEY);
    if (saved !== null) {
      return saved;
    }
  } catch {
    // Ignore localStorage errors
  }
  return fallback;
}

export function saveAssetFolder(folder: string): void {
  try {
    localStorage.setItem(ASSET_MANAGER_FOLDER_STORAGE_KEY, folder);
  } catch {
    // Ignore localStorage errors
  }
}

function loadSavedBoolean(key: string, fallback: boolean = false): boolean {
  try {
    const saved = localStorage.getItem(key);
    if (saved === "true") {
      return true;
    }
    if (saved === "false") {
      return false;
    }
  } catch {
    // Ignore localStorage errors
  }
  return fallback;
}

function saveBoolean(key: string, value: boolean): void {
  try {
    localStorage.setItem(key, value ? "true" : "false");
  } catch {
    // Ignore localStorage errors
  }
}

export function loadSavedFlattenFolders(fallback: boolean = false): boolean {
  return loadSavedBoolean(ASSET_MANAGER_FLATTEN_STORAGE_KEY, fallback);
}

export function saveFlattenFolders(flatten: boolean): void {
  saveBoolean(ASSET_MANAGER_FLATTEN_STORAGE_KEY, flatten);
}

export function loadSavedStatsCollapsed(fallback: boolean = false): boolean {
  return loadSavedBoolean(ASSET_MANAGER_STATS_COLLAPSED_STORAGE_KEY, fallback);
}

export function saveStatsCollapsed(collapsed: boolean): void {
  saveBoolean(ASSET_MANAGER_STATS_COLLAPSED_STORAGE_KEY, collapsed);
}
