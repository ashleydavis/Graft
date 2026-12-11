//
// Tests the Tree view page: renders it and checks it shows its heading, the line about what it is
// for and the tree view on the sample project with every directory open, which opens and closes
// directories and takes the tree keys as every tree does. A click on a row, Down and Enter only
// select, because the sample tree has nothing to open.
//

import { fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { TreeViewPage } from "../../../pages/tree-view";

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
// Returns whether an element with the data-id is shown.
//
function isShown(dataId: string): boolean {
    return document.querySelector(`[data-id="${dataId}"]`) !== null;
}

describe("TreeViewPage", () => {
    test("shows the heading and the line about what the page is for", () => {
        render(createElement(TreeViewPage));
        const heading = screen.getByText("Tree view");
        expect(heading.tagName).toBe("H1");
        expect(heading.getAttribute("data-id")).toBe("tree-view-heading");
        expect(elementWithDataId("tree-view-description").textContent).toBe("Every tree in Graft looks and works like this one. Try it out on this sample project: click a row and use the toggles, Expand all and Collapse all, Up and Down, E or Space, F, U and A. Search it with the search button or Ctrl+F.");
        expect(elementWithDataId("tree-view-page").contains(heading)).toBe(true);
    });

    test("shows the sample project's tree with every directory open and the runs of single directories merged", () => {
        render(createElement(TreeViewPage));
        expect(elementWithDataId("tree-view-page").contains(elementWithDataId("sample-tree"))).toBe(true);
        expect(elementWithDataId("sample-tree-row-backend/src/lib").textContent).toContain("backend/src/lib");
        expect(elementWithDataId("sample-tree-row-frontend/src").textContent).toContain("frontend/src");
        expect(isShown("sample-tree-row-backend/src/lib/git.zig")).toBe(true);
        expect(isShown("sample-tree-row-docs/spec/tree-view/detail.md")).toBe(true);
        expect(isShown("sample-tree-row-frontend/src/pages/help/index.tsx")).toBe(true);
        expect(screen.getByRole("list").getAttribute("aria-label")).toBe("Sample project");
    });

    test("closes and opens the sample tree's directories with Collapse all, Expand all and A", () => {
        render(createElement(TreeViewPage));
        fireEvent.click(elementWithDataId("sample-tree-collapse-all"));
        expect(isShown("sample-tree-row-backend/src/lib/git.zig")).toBe(false);
        expect(isShown("sample-tree-row-docs")).toBe(true);
        fireEvent.click(elementWithDataId("sample-tree-expand-all"));
        expect(isShown("sample-tree-row-backend/src/lib/git.zig")).toBe(true);
        fireEvent.keyDown(elementWithDataId("sample-tree"), {
            key: "a",
        });
        expect(isShown("sample-tree-row-backend/src/lib/git.zig")).toBe(false);
    });

    test("a click on a row selects it and Enter leaves the tree as it was, because the sample tree has nothing to open", () => {
        render(createElement(TreeViewPage));
        const row = elementWithDataId("sample-tree-row-docs");
        fireEvent.click(row);
        expect(row.classList.contains("Mui-selected")).toBe(true);
        fireEvent.keyDown(elementWithDataId("sample-tree"), {
            key: "Enter",
        });
        expect(row.classList.contains("Mui-selected")).toBe(true);
        expect(isShown("sample-tree-row-backend/src/lib/git.zig")).toBe(true);
    });

    test("Down only selects the row below, because the sample tree has nothing to show for it", () => {
        render(createElement(TreeViewPage));
        fireEvent.keyDown(elementWithDataId("sample-tree"), {
            key: "ArrowDown",
        });
        const selected = document.querySelectorAll("[data-id=\"sample-tree\"] .Mui-selected");
        expect(selected).toHaveLength(1);
        expect(isShown("sample-tree-row-backend/src/lib/git.zig")).toBe(true);
    });
});
