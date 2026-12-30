import {
  buildFolderTreeNodes,
  collectAllFolderPaths,
  getBreadcrumbSegments,
  getDirectSubfolders,
  getFolderName,
  getParentFolderPath,
  isAssetInFolder,
  isSameOrDescendantFolder,
  normalizeFolderPath,
} from "./asset-folder.helper";
import { AssetView } from "./asset-manager.utils";

describe("asset-folder.helper", () => {
  it("should normalize folder paths and strip unsafe segments", () => {
    expect(normalizeFolderPath("")).toBe("");
    expect(normalizeFolderPath("  /Defaults\\Images//Flags/  ")).toBe(
      "Defaults/Images/Flags",
    );
    expect(normalizeFolderPath("Defaults/../Secret/./Ok")).toBe(
      "Defaults/Secret/Ok",
    );
  });

  it("should extract folder names, parents, and breadcrumbs", () => {
    expect(getFolderName("Defaults/Images/Helmets")).toBe("Helmets");
    expect(getParentFolderPath("Defaults/Images/Helmets")).toBe(
      "Defaults/Images",
    );
    expect(getParentFolderPath("Defaults")).toBe("");
    expect(getBreadcrumbSegments("Defaults/Images/Helmets")).toEqual([
      { label: "Defaults", path: "Defaults" },
      { label: "Images", path: "Defaults/Images" },
      { label: "Helmets", path: "Defaults/Images/Helmets" },
    ]);
  });

  it("should match folders in Explorer and flatten modes", () => {
    expect(
      isSameOrDescendantFolder("Defaults/Images/Flags", "Defaults"),
    ).toBeTrue();
    expect(isSameOrDescendantFolder("Defaults", "Defaults/Images")).toBeFalse();
    expect(
      isAssetInFolder("Defaults/Images/Flags", "Defaults/Images", false),
    ).toBeFalse();
    expect(
      isAssetInFolder("Defaults/Images/Flags", "Defaults/Images", true),
    ).toBeTrue();
    expect(isAssetInFolder("", "", false)).toBeTrue();
    expect(isAssetInFolder("Defaults", "", false)).toBeFalse();
    expect(isAssetInFolder("Defaults", "", true)).toBeTrue();
  });

  it("should build hierarchical folder tree nodes and direct subfolders with counts", () => {
    const assets: AssetView[] = [
      {
        id: "1",
        name: "Helmet",
        type: "image",
        size: "1 KB",
        url: "/a/1",
        folder: "Defaults/Images/Helmets",
      },
      {
        id: "2",
        name: "Beep",
        type: "audio",
        size: "1 KB",
        url: "/a/2",
        folder: "Defaults/Audio",
      },
      {
        id: "3",
        name: "RootAsset",
        type: "image",
        size: "1 KB",
        url: "/a/3",
        folder: "",
      },
    ];

    const all = collectAllFolderPaths(["EmptyRoot"], assets);
    expect(all).toEqual([
      "Defaults",
      "Defaults/Audio",
      "Defaults/Images",
      "Defaults/Images/Helmets",
      "EmptyRoot",
    ]);

    const collapsedTree = buildFolderTreeNodes(all, assets, new Set());
    expect(collapsedTree.map((n) => `${n.path}:${n.totalCount}`)).toEqual([
      "Defaults:2",
      "EmptyRoot:0",
    ]);

    const expandedTree = buildFolderTreeNodes(
      all,
      assets,
      new Set(["Defaults", "Defaults/Images"]),
    );
    expect(
      expandedTree.map((n) => `${n.depth}:${n.name}:${n.totalCount}`),
    ).toEqual([
      "0:Defaults:2",
      "1:Audio:1",
      "1:Images:1",
      "2:Helmets:1",
      "0:EmptyRoot:0",
    ]);

    const directSubs = getDirectSubfolders("Defaults", all, assets);
    expect(directSubs).toEqual([
      { path: "Defaults/Audio", name: "Audio", itemCount: 1 },
      { path: "Defaults/Images", name: "Images", itemCount: 1 },
    ]);
  });
});
