//
// Tests the rows of a list of files with a fake scrolling area 360 pixels tall: that a long list
// draws only the rows in view and a few either side, that it is as tall as all of its rows,
// that scrolling draws the rows scrolled to, that rows of different heights are placed one after the
// other, also after the rows change, and that selecting a row scrolls the least amount that shows
// it, while a selected row that is drawn again as the user scrolls leaves the scroll alone.
//

import { cleanup, fireEvent, render } from "@testing-library/react";
import { createElement, JSX } from "react";
import { DIRECTORY_ROW_HEIGHT_PX, FILE_ROW_HEIGHT_PX, FileRows } from "../../../../pages/repo-explorer/components/file-rows";
import { FAKE_LIST_HEIGHT_PX, IFakeListLayout, installFakeListLayout } from "../../../fake-list-layout";

//
// A row of the lists the tests draw: its name and its height.
//
interface ITestRow {
    // The row's name, which its data-id ends with.
    name: string;

    // The height of the row in pixels.
    heightPx: number;
}

//
// What a test draws the list with.
//
interface ITestListProps {
    // The list's rows.
    rows: ITestRow[];

    // The position of the selected row, or -1 for none.
    selectedIndex: number;
}

//
// Makes the number of rows of a file's height, named by their positions from 0.
//
function fileRows(count: number): ITestRow[] {
    return Array.from({
        length: count,
    }, (unused, index) => ({
        name: `file-${index}`,
        heightPx: FILE_ROW_HEIGHT_PX,
    }));
}

//
// Draws the list in a scrolling area the fake layout gives a height, with 4 pixels above its rows
// and 8 below them.
//
function TestList({ rows, selectedIndex }: ITestListProps): JSX.Element {
    return createElement("div", {
        "data-id": "changes-unstaged-scroll",
    }, createElement(FileRows<ITestRow>, {
        list: {
            dataId: "list",
            ariaLabel: "Files",
            paddingTopPx: 4,
            paddingBottomPx: 8,
            scrollAreaDataId: "changes-unstaged-scroll",
        },
        rows,
        selectedIndex,
        rowKey: row => row.name,
        rowHeightPx: row => row.heightPx,
        renderRow: row => createElement("li", {
            key: row.name,
            "data-id": `row-${row.name}`,
        }, row.name),
    }));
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
// Returns the names of the rows that are drawn, in order.
//
function drawnNames(): string[] {
    return Array.from(elementWithDataId("list").children).map(row => row.textContent ?? "");
}

//
// Scrolls the area to the distance from its top, as the user does with the mouse wheel.
//
function scrollAreaTo(scrollTopPx: number): void {
    const area = elementWithDataId("changes-unstaged-scroll");
    area.scrollTop = scrollTopPx;
    fireEvent.scroll(area);
}

//
// The fake layout each test runs with, so the scrolling area has a height to draw rows in.
//
let layout: IFakeListLayout;

beforeEach(() => {
    layout = installFakeListLayout();

    //
    // Places the area at the top of the window and the list above it by as much as the area is
    // scrolled, as a browser does.
    //
    jest.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function placedRect(this: Element): DOMRect {
        let top = 0;
        let height = FAKE_LIST_HEIGHT_PX;
        if (this.getAttribute("data-id") === "list") {
            top = -elementWithDataId("changes-unstaged-scroll").scrollTop;
            height = 0;
        }
        return {
            x: 0,
            y: top,
            width: 0,
            height,
            top,
            right: 0,
            bottom: top + height,
            left: 0,
            toJSON: () => ({}),
        };
    });
});

afterEach(() => {
    cleanup();
    layout.uninstall();
    jest.restoreAllMocks();
});

describe("FileRows", () => {
    test("draws only the rows in view and a few after them, in a list as tall as every row", () => {
        render(createElement(TestList, {
            rows: fileRows(5000),
            selectedIndex: -1,
        }));
        const names = drawnNames();
        expect(names[0]).toBe("file-0");
        expect(names.length).toBeGreaterThanOrEqual(Math.ceil(FAKE_LIST_HEIGHT_PX / FILE_ROW_HEIGHT_PX));
        expect(names.length).toBeLessThan(20);
        const list = elementWithDataId("list");
        expect(list.getAttribute("aria-label")).toBe("Files");
        expect(list.style.paddingTop).toBe("4px");
        expect(list.style.height).toBe(`${4 + 5000 * FILE_ROW_HEIGHT_PX + 8}px`);
    });

    test("draws the rows scrolled to, with the room of the rows above them", () => {
        render(createElement(TestList, {
            rows: fileRows(5000),
            selectedIndex: -1,
        }));
        scrollAreaTo(4 + 1000 * FILE_ROW_HEIGHT_PX);
        const names = drawnNames();
        expect(names).toContain("file-1000");
        expect(names).toContain("file-1010");
        expect(names).not.toContain("file-0");
        expect(names.length).toBeLessThan(25);
        const firstIndex = Number(names[0].replace("file-", ""));
        const list = elementWithDataId("list");
        expect(list.style.paddingTop).toBe(`${4 + firstIndex * FILE_ROW_HEIGHT_PX}px`);
        expect(list.style.height).toBe(`${4 + 5000 * FILE_ROW_HEIGHT_PX + 8}px`);
    });

    test("places rows of different heights, and places them again when rows of other heights take their place", () => {
        const directories = fileRows(1000).map(row => ({
            name: `directory-${row.name}`,
            heightPx: DIRECTORY_ROW_HEIGHT_PX,
        }));
        const { rerender } = render(createElement(TestList, {
            rows: directories,
            selectedIndex: -1,
        }));
        let list = elementWithDataId("list");
        expect(list.style.height).toBe(`${4 + 1000 * DIRECTORY_ROW_HEIGHT_PX + 8}px`);
        rerender(createElement(TestList, {
            rows: fileRows(1000),
            selectedIndex: -1,
        }));
        list = elementWithDataId("list");
        expect(drawnNames()[0]).toBe("file-0");
        expect(list.style.height).toBe(`${4 + 1000 * FILE_ROW_HEIGHT_PX + 8}px`);
    });

    test("scrolls a selected row that is not drawn into view, by the least amount", () => {
        const rows = fileRows(5000);
        const { rerender } = render(createElement(TestList, {
            rows,
            selectedIndex: 0,
        }));
        const area = elementWithDataId("changes-unstaged-scroll");
        expect(area.scrollTop).toBe(0);
        rerender(createElement(TestList, {
            rows,
            selectedIndex: 4999,
        }));
        expect(area.scrollTop).toBe(4 + 5000 * FILE_ROW_HEIGHT_PX - FAKE_LIST_HEIGHT_PX);
        fireEvent.scroll(area);
        expect(drawnNames()).toContain("file-4999");
        rerender(createElement(TestList, {
            rows,
            selectedIndex: 100,
        }));
        expect(area.scrollTop).toBe(4 + 100 * FILE_ROW_HEIGHT_PX);
    });

    test("leaves the scroll alone when the user scrolls away from the selected row and back near it", () => {
        render(createElement(TestList, {
            rows: fileRows(5000),
            selectedIndex: 0,
        }));
        scrollAreaTo(1000 * FILE_ROW_HEIGHT_PX);
        expect(drawnNames()).not.toContain("file-0");
        scrollAreaTo(3 * FILE_ROW_HEIGHT_PX);
        expect(drawnNames()).toContain("file-0");
        expect(elementWithDataId("changes-unstaged-scroll").scrollTop).toBe(3 * FILE_ROW_HEIGHT_PX);
    });

    test("leaves an area that is already scrolled where it is when the list is drawn in it", () => {
        const rows = fileRows(5000);
        const { rerender } = render(createElement(TestList, {
            key: "first",
            rows,
            selectedIndex: -1,
        }));
        const scrolledTopPx = 500 * FILE_ROW_HEIGHT_PX;
        const scrollTop = jest.spyOn(Element.prototype, "scrollTop", "get").mockReturnValue(scrolledTopPx);
        rerender(createElement(TestList, {
            key: "second",
            rows,
            selectedIndex: -1,
        }));
        expect(layout.scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({
            top: scrolledTopPx,
        }));
        expect(drawnNames()).toContain("file-505");
        scrollTop.mockRestore();
    });

    test("draws a list with no rows", () => {
        render(createElement(TestList, {
            rows: [],
            selectedIndex: -1,
        }));
        expect(drawnNames()).toEqual([]);
        expect(elementWithDataId("list").style.height).toBe("12px");
    });
});
