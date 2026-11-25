//
// Tests one row of a tree view: that a file's row shows its name and icon with no toggle, that a
// directory's row shows an open or a closed folder and its toggle in the muted colour, that a
// selected row shows selected and that the row and its toggle call their callbacks.
//

import { fireEvent, render } from "@testing-library/react";
import { createElement } from "react";
import { TreeRow } from "../../components/tree-row";
import { ITreeRow } from "../../lib/tree-rows";

//
// The mocks a row's clicks call.
//
interface IRowMocks {
    // Called by a click on the row.
    onSelect: jest.Mock;

    // Called by a click on the toggle.
    onToggle: jest.Mock;
}

//
// Renders the row and returns the mocks its clicks call.
//
function renderRow(row: ITreeRow, isOpen: boolean, isSelected: boolean): IRowMocks {
    const mocks = {
        onSelect: jest.fn(),
        onToggle: jest.fn(),
    };
    render(createElement(TreeRow, {
        dataId: "files",
        row,
        guides: ["corner"],
        isOpen,
        isSelected,
        ...mocks,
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

describe("TreeRow", () => {
    test("shows a file's name and icon, names it by its path and has no toggle", () => {
        const mocks = renderRow({
            isDirectory: false,
            path: "docs/README.md",
            name: "README.md",
            depth: 1,
        }, false, false);
        const row = elementWithDataId("files-row-docs/README.md");
        expect(row.textContent).toBe("README.md");
        expect(row.getAttribute("aria-label")).toBe("docs/README.md");
        expect(row.querySelector("svg[data-icon=\"file\"]")).not.toBeNull();
        expect(row.querySelector("button")).toBeNull();
        expect(row.classList.contains("text-[var(--color-text-muted)]")).toBe(false);
        fireEvent.click(row);
        expect(mocks.onSelect).toHaveBeenCalledTimes(1);
    });

    test("shows an open directory with an open folder, its toggle and the muted colour", () => {
        const mocks = renderRow({
            isDirectory: true,
            path: "docs",
            name: "docs",
            depth: 0,
        }, true, false);
        const row = elementWithDataId("files-row-docs");
        expect(row.getAttribute("aria-label")).toBe("Directory docs");
        expect(row.getAttribute("aria-expanded")).toBe("true");
        expect(row.querySelector("svg[data-icon=\"folder-open\"]")).not.toBeNull();
        expect(row.classList.contains("text-[var(--color-text-muted)]")).toBe(true);
        fireEvent.click(elementWithDataId("files-toggle-docs"));
        expect(mocks.onToggle).toHaveBeenCalledTimes(1);
        expect(mocks.onSelect).not.toHaveBeenCalled();
    });

    test("shows a collapsed directory with a closed folder", () => {
        renderRow({
            isDirectory: true,
            path: "docs",
            name: "docs",
            depth: 0,
        }, false, false);
        const row = elementWithDataId("files-row-docs");
        expect(row.getAttribute("aria-expanded")).toBe("false");
        expect(row.querySelector("svg[data-icon=\"folder\"]")).not.toBeNull();
    });

    test("shows selected when it is the selected row", () => {
        renderRow({
            isDirectory: false,
            path: "goals.md",
            name: "goals.md",
            depth: 0,
        }, false, true);
        expect(elementWithDataId("files-row-goals.md").classList.contains("Mui-selected")).toBe(true);
    });
});
