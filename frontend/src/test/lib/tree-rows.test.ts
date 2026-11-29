//
// Tests the layout of a tree view's rows: that the rows of the sample tree come out with each
// subdirectory before the files of its directory, both in name order, that a run of directories
// that each hold only the next one is one row named with "/", which rows a closed directory hides,
// which piece of tree line each indent column draws and how a focused directory's items and its
// parent are found.
//

import { compareNames, directoryPaths, isAtOrAbove, isLastInDirectory, ITreeRow, directoryItems, initialOpenDirectories, parentDirectory, rowHolding, shownRows, sortedItems, treeGuides, treeRows } from "../../lib/tree-rows";
import { sampleDirectory, sampleFile } from "../../lib/sample-tree";
import { sampleTree } from "../sample-tree";

//
// Returns each row as "depth name" with a "/" after a directory, so a test can compare the whole
// layout at a glance.
//
function rowLines(rows: ITreeRow[]): string[] {
    return rows.map(row => {
        let marker = "";
        if (row.isDirectory) {
            marker = "/";
        }
        return `${row.depth} ${row.name}${marker}`;
    });
}

describe("compareNames", () => {
    test("orders names alphabetically whatever their case", () => {
        expect(compareNames(sampleFile("goals.md"), sampleFile("LICENSE"))).toBeLessThan(0);
        expect(compareNames(sampleFile("README.md"), sampleFile("LICENSE"))).toBeGreaterThan(0);
        expect(compareNames(sampleFile("a"), sampleFile("a"))).toBe(0);
    });
});

describe("sortedItems", () => {
    test("puts the directories first and then the files, both in name order", () => {
        const names = sortedItems(sampleTree()).map(item => item.name);
        expect(names).toEqual(["docs", "frontend", "goals.md", "LICENSE", "README.md"]);
    });
});

describe("treeRows", () => {
    test("lays out each subdirectory before the files of its directory, both in name order, with a run of single directories as one row", () => {
        expect(rowLines(treeRows(sampleTree()))).toEqual([
            "0 docs/",
            "1 spec/",
            "2 index.md",
            "1 README.md",
            "0 frontend/src/components/",
            "1 tip.tsx",
            "1 tree-view.tsx",
            "0 goals.md",
            "0 LICENSE",
            "0 README.md",
        ]);
    });

    test("gives a run of directories the last directory's path, and every other row its item's path", () => {
        const paths = treeRows(sampleTree()).map(row => row.path);
        expect(paths).toEqual([
            "docs",
            "docs/spec",
            "docs/spec/index.md",
            "docs/README.md",
            "frontend/src/components",
            "frontend/src/components/tip.tsx",
            "frontend/src/components/tree-view.tsx",
            "goals.md",
            "LICENSE",
            "README.md",
        ]);
    });

    test("stops a run at a directory that holds a file beside its directory", () => {
        const items = [
            sampleDirectory("a", [
                sampleDirectory("a/b", [
                    sampleDirectory("a/b/c", []),
                    sampleFile("a/b/file"),
                ]),
            ]),
        ];
        expect(rowLines(treeRows(items))).toEqual(["0 a/b/", "1 c/", "1 file"]);
    });

    test("stops a run at a directory that holds a single file", () => {
        const items = [
            sampleDirectory("a", [
                sampleFile("a/file"),
            ]),
        ];
        expect(rowLines(treeRows(items))).toEqual(["0 a/", "1 file"]);
    });

    test("draws a directory whose items are not read as one row", () => {
        expect(rowLines(treeRows([sampleDirectory("empty", [])]))).toEqual(["0 empty/"]);
    });

    test("has no rows for no items", () => {
        expect(treeRows([])).toEqual([]);
    });
});

describe("shownRows", () => {
    test("shows every row when every directory is open", () => {
        const rows = treeRows(sampleTree());
        expect(shownRows(rows, new Set(directoryPaths(rows)))).toEqual(rows);
    });

    test("shows only the top rows when every directory is closed", () => {
        expect(rowLines(shownRows(treeRows(sampleTree()), new Set()))).toEqual([
            "0 docs/",
            "0 frontend/src/components/",
            "0 goals.md",
            "0 LICENSE",
            "0 README.md",
        ]);
    });

    test("hides the rows inside a closed directory and keeps the closed directory's own row", () => {
        const rows = treeRows(sampleTree());
        expect(rowLines(shownRows(rows, new Set(["docs", "frontend/src/components"])))).toEqual([
            "0 docs/",
            "1 spec/",
            "1 README.md",
            "0 frontend/src/components/",
            "1 tip.tsx",
            "1 tree-view.tsx",
            "0 goals.md",
            "0 LICENSE",
            "0 README.md",
        ]);
    });

    test("hides an open directory's rows inside a closed directory", () => {
        const rows = treeRows(sampleTree());
        expect(rowLines(shownRows(rows, new Set(["docs/spec"])))).toEqual([
            "0 docs/",
            "0 frontend/src/components/",
            "0 goals.md",
            "0 LICENSE",
            "0 README.md",
        ]);
    });
});

describe("directoryPaths", () => {
    test("returns the path of every directory row, a run of directories once", () => {
        expect(directoryPaths(treeRows(sampleTree()))).toEqual(["docs", "docs/spec", "frontend/src/components"]);
    });
});

describe("initialOpenDirectories", () => {
    test("opens every directory when the tree starts open", () => {
        expect([...initialOpenDirectories(sampleTree(), true)]).toEqual(["docs", "docs/spec", "frontend/src/components"]);
    });

    test("opens no directory when the tree starts collapsed", () => {
        expect(initialOpenDirectories(sampleTree(), false).size).toBe(0);
    });
});

describe("treeGuides", () => {
    test("draws a line where an outer directory carries on, a junction beside an item with more after it and a corner beside the last item", () => {
        expect(treeGuides(treeRows(sampleTree()))).toEqual([
            [],
            ["tee"],
            ["line", "corner"],
            ["corner"],
            [],
            ["tee"],
            ["corner"],
            [],
            [],
            [],
        ]);
    });

    test("draws no line in a column whose directory has no more items", () => {
        const items = [
            sampleDirectory("a", [
                sampleDirectory("a/b", [
                    sampleFile("a/b/one"),
                    sampleFile("a/b/two"),
                ]),
                sampleDirectory("a/a2", []),
            ]),
        ];
        const rows = treeRows(items);
        expect(rowLines(rows)).toEqual(["0 a/", "1 a2/", "1 b/", "2 one", "2 two"]);
        expect(treeGuides(rows)).toEqual([[], ["tee"], ["corner"], ["none", "tee"], ["none", "corner"]]);
    });

    test("draws a line down every column whose directory carries on", () => {
        const items = [
            sampleDirectory("a", [
                sampleFile("a/first"),
                sampleDirectory("a/b", [
                    sampleDirectory("a/b/c", [
                        sampleFile("a/b/c/one"),
                    ]),
                    sampleFile("a/b/two"),
                ]),
            ]),
        ];
        const rows = treeRows(items);
        expect(rowLines(rows)).toEqual(["0 a/", "1 b/", "2 c/", "3 one", "2 two", "1 first"]);
        expect(treeGuides(rows)).toEqual([[], ["tee"], ["line", "tee"], ["line", "line", "corner"], ["line", "corner"], ["corner"]]);
    });

    test("draws no lines for no rows", () => {
        expect(treeGuides([])).toEqual([]);
    });
});

describe("isLastInDirectory", () => {
    test("is true for the last row of its directory and false for a row with more after it", () => {
        const rows = treeRows(sampleTree());
        expect(isLastInDirectory(rows, 1)).toBe(false);
        expect(isLastInDirectory(rows, 2)).toBe(true);
        expect(isLastInDirectory(rows, 3)).toBe(true);
        expect(isLastInDirectory(rows, 9)).toBe(true);
    });
});

describe("directoryItems", () => {
    test("returns the top items for the top of the tree", () => {
        const items = sampleTree();
        expect(directoryItems(items, "")).toBe(items);
    });

    test("returns the items inside a directory at the top", () => {
        expect(directoryItems(sampleTree(), "docs").map(item => item.path)).toEqual(["docs/README.md", "docs/spec"]);
    });

    test("returns the items inside a deeper directory, inside a run of directories too", () => {
        expect(directoryItems(sampleTree(), "docs/spec").map(item => item.path)).toEqual(["docs/spec/index.md"]);
        expect(directoryItems(sampleTree(), "frontend/src").map(item => item.path)).toEqual(["frontend/src/components"]);
    });

    test("returns no items for a path that matches no directory", () => {
        expect(directoryItems(sampleTree(), "missing")).toEqual([]);
        expect(directoryItems(sampleTree(), "docs/missing")).toEqual([]);
    });
});

describe("isAtOrAbove", () => {
    test("is true for the directory itself and a directory that holds it", () => {
        const docs = sampleDirectory("docs", []);
        expect(isAtOrAbove(docs, "docs")).toBe(true);
        expect(isAtOrAbove(docs, "docs/spec")).toBe(true);
    });

    test("is false for a file, another directory and a directory whose name only starts the same", () => {
        expect(isAtOrAbove(sampleFile("docs"), "docs")).toBe(false);
        expect(isAtOrAbove(sampleDirectory("docs", []), "frontend")).toBe(false);
        expect(isAtOrAbove(sampleDirectory("doc", []), "docs/spec")).toBe(false);
    });
});

describe("parentDirectory", () => {
    test("returns the directory above, or the top of the tree for a directory at the top", () => {
        expect(parentDirectory("frontend/src/components")).toBe("frontend/src");
        expect(parentDirectory("docs")).toBe("");
    });
});

describe("rowHolding", () => {
    test("returns the row of the directory itself", () => {
        expect(rowHolding(treeRows(sampleTree()), "docs")).toBe("docs");
    });

    test("returns the row of a run of directories that holds the directory", () => {
        expect(rowHolding(treeRows(directoryItems(sampleTree(), "")), "frontend/src")).toBe("frontend/src/components");
    });

    test("returns undefined when no row holds the directory", () => {
        expect(rowHolding(treeRows(sampleTree()), "missing")).toBeUndefined();
    });
});
