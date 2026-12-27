//
// Tests the file list view control: that the header's Config button, the sliders icon button like
// the commit pane's options button, opens the pane's config drop-down with the three views as
// toggle buttons in the order T moves through them, with the view the pane's files show now
// picked, that its tooltip names the key, T, that picking a view reports it and closes the
// drop-down, that the pane's other options show under the views, and that Escape closes the
// drop-down.
//

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createElement } from "react";
import { FileViewControl, FILE_VIEW_CONTROLS, fileViewControlOf } from "../../../../pages/repo-explorer/components/file-view-control";
import { FileListView } from "../../../../lib/file-list-view";

//
// Finds the element with the data-id, so a test clicks an element by its data-id and not by its
// label: the drop-down's paper carries the same label as the header's button while it is still
// fading out of the page, so a label query can match both.
//
function elementWithDataId(dataId: string): HTMLElement {
    const element = document.querySelector<HTMLElement>(`[data-id="${dataId}"]`);
    expect(element).toBeInstanceOf(HTMLElement);
    //
    // Jest's expect does not narrow the type, and the check above has already failed the test when
    // the element is missing.
    //
    return element as HTMLElement;
}

//
// Renders the control for the pane with the data-id "pane" at the view, and returns the call the
// control reports picks with.
//
function renderControl(view: FileListView): { onChangeView: jest.Mock } {
    const onChangeView = jest.fn();
    render(createElement(FileViewControl, {
        dataId: "pane",
        view,
        onChangeView,
    }));
    return {
        onChangeView,
    };
}

afterEach(cleanup);

describe("fileViewControlOf", () => {
    test("returns the control of each view with the name and icon its toggle shows", () => {
        expect(fileViewControlOf("paths").view).toBe("paths");
        expect(fileViewControlOf("paths").label).toBe("Full paths");
        expect(fileViewControlOf("columns").view).toBe("columns");
        expect(fileViewControlOf("columns").label).toBe("File name and directory");
        expect(fileViewControlOf("tree").view).toBe("tree");
        expect(fileViewControlOf("tree").label).toBe("Tree");
        expect(FILE_VIEW_CONTROLS.tree.icon.iconName).toBe("folder-tree");
    });
});

describe("FileViewControl", () => {
    test("shows its Config button, the sliders icon like the commit pane's options button, before the drop-down opens and names the key, T, in its tooltip", async () => {
        renderControl("tree");
        const button = screen.getByLabelText("Config");
        expect(button.getAttribute("data-id")).toBe("pane-config");
        expect(button.getAttribute("aria-haspopup")).toBe("dialog");
        expect(button.getAttribute("aria-expanded")).toBe("false");
        expect(button.querySelector("svg")?.getAttribute("data-icon")).toBe("sliders");
        fireEvent.mouseEnter(button);
        await waitFor(() => expect(screen.getByText("How the pane lists its files. Key: T.")).toBeTruthy());
    });

    test("opens the config drop-down with the three views as toggle buttons in the order T moves through them, the view the pane shows now picked", () => {
        renderControl("columns");
        fireEvent.click(screen.getByLabelText("Config"));
        const dialog = screen.getByRole("dialog");
        expect(dialog.getAttribute("aria-label")).toBe("Config");
        const group = dialog.querySelector("[data-id=\"pane-config-view-paths\"]")?.parentElement;
        expect(group).not.toBeNull();
        const toggles = Array.from(group?.children ?? []).map(child => child.getAttribute("data-id"));
        expect(toggles).toEqual(["pane-config-view-paths", "pane-config-view-columns", "pane-config-view-tree"]);
        expect(screen.getByLabelText("File name and directory").className).toContain("Mui-selected");
        expect(screen.getByLabelText("Full paths").className).not.toContain("Mui-selected");
        expect(screen.getByLabelText("Tree").className).not.toContain("Mui-selected");
    });

    test("reports the view the user picks and closes the drop-down", () => {
        const { onChangeView } = renderControl("paths");
        fireEvent.click(elementWithDataId("pane-config"));
        fireEvent.click(screen.getByLabelText("Tree"));
        expect(onChangeView).toHaveBeenCalledWith("tree");
        expect(screen.queryByRole("dialog")).toBeNull();
        fireEvent.click(elementWithDataId("pane-config"));
        fireEvent.click(screen.getByLabelText("File name and directory"));
        expect(onChangeView).toHaveBeenCalledWith("columns");
        expect(screen.queryByRole("dialog")).toBeNull();
    });

    test("shows the pane's other config options under List files as", () => {
        render(createElement(FileViewControl, {
            dataId: "pane",
            view: "paths",
            onChangeView: jest.fn(),
        }, createElement("section", {
            "aria-label": "Columns",
        })));
        fireEvent.click(elementWithDataId("pane-config"));
        const listFilesAs = elementWithDataId("pane-config-list-files-heading").parentElement;
        expect(listFilesAs?.nextElementSibling?.getAttribute("aria-label")).toBe("Columns");
    });

    test("closes the drop-down on Escape", () => {
        renderControl("tree");
        fireEvent.click(screen.getByLabelText("Config"));
        expect(screen.getByRole("dialog")).toBeTruthy();
        fireEvent.keyDown(screen.getByRole("dialog"), {
            key: "Escape",
        });
        expect(screen.queryByRole("dialog")).toBeNull();
    });
});
