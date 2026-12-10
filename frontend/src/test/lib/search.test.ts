//
// Tests the search of lists and trees: the key that starts search mode, when a search is applied,
// the match of a row's text, the files a search keeps, the text the search box shows about the
// matches, the rows of a tree a search keeps with the directories above them and the selection a
// search leaves.
//

import { ISearchKeyPress, isSearchApplied, isSearchKey, matchesSearch, matchingFiles, searchResultText, searchTreeRows, selectionInMatches } from "../../lib/search";
import { treeRows } from "../../lib/tree-rows";
import { sampleTree } from "../sample-tree";

//
// Makes a key press of `key` with the modifiers `held` names, such as "ctrlKey", held.
//
function keyPress(key: string, held: string[]): ISearchKeyPress {
    return {
        key,
        ctrlKey: held.includes("ctrlKey"),
        metaKey: held.includes("metaKey"),
        altKey: held.includes("altKey"),
        shiftKey: held.includes("shiftKey"),
    };
}

describe("isSearchKey", () => {
    test("is Ctrl+F or Cmd+F in either case", () => {
        expect(isSearchKey(keyPress("f", ["ctrlKey"]))).toBe(true);
        expect(isSearchKey(keyPress("F", ["ctrlKey"]))).toBe(true);
        expect(isSearchKey(keyPress("f", ["metaKey"]))).toBe(true);
    });

    test("is not F alone, another letter or F with Alt or Shift held", () => {
        expect(isSearchKey(keyPress("f", []))).toBe(false);
        expect(isSearchKey(keyPress("g", ["ctrlKey"]))).toBe(false);
        expect(isSearchKey(keyPress("f", ["ctrlKey", "altKey"]))).toBe(false);
        expect(isSearchKey(keyPress("f", ["ctrlKey", "shiftKey"]))).toBe(false);
    });
});

describe("isSearchApplied", () => {
    test("is true for a query with more than spaces", () => {
        expect(isSearchApplied("main")).toBe(true);
        expect(isSearchApplied("")).toBe(false);
        expect(isSearchApplied("   ")).toBe(false);
    });
});

describe("matchesSearch", () => {
    test("matches text that holds the query, ignoring case and the spaces around the query", () => {
        expect(matchesSearch("Fix the Tree View", "tree")).toBe(true);
        expect(matchesSearch("Fix the Tree View", " TREE VIEW ")).toBe(true);
        expect(matchesSearch("Fix the Tree View", "list")).toBe(false);
    });

    test("matches every text with an empty query", () => {
        expect(matchesSearch("anything", "")).toBe(true);
    });
});

describe("matchingFiles", () => {
    test("keeps the files whose path, name or directory, holds the query, in their order", () => {
        const files = [
            {
                path: "frontend/src/main.tsx",
            },
            {
                path: "docs/setup.md",
            },
            {
                path: "README.md",
            },
        ];
        expect(matchingFiles(files, ".md").map(file => file.path)).toEqual(["docs/setup.md", "README.md"]);
        expect(matchingFiles(files, "FRONTEND").map(file => file.path)).toEqual(["frontend/src/main.tsx"]);
        expect(matchingFiles(files, "nothing here")).toEqual([]);
        expect(matchingFiles(files, "")).toEqual(files);
    });
});

describe("searchResultText", () => {
    test("counts the matches out of the rows searched, or shows No matches when none match", () => {
        expect(searchResultText(3, 40)).toBe("3 of 40");
        expect(searchResultText(0, 40)).toBe("No matches");
    });
});

describe("searchTreeRows", () => {
    test("keeps each matching file with the directories above it", () => {
        const search = searchTreeRows(treeRows(sampleTree()), "tip");
        expect(search.matchPaths).toEqual(["frontend/src/components/tip.tsx"]);
        expect(search.rows.map(row => row.path)).toEqual(["frontend/src/components", "frontend/src/components/tip.tsx"]);
    });

    test("keeps a matching file deeper down with every directory above it, and a matching directory", () => {
        const search = searchTreeRows(treeRows(sampleTree()), "index");
        expect(search.matchPaths).toEqual(["docs/spec/index.md"]);
        expect(search.rows.map(row => row.path)).toEqual(["docs", "docs/spec", "docs/spec/index.md"]);
        const directorySearch = searchTreeRows(treeRows(sampleTree()), "SPEC");
        expect(directorySearch.matchPaths).toEqual(["docs/spec"]);
        expect(directorySearch.rows.map(row => row.path)).toEqual(["docs", "docs/spec"]);
    });

    test("keeps every matching row in the tree's order and a directory only once", () => {
        const search = searchTreeRows(treeRows(sampleTree()), ".md");
        expect(search.matchPaths).toEqual(["docs/spec/index.md", "docs/README.md", "goals.md", "README.md"]);
        expect(search.rows.map(row => row.path)).toEqual(["docs", "docs/spec", "docs/spec/index.md", "docs/README.md", "goals.md", "README.md"]);
    });

    test("keeps no row when none matches, and every row for an empty query", () => {
        const rows = treeRows(sampleTree());
        expect(searchTreeRows(rows, "nothing here")).toEqual({
            rows: [],
            matchPaths: [],
        });
        expect(searchTreeRows(rows, "").rows).toEqual(rows);
    });
});

describe("selectionInMatches", () => {
    test("keeps a selection the search matches and drops one it hides", () => {
        expect(selectionInMatches("b", ["a", "b"])).toBe("b");
        expect(selectionInMatches("c", ["a", "b"])).toBeUndefined();
        expect(selectionInMatches(undefined, ["a", "b"])).toBeUndefined();
    });
});
