import { AssetView } from "./asset-manager.utils";

export interface FolderTreeNode {
  path: string;
  name: string;
  depth: number;
  hasChildren: boolean;
  expanded: boolean;
  directCount: number;
  totalCount: number;
}

export interface SubfolderCard {
  path: string;
  name: string;
  itemCount: number;
}

export function normalizeFolderPath(raw?: string | null): string {
  if (!raw || !raw.trim()) {
    return "";
  }
  return raw
    .trim()
    .replace(/\\/g, "/")
    .split("/")
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s !== "." && s !== "..")
    .join("/");
}

export function getFolderName(path: string): string {
  const normalized = normalizeFolderPath(path);
  if (!normalized) {
    return "";
  }
  const idx = normalized.lastIndexOf("/");
  return idx === -1 ? normalized : normalized.substring(idx + 1);
}

export function getParentFolderPath(path: string): string {
  const normalized = normalizeFolderPath(path);
  if (!normalized) {
    return "";
  }
  const idx = normalized.lastIndexOf("/");
  return idx === -1 ? "" : normalized.substring(0, idx);
}

export function getBreadcrumbSegments(
  path: string,
): { label: string; path: string }[] {
  const normalized = normalizeFolderPath(path);
  if (!normalized) {
    return [];
  }
  const parts = normalized.split("/");
  const result: { label: string; path: string }[] = [];
  let acc = "";
  for (const part of parts) {
    acc = acc ? `${acc}/${part}` : part;
    result.push({ label: part, path: acc });
  }
  return result;
}

export function isSameOrDescendantFolder(
  folder: string | undefined | null,
  targetFolder: string,
): boolean {
  const f = normalizeFolderPath(folder);
  const t = normalizeFolderPath(targetFolder);
  if (!t) {
    return true;
  }
  if (!f) {
    return false;
  }
  return (
    f.toLowerCase() === t.toLowerCase() ||
    f.toLowerCase().startsWith(t.toLowerCase() + "/")
  );
}

export function isAssetInFolder(
  assetFolder: string | undefined | null,
  currentFolder: string,
  includeSubfolders: boolean,
): boolean {
  const af = normalizeFolderPath(assetFolder);
  const cf = normalizeFolderPath(currentFolder);
  if (includeSubfolders) {
    return isSameOrDescendantFolder(af, cf);
  }
  return af.toLowerCase() === cf.toLowerCase();
}

export function collectAllFolderPaths(
  explicitFolders: string[],
  assets: { folder?: string | null }[],
): string[] {
  const byLower = new Map<string, string>();
  const addWithAncestors = (raw?: string | null) => {
    const normalized = normalizeFolderPath(raw);
    if (!normalized) {
      return;
    }
    const parts = normalized.split("/");
    let acc = "";
    for (const part of parts) {
      acc = acc ? `${acc}/${part}` : part;
      const key = acc.toLowerCase();
      if (!byLower.has(key)) {
        byLower.set(key, acc);
      }
    }
  };

  for (const f of explicitFolders || []) {
    addWithAncestors(f);
  }
  for (const a of assets || []) {
    addWithAncestors(a.folder);
  }

  return Array.from(byLower.values()).sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: "base", numeric: true }),
  );
}

export function buildFolderTreeNodes(
  allFolders: string[],
  assets: AssetView[],
  expandedFolders: ReadonlySet<string>,
): FolderTreeNode[] {
  const canonicalFolders = collectAllFolderPaths(allFolders, assets);
  const childrenByParent = new Map<string, string[]>();

  for (const path of canonicalFolders) {
    const parent = getParentFolderPath(path).toLowerCase();
    const list = childrenByParent.get(parent) || [];
    list.push(path);
    childrenByParent.set(parent, list);
  }

  const directCounts = new Map<string, number>();
  for (const asset of assets) {
    const key = normalizeFolderPath(asset.folder).toLowerCase();
    directCounts.set(key, (directCounts.get(key) || 0) + 1);
  }

  const totalCounts = new Map<string, number>();
  for (const path of canonicalFolders) {
    const lower = path.toLowerCase();
    let total = 0;
    for (const [assetFolderLower, count] of directCounts.entries()) {
      if (
        assetFolderLower === lower ||
        assetFolderLower.startsWith(lower + "/")
      ) {
        total += count;
      }
    }
    totalCounts.set(lower, total);
  }

  const nodes: FolderTreeNode[] = [];
  const visit = (parentLower: string, depth: number) => {
    const children = (childrenByParent.get(parentLower) || [])
      .slice()
      .sort((a, b) =>
        getFolderName(a).localeCompare(getFolderName(b), undefined, {
          sensitivity: "base",
          numeric: true,
        }),
      );
    for (const path of children) {
      const lower = path.toLowerCase();
      const childList = childrenByParent.get(lower) || [];
      const expanded = expandedFolders.has(path) || expandedFolders.has(lower);
      nodes.push({
        path,
        name: getFolderName(path),
        depth,
        hasChildren: childList.length > 0,
        expanded,
        directCount: directCounts.get(lower) || 0,
        totalCount: totalCounts.get(lower) || 0,
      });
      if (childList.length > 0 && expanded) {
        visit(lower, depth + 1);
      }
    }
  };

  visit("", 0);
  return nodes;
}

export function getDirectSubfolders(
  currentFolder: string,
  allFolders: string[],
  assets: AssetView[],
): SubfolderCard[] {
  const canonicalFolders = collectAllFolderPaths(allFolders, assets);
  const currentNorm = normalizeFolderPath(currentFolder);
  const currentLower = currentNorm.toLowerCase();

  const directChildren = canonicalFolders.filter(
    (f) => getParentFolderPath(f).toLowerCase() === currentLower,
  );

  return directChildren
    .map((path) => {
      const lower = path.toLowerCase();
      const itemCount = assets.filter((a) => {
        const af = normalizeFolderPath(a.folder).toLowerCase();
        return af === lower || af.startsWith(lower + "/");
      }).length;
      return {
        path,
        name: getFolderName(path),
        itemCount,
      };
    })
    .sort((a, b) =>
      a.name.localeCompare(b.name, undefined, {
        sensitivity: "base",
        numeric: true,
      }),
    );
}
