//
// Tests the list pane: renders it as the Branches pane and checks its title, its rows with their
// icon, name and badge, the selected and open row, the active pane border and what it shows while
// the items are read, when they could not be read and when there are none. It checks a click on a
// row and on each header button reports it, that the pane fills the repo explorer while maximised,
// draws its strip while collapsed and takes the width its resize handle set and that a row that
// becomes selected below the scrolling area scrolls into view. It checks the performance marks the
// pane records in test mode.
//

import { faCodeBranch } from "@fortawesome/free-solid-svg-icons";
import { fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { boxOfWidth } from "../../../fake-box";
import { installFakePerformance, leaveTestMode } from "../../../fake-performance";
import { branchLink, LIST_PANE_SCROLL_DATA_ID } from "../../../../lib/repo-explorer";
import { activePaneClasses } from "../../../../pages/repo-explorer/components/active-pane-style";
import { openRowClasses } from "../../../../pages/repo-explorer/components/commit-list";
import { IListPaneProps, ListPane } from "../../../../pages/repo-explorer/components/list-pane";
import { maximisedPaneClasses } from "../../../../pages/repo-explorer/components/pane-width";

//
// The pane with the branches feature/x and main, main checked out, with none selected or open.
//
const branchesPaneProps: IListPaneProps = {
    title: "Branches",
    paneDataId: "branches-pane",
    icon: faCodeBranch,
    items: [
        {
            link: branchLink("feature/x"),
            name: "feature/x",
            badge: undefined,
        },
        {
            link: branchLink("main"),
            name: "main",
            badge: "HEAD",
        },
    ],
    error: undefined,
    loadingText: "Loading the branches.",
    emptyText: "There are no branches.",
    selectedItem: undefined,
    openItem: undefined,
    isActive: false,
    isMaximised: false,
    onToggleMaximise: jest.fn(),
    isCollapsed: false,
    onToggleCollapse: jest.fn(),
    onSelectItem: jest.fn(),
    onClose: jest.fn(),
    width: undefined,
};

//
// Finds the element with the data-id on the page, or null.
//
function findByDataId(dataId: string): HTMLElement | null {
    return document.querySelector<HTMLElement>(`[data-id="${dataId}"]`);
}

//
// Finds the element with the data-id on the page, failing the test when it is not there.
//
function elementWithDataId(dataId: string): HTMLElement {
    const element = findByDataId(dataId);
    if (element === null) {
        throw new Error(`The page has no element with the data-id ${dataId}.`);
    }
    return element;
}

//
// Makes the box of an element at the distance from the top of the window with the height, in
// pixels, because jsdom has no DOMRect.
//
function boxAt(top: number, height: number): DOMRect {
    return {
        ...boxOfWidth(300),
        top,
        y: top,
        height,
        bottom: top + height,
    };
}

//
// Renders the Branches pane with the given props in place of the usual ones.
//
function renderPane(props: Partial<IListPaneProps>): void {
    render(createElement(ListPane, {
        ...branchesPaneProps,
        ...props,
    }));
}

describe("ListPane", () => {
    test("lists each item in order with its icon and name under the title", () => {
        renderPane({});
        expect(elementWithDataId("branches-pane").getAttribute("aria-label")).toBe("Branches");
        expect(elementWithDataId("branches-pane-heading").textContent).toBe("Branches");
        const rows = Array.from(elementWithDataId("branches-pane-list").children);
        expect(rows.map(row => row.getAttribute("data-id"))).toEqual(["branches-pane-row-feature/x", "branches-pane-row-main"]);
        const row = elementWithDataId("branches-pane-row-feature/x");
        expect(row.textContent).toBe("feature/x");
        expect(row.querySelector("svg[data-icon=\"code-branch\"]")).not.toBeNull();
        expect(row.className).toContain("MuiListItemButton-root");
        expect(row.className).not.toContain("Mui-selected");
        expect(row.getAttribute("aria-current")).toBeNull();
    });

    test("shows a badge only on the item that has one", () => {
        renderPane({});
        expect(elementWithDataId("branches-pane-row-main-badge").textContent).toBe("HEAD");
        expect(findByDataId("branches-pane-row-feature/x-badge")).toBeNull();
    });

    test("shows the selected item and marks the open one", () => {
        renderPane({
            selectedItem: branchLink("feature/x"),
            openItem: branchLink("main"),
        });
        const selected = elementWithDataId("branches-pane-row-feature/x");
        const open = elementWithDataId("branches-pane-row-main");
        expect(selected.className).toContain("Mui-selected");
        expect(selected.className).not.toContain(openRowClasses);
        expect(open.className).not.toContain("Mui-selected");
        expect(open.className).toContain(openRowClasses);
        expect(open.getAttribute("aria-current")).toBe("true");
    });

    test("reports the item the user clicks", () => {
        const onSelectItem = jest.fn();
        renderPane({
            onSelectItem,
        });
        fireEvent.click(screen.getByText("feature/x"));
        expect(onSelectItem).toHaveBeenCalledWith(branchLink("feature/x"));
    });

    test("shows the loading text while the items are read", () => {
        renderPane({
            items: undefined,
        });
        expect(elementWithDataId("branches-pane-loading").textContent).toBe("Loading the branches.");
        expect(findByDataId("branches-pane-list")).toBeNull();
        expect(findByDataId("branches-pane-empty")).toBeNull();
    });

    test("shows why the items could not be read and no loading text", () => {
        renderPane({
            items: undefined,
            error: "Running git for-each-ref failed.",
        });
        expect(elementWithDataId("branches-pane-error").textContent).toBe("Running git for-each-ref failed.");
        expect(findByDataId("branches-pane-loading")).toBeNull();
    });

    test("shows the empty text when there are no items", () => {
        renderPane({
            items: [],
        });
        expect(elementWithDataId("branches-pane-empty").textContent).toBe("There are no branches.");
        expect(findByDataId("branches-pane-list")).toBeNull();
        expect(findByDataId("branches-pane-loading")).toBeNull();
    });

    test("draws its border in the active pane colour only while it is active", () => {
        const { rerender } = render(createElement(ListPane, branchesPaneProps));
        expect(elementWithDataId("branches-pane").className).not.toContain(activePaneClasses);
        rerender(createElement(ListPane, {
            ...branchesPaneProps,
            isActive: true,
        }));
        expect(elementWithDataId("branches-pane").className).toContain(activePaneClasses);
    });

    test("reports clicks on its collapse, maximise and close buttons", () => {
        const onToggleCollapse = jest.fn();
        const onToggleMaximise = jest.fn();
        const onClose = jest.fn();
        renderPane({
            onToggleCollapse,
            onToggleMaximise,
            onClose,
        });
        fireEvent.click(elementWithDataId("branches-pane-collapse"));
        expect(onToggleCollapse).toHaveBeenCalledTimes(1);
        fireEvent.click(elementWithDataId("branches-pane-maximise"));
        expect(onToggleMaximise).toHaveBeenCalledTimes(1);
        fireEvent.click(elementWithDataId("branches-pane-close"));
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test("fills the repo explorer while maximised", () => {
        renderPane({
            isMaximised: true,
        });
        expect(elementWithDataId("branches-pane").className).toContain(maximisedPaneClasses);
    });

    test("takes the width its resize handle set", () => {
        renderPane({
            width: 420,
        });
        expect(elementWithDataId("branches-pane").style.width).toBe("420px");
    });

    test("draws its strip in its place while collapsed and reports a click on the restore button", () => {
        const onToggleCollapse = jest.fn();
        renderPane({
            isCollapsed: true,
            onToggleCollapse,
        });
        expect(findByDataId("branches-pane")).toBeNull();
        expect(elementWithDataId("branches-pane-strip-title").textContent).toBe("Branches");
        fireEvent.click(elementWithDataId("branches-pane-restore"));
        expect(onToggleCollapse).toHaveBeenCalledTimes(1);
    });

    test("scrolls a row that becomes selected below the scrolling area into view", () => {
        const { rerender } = render(createElement(ListPane, branchesPaneProps));
        const area = elementWithDataId(LIST_PANE_SCROLL_DATA_ID);
        const row = elementWithDataId("branches-pane-row-main");

        //
        // jsdom lays out no page, so the area is given 100 pixels of height and the row a place 200
        // pixels down.
        //
        jest.spyOn(area, "getBoundingClientRect").mockReturnValue(boxAt(0, 100));
        jest.spyOn(row, "getBoundingClientRect").mockReturnValue(boxAt(200, 30));
        rerender(createElement(ListPane, {
            ...branchesPaneProps,
            selectedItem: branchLink("main"),
        }));
        expect(area.scrollTop).toBeGreaterThan(0);
    });
});

describe("ListPane performance marks", () => {
    afterEach(() => {
        leaveTestMode();
    });

    test("records that its rows are shown once the items are read and a click on a row, in test mode", () => {
        const fake = installFakePerformance(true);
        const { rerender } = render(createElement(ListPane, {
            ...branchesPaneProps,
            items: undefined,
        }));
        expect(fake.marks).toEqual([]);
        rerender(createElement(ListPane, branchesPaneProps));
        expect(fake.marks.map(mark => mark.name)).toEqual(["branches-pane:rows-shown"]);
        fireEvent.click(elementWithDataId("branches-pane-row-main"));
        expect(fake.marks.map(mark => mark.name)).toEqual(["branches-pane:rows-shown", "branches-pane:item-clicked"]);
    });

    test("records no mark outside test mode", () => {
        const fake = installFakePerformance(false);
        renderPane({});
        fireEvent.click(elementWithDataId("branches-pane-row-main"));
        expect(fake.marks).toEqual([]);
    });
});
