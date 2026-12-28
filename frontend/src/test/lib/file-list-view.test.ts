//
// Tests the file list views: the view T moves to from each view, the view read from Graft's state
// file, the tree of a file list's files, the entries the tree draws with their rows, tree lines
// and open directories, and the files in the order each view lists them.
//

import { childDirectory, DEFAULT_FILE_LIST_VIEW, fileTreeEntries, fileTreeItems, filesInViewOrder, FILE_LIST_VIEWS, IFileTreeFile, ITreeDirectory, newTreeDirectory, nextFileListView, savedFileListView, treeItemsOf } from "../../lib/file-list-view";

describe("nextFileListView", () => {
    test("moves from full paths to columns of file name and directory to a tree and back to full paths", () => {
        expect(nextFileListView("paths")).toBe("columns");
        expect(nextFileListView("columns")).toBe("tree");
        expect(nextFileListView("tree")).toBe("paths");
    });
});

describe("FILE_LIST_VIEWS and DEFAULT_FILE_LIST_VIEW", () => {
    test("lists the three views in the order T moves through them, with the tree as the default", () => {
        expect(FILE_LIST_VIEWS).toEqual(["paths", "columns", "tree"]);
        expect(DEFAULT_FILE_LIST_VIEW).toBe("tree");
    });
});

describe("savedFileListView", () => {
    test("returns the view the state file holds and the tree for any other value", () => {
        expect(savedFileListView("paths")).toBe("paths");
        expect(savedFileListView("columns")).toBe("columns");
        expect(savedFileListView("tree")).toBe("tree");
        expect(savedFileListView(undefined)).toBe("tree");
        expect(savedFileListView("sideways")).toBe("tree");
        expect(savedFileListView(3)).toBe("tree");
        expect(savedFileListView(null)).toBe("tree");
    });
});

describe("newTreeDirectory and childDirectory", () => {
    test("makes the top of the tree and the directories inside it, each at its path, made once", () => {
        const root = newTreeDirectory();
        expect(root.path).toBe("");
        expect(root.name).toBe("");
        expect(root.files).toEqual([]);
        const docs = childDirectory(root, "docs");
        expect(docs.path).toBe("docs");
        expect(docs.name).toBe("docs");
        expect(childDirectory(root, "docs")).toBe(docs);
        const inner = childDirectory(docs, "pages");
        expect(inner.path).toBe("docs/pages");
        expect(docs.directories.get("pages")).toBe(inner);
    });
});

describe("treeItemsOf", () => {
    test("returns each directory inside as an item with its own tree under it, then each file as an item named with the file's name", () => {
        const directory: ITreeDirectory = {
            path: "src",
            name: "src",
            directories: new Map([
                ["lib", {
                    path: "src/lib",
                    name: "lib",
                    directories: new Map(),
                    files: ["src/lib/tree.ts"],
                }],
            ]),
            files: ["src/main.ts"],
        };
        expect(treeItemsOf(directory)).toEqual([
            {
                path: "src/lib",
                name: "lib",
                isDirectory: true,
                items: [{
                    path: "src/lib/tree.ts",
                    name: "tree.ts",
                    isDirectory: false,
                    items: [],
                }],
            },
            {
                path: "src/main.ts",
                name: "main.ts",
                isDirectory: false,
                items: [],
            },
        ]);
    });
});

describe("fileTreeItems", () => {
    test("lays the paths out as the tree's items, each path's directories built under the top of the tree", () => {
        expect(fileTreeItems(["docs/guide.md", "README.md", "src/lib/tree.ts"])).toEqual([
            {
                path: "docs",
                name: "docs",
                isDirectory: true,
                items: [{
                    path: "docs/guide.md",
                    name: "guide.md",
                    isDirectory: false,
                    items: [],
                }],
            },
            {
                path: "src",
                name: "src",
                isDirectory: true,
                items: [{
                    path: "src/lib",
                    name: "lib",
                    isDirectory: true,
                    items: [{
                        path: "src/lib/tree.ts",
                        name: "tree.ts",
                        isDirectory: false,
                        items: [],
                    }],
                }],
            },
            {
                path: "README.md",
                name: "README.md",
                isDirectory: false,
                items: [],
            },
        ]);
    });
});

describe("fileTreeEntries", () => {
    const files: IFileTreeFile[] = [
        {
            path: "docs/guide.md",
        },
        {
            path: "README.md",
        },
    ];

    test("lays the files out as the tree's rows with every directory open, each row with its tree lines and each file's row with its file", () => {
        const entries = fileTreeEntries(files, new Set());
        expect(entries.map(entry => entry.row)).toEqual([
            {
                isDirectory: true,
                path: "docs",
                name: "docs",
                depth: 0,
            },
            {
                isDirectory: false,
                path: "docs/guide.md",
                name: "guide.md",
                depth: 1,
            },
            {
                isDirectory: false,
                path: "README.md",
                name: "README.md",
                depth: 0,
            },
        ]);
        expect(entries[0].file).toBeUndefined();
        expect(entries[0].directoryIsOpen).toBe(true);
        expect(entries[0].guides).toEqual([]);
        expect(entries[1].file).toEqual({
            path: "docs/guide.md",
        });
        expect(entries[1].directoryIsOpen).toBe(false);
        expect(entries[1].guides).toEqual(["corner"]);
        expect(entries[2].file).toEqual({
            path: "README.md",
        });
        expect(entries[2].directoryIsOpen).toBe(false);
        expect(entries[2].guides).toEqual([]);
    });

    test("shows a run of directories that each hold only the next one as one row", () => {
        const entries = fileTreeEntries([{
            path: "src/lib/deep/tree.ts",
        }], new Set());
        expect(entries.map(entry => entry.row)).toEqual([
            {
                isDirectory: true,
                path: "src/lib/deep",
                name: "src/lib/deep",
                depth: 0,
            },
            {
                isDirectory: false,
                path: "src/lib/deep/tree.ts",
                name: "tree.ts",
                depth: 1,
            },
        ]);
    });

    test("hides the rows inside a collapsed directory and leaves the directory's own row", () => {
        const entries = fileTreeEntries(files, new Set(["docs"]));
        expect(entries.map(entry => entry.row.path)).toEqual(["docs", "README.md"]);
        expect(entries[0].directoryIsOpen).toBe(false);
    });

    test("hides the whole of a collapsed run of directories", () => {
        const entries = fileTreeEntries([{
            path: "src/lib/deep/tree.ts",
        }], new Set(["src/lib/deep"]));
        expect(entries.map(entry => entry.row.path)).toEqual(["src/lib/deep"]);
    });
});

describe("filesInViewOrder", () => {
    const files: IFileTreeFile[] = [
        {
            path: "README.md",
        },
        {
            path: "docs/guide.md",
        },
        {
            path: "notes.txt",
        },
    ];

    test("returns the files as they are for the full paths and columns views", () => {
        expect(filesInViewOrder(files, "paths")).toBe(files);
        expect(filesInViewOrder(files, "columns")).toBe(files);
    });

    test("returns the files in the tree's row order for the tree view, each directory's files before the files at the top of the tree", () => {
        expect(filesInViewOrder(files, "tree").map(file => file.path)).toEqual(["docs/guide.md", "notes.txt", "README.md"]);
    });
});
