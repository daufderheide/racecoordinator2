import { AssetLayoutMode } from "@app/models/asset";

export const ASSET_MANAGER_FILTER_STORAGE_KEY = "am_filter_tab";
export const ASSET_MANAGER_FILTER_FALLBACK_STORAGE_KEY = "am_filter_type";
export const ASSET_MANAGER_LAYOUT_STORAGE_KEY = "am_layout_mode";
export const ASSET_MANAGER_FOLDER_STORAGE_KEY = "am_current_folder";
export const ASSET_MANAGER_FLATTEN_STORAGE_KEY = "am_flatten_folders";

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

export function loadSavedFlattenFolders(fallback: boolean = false): boolean {
  try {
    const saved = localStorage.getItem(ASSET_MANAGER_FLATTEN_STORAGE_KEY);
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

export function saveFlattenFolders(flatten: boolean): void {
  try {
    localStorage.setItem(
      ASSET_MANAGER_FLATTEN_STORAGE_KEY,
      flatten ? "true" : "false",
    );
  } catch {
    // Ignore localStorage errors
  }
}
