//
// Tests the tree view: renders it with the sample tree and checks the rows it shows, that a click
// on a row selects it, that a toggle opens and closes its directory and leaves the selection as it
// was, that Expand all and Collapse all open and close every directory, that Up, Down, E, Space,
// F, U and A each do what the tree keys do, while a tree key held with Ctrl, Alt, Cmd or Shift
// leaves the tree as it was, that a click on a row and Enter on the selected row reach the page and
// that the page picks each row's icon and actions.
//

import { faGitAlt } from "@fortawesome/free-brands-svg-icons";
import { fireEvent, render } from "@testing-library/react";
import { createElement } from "react";
import { TreeView } from "../../components/tree-view";
import { ITreeItem } from "../../lib/tree-rows";
import { sampleTree } from "../sample-tree";

//
// The data-id the tests give the tree.
//
const TREE_ID = "files";

//
// The mocks the tree calls when a row is clicked and when Enter is pressed on the selected row.
//
const onClickRow = jest.fn();
const onEnterRow = jest.fn();

//
// Renders the tree view of `items` and returns the mock it calls with each directory it opens.
//
function renderTree(items: ITreeItem[], isOpenAtStart: boolean): jest.Mock {
    const onOpenDirectory = jest.fn();
    onClickRow.mockClear();
    onEnterRow.mockClear();
    render(createElement(TreeView, {
        dataId: TREE_ID,
        label: "Files",
        items,
        isOpenAtStart,
        onOpenDirectory,
        rowIcon: () => undefined,
        rowActions: () => undefined,
        onClickRow,
        onEnterRow,
    }));
    return onOpenDirectory;
}

//
// Returns the element with the data-id, failing the test when there is none.
//
function elementWithDataId(dataId: string): HTMLElement {
    const element = document.querySelector<HTMLElement>(`[data-id="${dataId}"]`);
    expect(element).not.toBeNull();
    // expect does not narrow the type, so the cast follows the check that the element exists.
    return element as HTMLElement;
}

//
// Returns the paths of the rows shown, in order.
//
function shownPaths(): string[] {
    const rows = [...document.querySelectorAll<HTMLElement>(`[data-id^="${TREE_ID}-row-"]`)];
    return rows.map(row => {
        // The selector matches only elements with a data-id, so the attribute is always there.
        const rowId = row.getAttribute("data-id") as string;
        return rowId.slice(`${TREE_ID}-row-`.length);
    });
}

//
// Returns the path of the selected row, or undefined.
//
function selectedPath(): string | undefined {
    return shownPaths().find(path => elementWithDataId(`${TREE_ID}-row-${path}`).classList.contains("Mui-selected"));
}

//
// Presses `key` in the tree, with `held` naming a key held with it, such as "ctrlKey".
//
function pressKey(key: string, held: string | undefined): void {
    const init: KeyboardEventInit = {
        key,
    };
    if (held) {
        Object.assign(init, {
            [held]: true,
        });
    }
    fireEvent.keyDown(elementWithDataId(TREE_ID), init);
}

//
// The paths of every row with every directory open.
//
const ALL_ROWS = [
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
];

//
// The paths of the rows with every directory collapsed.
//
const TOP_ROWS = ["docs", "frontend/src/components", "goals.md", "LICENSE", "README.md"];

describe("TreeView", () => {
    test("starts with every directory open when asked, and collapsed otherwise", () => {
        renderTree(sampleTree(), true);
        expect(shownPaths()).toEqual(ALL_ROWS);
        document.body.innerHTML = "";
        renderTree(sampleTree(), false);
        expect(shownPaths()).toEqual(TOP_ROWS);
    });

    test("names the list by its label and lets the keyboard focus reach the tree", () => {
        renderTree(sampleTree(), true);
        expect(document.querySelector("ul")?.getAttribute("aria-label")).toBe("Files");
        expect(elementWithDataId(TREE_ID).getAttribute("tabindex")).toBe("0");
    });

    test("shows a merged run of directories as one row named with /", () => {
        renderTree(sampleTree(), true);
        expect(elementWithDataId(`${TREE_ID}-row-frontend/src/components`).textContent).toBe("frontend/src/components");
    });

    test("selects a row when it is clicked", () => {
        renderTree(sampleTree(), true);
        expect(selectedPath()).toBeUndefined();
        fireEvent.click(elementWithDataId(`${TREE_ID}-row-docs/README.md`));
        expect(selectedPath()).toBe("docs/README.md");
        fireEvent.click(elementWithDataId(`${TREE_ID}-row-docs`));
        expect(selectedPath()).toBe("docs");
        expect(onClickRow.mock.calls).toEqual([["docs/README.md"], ["docs"]]);
    });

    test("Enter passes the selected row to onEnterRow, and does nothing with no row selected", () => {
        renderTree(sampleTree(), false);
        pressKey("Enter", undefined);
        expect(onEnterRow).not.toHaveBeenCalled();
        pressKey("ArrowDown", undefined);
        pressKey("Enter", undefined);
        expect(onEnterRow.mock.calls).toEqual([["docs"]]);
    });

    test("shows the icon and the actions the page picks for each row", () => {
        render(createElement(TreeView, {
            dataId: TREE_ID,
            label: "Files",
            items: sampleTree(),
            isOpenAtStart: false,
            onOpenDirectory: jest.fn(),
            rowIcon: path => {
                if (path === "docs") {
                    return faGitAlt;
                }
                return undefined;
            },
            rowActions: path => {
                if (path === "docs") {
                    return createElement("span", {
                        "data-id": "docs-actions",
                    });
                }
                return undefined;
            },
            onClickRow: jest.fn(),
            onEnterRow: jest.fn(),
        }));
        expect(elementWithDataId(`${TREE_ID}-row-docs`).querySelector("svg[data-icon=\"git-alt\"]")).not.toBeNull();
        expect(elementWithDataId(`${TREE_ID}-row-goals.md`).querySelector("svg[data-icon=\"file\"]")).not.toBeNull();
        expect(elementWithDataId(`${TREE_ID}-row-docs`).querySelector("[data-id=\"docs-actions\"]")).not.toBeNull();
    });

    test("a toggle closes and opens its directory, calls onOpenDirectory on the opening and leaves the selection as it was", () => {
        const onOpenDirectory = renderTree(sampleTree(), true);
        fireEvent.click(elementWithDataId(`${TREE_ID}-row-README.md`));
        const toggle = elementWithDataId(`${TREE_ID}-toggle-docs`);
        expect(toggle.getAttribute("aria-label")).toBe("Collapse docs");
        fireEvent.click(toggle);
        expect(shownPaths()).toEqual(["docs", ...ALL_ROWS.slice(4)]);
        expect(selectedPath()).toBe("README.md");
        expect(onOpenDirectory).not.toHaveBeenCalled();
        expect(elementWithDataId(`${TREE_ID}-toggle-docs`).getAttribute("aria-label")).toBe("Expand docs");
        fireEvent.click(elementWithDataId(`${TREE_ID}-toggle-docs`));
        expect(shownPaths()).toEqual(ALL_ROWS);
        expect(selectedPath()).toBe("README.md");
        expect(onOpenDirectory).toHaveBeenCalledWith("docs");
    });

    test("opening a merged run of directories opens the run as one", () => {
        const onOpenDirectory = renderTree(sampleTree(), false);
        fireEvent.click(elementWithDataId(`${TREE_ID}-toggle-frontend/src/components`));
        expect(shownPaths()).toEqual([
            "docs",
            "frontend/src/components",
            "frontend/src/components/tip.tsx",
            "frontend/src/components/tree-view.tsx",
            "goals.md",
            "LICENSE",
            "README.md",
        ]);
        expect(onOpenDirectory).toHaveBeenCalledWith("frontend/src/components");
    });

    test("Expand all opens every directory and calls onOpenDirectory for each one it opened, and Collapse all closes them all", () => {
        const onOpenDirectory = renderTree(sampleTree(), false);
        fireEvent.click(elementWithDataId(`${TREE_ID}-toggle-docs`));
        onOpenDirectory.mockClear();
        fireEvent.click(elementWithDataId(`${TREE_ID}-expand-all`));
        expect(shownPaths()).toEqual(ALL_ROWS);
        expect(onOpenDirectory.mock.calls).toEqual([["docs/spec"], ["frontend/src/components"]]);
        fireEvent.click(elementWithDataId(`${TREE_ID}-collapse-all`));
        expect(shownPaths()).toEqual(TOP_ROWS);
    });

    test("Down and Up select the first row when none is selected, then move the selection a row", () => {
        renderTree(sampleTree(), false);
        pressKey("ArrowDown", undefined);
        expect(selectedPath()).toBe("docs");
        pressKey("ArrowDown", undefined);
        expect(selectedPath()).toBe("frontend/src/components");
        pressKey("ArrowUp", undefined);
        expect(selectedPath()).toBe("docs");
        pressKey("ArrowUp", undefined);
        expect(selectedPath()).toBe("docs");
    });

    test("Up selects the first row when none is selected", () => {
        renderTree(sampleTree(), false);
        pressKey("ArrowUp", undefined);
        expect(selectedPath()).toBe("docs");
    });

    test.each(["e", "E", " "])("%p opens the selected directory when it is collapsed and closes it when it is open", key => {
        const onOpenDirectory = renderTree(sampleTree(), false);
        fireEvent.click(elementWithDataId(`${TREE_ID}-row-docs`));
        pressKey(key, undefined);
        expect(shownPaths()).toEqual(["docs", "docs/spec", "docs/README.md", ...TOP_ROWS.slice(1)]);
        expect(onOpenDirectory).toHaveBeenCalledWith("docs");
        pressKey(key, undefined);
        expect(shownPaths()).toEqual(TOP_ROWS);
        expect(selectedPath()).toBe("docs");
    });

    test("E and F leave the tree as it was with a file or no row selected", () => {
        const onOpenDirectory = renderTree(sampleTree(), false);
        pressKey("e", undefined);
        pressKey("f", undefined);
        fireEvent.click(elementWithDataId(`${TREE_ID}-row-goals.md`));
        pressKey("e", undefined);
        pressKey("f", undefined);
        expect(shownPaths()).toEqual(TOP_ROWS);
        expect(selectedPath()).toBe("goals.md");
        expect(onOpenDirectory).not.toHaveBeenCalled();
    });

    test("F focuses the tree on the selected directory, with its path and the back button in the bar", () => {
        const onOpenDirectory = renderTree(sampleTree(), false);
        expect(document.querySelector(`[data-id="${TREE_ID}-back"]`)).toBeNull();
        fireEvent.click(elementWithDataId(`${TREE_ID}-row-docs`));
        pressKey("f", undefined);
        expect(shownPaths()).toEqual(["docs/spec", "docs/README.md"]);
        expect(elementWithDataId(`${TREE_ID}-focused-path`).textContent).toBe("docs");
        expect(elementWithDataId(`${TREE_ID}-back`).getAttribute("aria-label")).toBe("Back to the directory above");
        expect(selectedPath()).toBeUndefined();
        expect(onOpenDirectory).toHaveBeenCalledWith("docs");
    });

    test("U focuses the tree on the directory above, then on the top of the tree, selecting the row it came from", () => {
        renderTree(sampleTree(), true);
        fireEvent.click(elementWithDataId(`${TREE_ID}-row-docs`));
        pressKey("f", undefined);
        fireEvent.click(elementWithDataId(`${TREE_ID}-row-docs/spec`));
        pressKey("f", undefined);
        expect(shownPaths()).toEqual(["docs/spec/index.md"]);
        expect(elementWithDataId(`${TREE_ID}-focused-path`).textContent).toBe("docs/spec");
        pressKey("u", undefined);
        expect(shownPaths()).toEqual(["docs/spec", "docs/spec/index.md", "docs/README.md"]);
        expect(elementWithDataId(`${TREE_ID}-focused-path`).textContent).toBe("docs");
        expect(selectedPath()).toBe("docs/spec");
        pressKey("u", undefined);
        expect(shownPaths()).toEqual(ALL_ROWS);
        expect(document.querySelector(`[data-id="${TREE_ID}-focused-path"]`)).toBeNull();
        expect(selectedPath()).toBe("docs");
        pressKey("u", undefined);
        expect(shownPaths()).toEqual(ALL_ROWS);
        expect(selectedPath()).toBe("docs");
    });

    test("U from inside a run of directories selects the run's row", () => {
        renderTree(sampleTree(), true);
        fireEvent.click(elementWithDataId(`${TREE_ID}-row-frontend/src/components`));
        pressKey("f", undefined);
        expect(shownPaths()).toEqual(["frontend/src/components/tip.tsx", "frontend/src/components/tree-view.tsx"]);
        pressKey("u", undefined);
        expect(elementWithDataId(`${TREE_ID}-focused-path`).textContent).toBe("frontend/src");
        expect(shownPaths()).toEqual(["frontend/src/components", "frontend/src/components/tip.tsx", "frontend/src/components/tree-view.tsx"]);
        expect(selectedPath()).toBe("frontend/src/components");
    });

    test("the back button focuses the tree on the directory above", () => {
        renderTree(sampleTree(), true);
        fireEvent.click(elementWithDataId(`${TREE_ID}-row-docs`));
        pressKey("f", undefined);
        fireEvent.click(elementWithDataId(`${TREE_ID}-back`));
        expect(shownPaths()).toEqual(ALL_ROWS);
    });

    test("A collapses every directory when any is open and expands them all when all are collapsed", () => {
        const onOpenDirectory = renderTree(sampleTree(), false);
        fireEvent.click(elementWithDataId(`${TREE_ID}-toggle-docs`));
        pressKey("a", undefined);
        expect(shownPaths()).toEqual(TOP_ROWS);
        onOpenDirectory.mockClear();
        pressKey("A", undefined);
        expect(shownPaths()).toEqual(ALL_ROWS);
        expect(onOpenDirectory.mock.calls).toEqual([["docs"], ["docs/spec"], ["frontend/src/components"]]);
    });

    test.each(["ctrlKey", "altKey", "metaKey", "shiftKey"])("a tree key held with %s leaves the tree as it was", held => {
        const onOpenDirectory = renderTree(sampleTree(), false);
        fireEvent.click(elementWithDataId(`${TREE_ID}-row-docs`));
        for (const key of ["ArrowDown", "ArrowUp", "e", " ", "f", "u", "a"]) {
            pressKey(key, held);
        }
        expect(shownPaths()).toEqual(TOP_ROWS);
        expect(selectedPath()).toBe("docs");
        expect(onOpenDirectory).not.toHaveBeenCalled();
    });

    test("a tree key stops the browser's own action, and another key is left to the page", () => {
        renderTree(sampleTree(), false);
        const tree = elementWithDataId(TREE_ID);
        expect(fireEvent.keyDown(tree, {
            key: " ",
        })).toBe(false);
        expect(fireEvent.keyDown(tree, {
            key: "x",
        })).toBe(true);
    });

    test("an empty tree shows the bar and no rows", () => {
        renderTree([], false);
        expect(shownPaths()).toEqual([]);
        expect(elementWithDataId(`${TREE_ID}-expand-all`)).toBeTruthy();
        pressKey("ArrowDown", undefined);
        pressKey("a", undefined);
        expect(shownPaths()).toEqual([]);
    });
});
