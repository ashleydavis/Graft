//
// Tests the file list's tree: that it draws one row per directory and per file in the tree's
// order, that a directory's row opens and closes with a click on the row or on its toggle, that
// each file's row is drawn by the list that shows it with its tree lines, its selection, whether
// its pane is open and the call that selects it, and that clicking a file's row reports the
// file's path.
//

import { cleanup, fireEvent, render } from "@testing-library/react";
import { createElement, JSX } from "react";
import { FileTree, IFileTreeRowProps } from "../../../../pages/repo-explorer/components/file-tree";
import { IFileTreeFile } from "../../../../lib/file-list-view";

//
// Draws a file's row as a marked list item, so a test can see the tree lines, the selection, the
// open pane and the click each row carries.
//
function markerRow(row: IFileTreeRowProps<IFileTreeFile>): JSX.Element {
    return createElement("li", {
        key: row.file.path,
        "data-id": `marker-${row.file.path}`,
        "data-guides": row.guides.join(","),
        "data-selected": String(row.isSelected),
        "data-open": String(row.isOpen),
        onClick: row.onSelect,
    }, row.file.path);
}

//
// Renders the tree with the docs and README files, the selected and open paths and the callbacks
// the test gives, and returns the render's container and the call the rows report clicks with.
//
function renderTree(selectedPath: string | undefined, openPath: string | undefined): { container: HTMLElement, onSelectFile: jest.Mock } {
    const onSelectFile = jest.fn();
    const { container } = render(createElement(FileTree, {
        dataId: "file-tree",
        list: {
            dataId: "file-list",
            ariaLabel: "Files",
            paddingTopPx: 0,
            paddingBottomPx: 0,
            scrollAreaDataId: "file-list-scroll",
        },
        files: [
            {
                path: "docs/guide.md",
            },
            {
                path: "README.md",
            },
        ],
        selectedPath,
        openPath,
        onSelectFile,
        renderFileRow: markerRow,
    }));
    return {
        container,
        onSelectFile,
    };
}

afterEach(cleanup);

describe("FileTree", () => {
    test("draws one row per directory and per file in the tree's order, each directory's row before the rows of its items", () => {
        const { container } = renderTree(undefined, undefined);
        const rows = Array.from(container.querySelectorAll("li")).map(row => row.getAttribute("data-id"));
        expect(rows).toEqual(["file-tree-row-docs", "marker-docs/guide.md", "marker-README.md"]);
        expect(container.querySelector("[data-id=\"file-tree-row-docs\"]")?.textContent).toBe("docs");
    });

    test("gives each file's row its tree lines, its selection, whether its pane is open and the call that selects it", () => {
        const { onSelectFile } = renderTree("README.md", "docs/guide.md");
        const guide = document.querySelector("[data-id=\"marker-docs/guide.md\"]");
        expect(guide?.getAttribute("data-guides")).toBe("corner");
        expect(guide?.getAttribute("data-selected")).toBe("false");
        expect(guide?.getAttribute("data-open")).toBe("true");
        const readme = document.querySelector("[data-id=\"marker-README.md\"]");
        expect(readme?.getAttribute("data-guides")).toBe("");
        expect(readme?.getAttribute("data-selected")).toBe("true");
        expect(readme?.getAttribute("data-open")).toBe("false");
        fireEvent.click(guide as Element);
        expect(onSelectFile).toHaveBeenCalledWith("docs/guide.md");
    });

    test("opens and closes a directory with a click on its row, hiding and showing the rows inside", () => {
        renderTree(undefined, undefined);
        expect(document.querySelector("[data-id=\"marker-docs/guide.md\"]")).not.toBeNull();
        fireEvent.click(document.querySelector("[data-id=\"file-tree-row-docs\"]") as Element);
        expect(document.querySelector("[data-id=\"marker-docs/guide.md\"]")).toBeNull();
        expect(document.querySelector("[data-id=\"marker-README.md\"]")).not.toBeNull();
        fireEvent.click(document.querySelector("[data-id=\"file-tree-row-docs\"]") as Element);
        expect(document.querySelector("[data-id=\"marker-docs/guide.md\"]")).not.toBeNull();
    });

    test("opens and closes a directory with a click on its toggle", () => {
        renderTree(undefined, undefined);
        fireEvent.click(document.querySelector("[data-id=\"file-tree-toggle-docs\"]") as Element);
        expect(document.querySelector("[data-id=\"marker-docs/guide.md\"]")).toBeNull();
        fireEvent.click(document.querySelector("[data-id=\"file-tree-toggle-docs\"]") as Element);
        expect(document.querySelector("[data-id=\"marker-docs/guide.md\"]")).not.toBeNull();
    });
});
