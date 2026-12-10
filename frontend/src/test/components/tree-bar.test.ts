//
// Tests the bar above a tree view: that it shows the back button and the focused directory only
// while the tree is focused on one, that its buttons call their callbacks and that the tooltips
// name the keys.
//

import { fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { TreeBar } from "../../components/tree-bar";
import { fakeSearchMode } from "../fake-search-mode";

//
// The mocks the bar's buttons call.
//
interface IBarMocks {
    // Called by the back button.
    onBack: jest.Mock;

    // Called by Expand all.
    onExpandAll: jest.Mock;

    // Called by Collapse all.
    onCollapseAll: jest.Mock;
}

//
// Renders the bar with the focused path and returns the mocks its buttons call.
//
function renderBar(focusedPath: string): IBarMocks {
    const mocks = {
        onBack: jest.fn(),
        onExpandAll: jest.fn(),
        onCollapseAll: jest.fn(),
    };
    render(createElement(TreeBar, {
        dataId: "files",
        focusedPath,
        ...mocks,
        search: fakeSearchMode(undefined),
        searchWhat: "files",
    }));
    return mocks;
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
// Returns true when an element with the data-id is in the page.
//
function isShown(dataId: string): boolean {
    return document.querySelector(`[data-id="${dataId}"]`) !== null;
}

describe("TreeBar", () => {
    test("shows no back button or path at the top of the tree", () => {
        renderBar("");
        expect(isShown("files-back")).toBe(false);
        expect(isShown("files-focused-path")).toBe(false);
    });

    test("shows the back button and the focused directory's path, and calls onBack from the back button", async () => {
        const mocks = renderBar("docs/spec");
        expect(elementWithDataId("files-focused-path").textContent).toBe("docs/spec");
        const back = elementWithDataId("files-back");
        fireEvent.click(back);
        expect(mocks.onBack).toHaveBeenCalledTimes(1);
        fireEvent.mouseOver(back);
        expect(await screen.findByText("Key: U")).toBeTruthy();
    });

    test("calls the callbacks of Expand all and Collapse all, whose tooltips name the A key", async () => {
        const mocks = renderBar("");
        fireEvent.click(elementWithDataId("files-expand-all"));
        expect(mocks.onExpandAll).toHaveBeenCalledTimes(1);
        fireEvent.click(elementWithDataId("files-collapse-all"));
        expect(mocks.onCollapseAll).toHaveBeenCalledTimes(1);
        fireEvent.mouseOver(elementWithDataId("files-expand-all"));
        expect(await screen.findByText("Key: A expands every directory when all are collapsed and collapses them all otherwise.")).toBeTruthy();
    });
});
