//
// Tests the common table component: renders it with the columns that show and rows below them, and
// checks the header row names each column in order, that the borders lie over the whole table with
// a resize handle for each column, that each cell takes the width its column is set to, that the
// header row shows no scrollbar, that the header, the rows and the borders scroll sideways
// together, that the wheel over a border scrolls the rows, that dragging a handle reports the
// column and its new width, and that the rows sit in the scrolling area below the header, which is
// as wide as the columns.
//

import { createEvent, fireEvent, render } from "@testing-library/react";
import { createElement, createRef } from "react";
import { commitTableColumns, defaultColumnChoices } from "../../../../lib/table-columns";
import { columnLineClasses, DataTable, syncSidewaysScroll } from "../../../../pages/repo-explorer/components/data-table";

//
// jsdom has no pointer capture, which the handle takes during a drag, so the tests put Jest mocks
// on every element that record which pointer was captured and released.
//
Element.prototype.setPointerCapture = jest.fn();
Element.prototype.releasePointerCapture = jest.fn();

//
// A pointer event as the browser sends it. jsdom has no PointerEvent, so the tests put this one on
// the window for fireEvent to make pointer events with.
//
class FakePointerEvent extends MouseEvent {
    //
    // The id of the pointer that sent the event, which the handle captures during a drag.
    //
    readonly pointerId: number;

    constructor(type: string, init: PointerEventInit) {
        super(type, init);
        this.pointerId = init.pointerId ?? 0;
    }
}
Object.defineProperty(window, "PointerEvent", {
    value: FakePointerEvent,
    configurable: true,
    writable: true,
});

//
// What the table renders, and the mocks it reports to.
//
interface IRenderedTable {
    // The header row.
    header: HTMLElement;

    // The scrolling area under the header, which holds the rows.
    rows: HTMLElement;

    // The layer over the table that holds the borders between the columns.
    borders: HTMLElement;

    // The mock called with each column's id and new width.
    onResizeColumn: jest.Mock;
}

//
// Finds the element with the data-id, and fails the test when the table drew none.
//
function elementWithDataId(dataId: string): HTMLElement {
    const element = document.querySelector<HTMLElement>(`[data-id="${dataId}"]`);
    if (!element) {
        throw new Error(`the table drew no ${dataId}`);
    }
    return element;
}

//
// Lists the column cells of the header or of the borders, from left to right.
//
function cellsOf(tablePart: HTMLElement): Element[] {
    const line = tablePart.firstElementChild;
    if (!line) {
        throw new Error("the part of the table holds no line of column cells");
    }
    return Array.from(line.children);
}

//
// Renders a table of the columns named shown with rows under its header, and returns the
// table's parts and the mock the resize handles report to.
//
function renderTable(shownColumnIds: string[]): IRenderedTable {
    const onResizeColumn = jest.fn();
    const scrollRef = createRef<HTMLDivElement>();
    const shown = commitTableColumns.filter(column => shownColumnIds.includes(column.id));
    render(createElement(DataTable, {
        dataId: "commit-list",
        columns: shown,
        choices: defaultColumnChoices(commitTableColumns),
        insetClass: "px-3",
        scrollRef,
        onResizeColumn,
        children: createElement("p", {
            children: "The rows.",
        }),
    }));
    expect(scrollRef.current).toBe(elementWithDataId("commit-list-scroll"));
    return {
        header: elementWithDataId("commit-list-header"),
        rows: elementWithDataId("commit-list-scroll"),
        borders: elementWithDataId("commit-list-borders"),
        onResizeColumn,
    };
}

describe("DataTable", () => {
    test("names each column that shows in a header row under the table's own data-id", () => {
        const { header } = renderTable(["message", "badges", "author"]);
        expect(cellsOf(header).length).toBe(3);
        expect(cellsOf(header)[0].getAttribute("data-id")).toBe("commit-list-header-message");
        expect(cellsOf(header)[0].textContent).toContain("Message");
        expect(cellsOf(header)[1].getAttribute("data-id")).toBe("commit-list-header-badges");
        expect(cellsOf(header)[2].getAttribute("data-id")).toBe("commit-list-header-author");
    });

    test("is small muted text underlined by a border, and shows no scrollbar", () => {
        const { header } = renderTable(["message"]);
        expect(header.className).toContain("text-[length:var(--text-sm)]");
        expect(header.className).toContain("border-b");
        expect(header.className).toContain("text-[var(--color-text-muted)]");
        expect(header.className).toContain("[scrollbar-gutter:stable]");
        expect(header.className).toContain("overflow-hidden");
    });

    test("lays the borders over the whole table, with a resize handle for every column, and lets the pointer through to the rows between them", () => {
        const { borders } = renderTable(["message", "hash"]);
        expect(borders.parentElement).toBe(elementWithDataId("commit-list-table"));
        expect(borders.parentElement?.className).toContain("relative");
        expect(borders.className).toContain("absolute inset-0");
        expect(borders.className).toContain("pointer-events-none");
        const handles = Array.from(borders.querySelectorAll("[role=separator]"));
        expect(handles.map(handle => handle.getAttribute("data-id"))).toEqual(["commit-list-resize-message", "commit-list-resize-hash"]);
    });

    test("gives each header cell and each border's cell the width its column is set to, inside the same room at the sides", () => {
        const { header, borders } = renderTable(["message", "author"]);
        for (const part of [header, borders]) {
            expect(part.className).toContain("[scrollbar-gutter:stable]");
            expect(part.firstElementChild?.className).toContain(columnLineClasses);
            expect(part.firstElementChild?.className).toContain("px-3");
            expect(cellsOf(part)[0].getAttribute("style")).toContain("flex-grow: 1");
            expect(cellsOf(part)[1].getAttribute("style")).toContain("width: 80px");
        }
    });

    test("scrolls the header and the borders sideways with the rows", () => {
        const { header, rows, borders } = renderTable(["message"]);
        rows.scrollLeft = 70;
        fireEvent.scroll(rows);
        expect(header.scrollLeft).toBe(70);
        expect(borders.scrollLeft).toBe(70);
    });

    test("scrolls the header and the rows sideways with the borders, which scroll when a handle out of view takes the focus", () => {
        const { header, rows, borders } = renderTable(["message"]);
        borders.scrollLeft = 40;
        fireEvent.scroll(borders);
        expect(header.scrollLeft).toBe(40);
        expect(rows.scrollLeft).toBe(40);
    });

    test("scrolls the rows by a turn of the wheel over a border", () => {
        const { rows, borders } = renderTable(["message"]);
        const scrollBy = jest.fn();
        rows.scrollBy = scrollBy;
        const handle = borders.querySelector("[role=separator]");
        if (!handle) {
            throw new Error("the message column drew no resize handle");
        }
        fireEvent(handle, createEvent.wheel(handle, {
            deltaX: 5,
            deltaY: 120,
        }));
        expect(scrollBy).toHaveBeenCalledWith({
            left: 5,
            top: 120,
            behavior: "auto",
        });
    });

    test("draws the rows in a scrolling area below the header", () => {
        const { header, rows } = renderTable(["message"]);
        expect(header.nextElementSibling).toBe(rows);
        expect(rows.className).toContain("overflow-auto");
        expect(rows.children[0].textContent).toBe("The rows.");
    });

    test("ends the scrolling area with an empty strip as wide as the columns, so the rows scroll as far as the borders", () => {
        const { rows } = renderTable(["message", "author"]);
        const strip = rows.lastElementChild;
        expect(strip?.getAttribute("aria-hidden")).toBe("true");
        expect(strip?.className).toContain(columnLineClasses);
        expect(strip?.className).toContain("px-3");
        expect(strip?.children[0].getAttribute("style")).toContain("min-width: 120px");
        expect(strip?.children[1].getAttribute("style")).toContain("width: 80px");
    });

    test("a drag on a column's handle reports the column and the width the drag reached", () => {
        const { borders, onResizeColumn } = renderTable(["author"]);
        const handle = borders.querySelector("[data-id=\"commit-list-resize-author\"]");
        expect(handle).not.toBeNull();
        if (!(handle instanceof HTMLElement)) {
            throw new Error("the author column drew no resize handle");
        }
        const cell = handle.parentElement;
        expect(cell).toBeInstanceOf(HTMLElement);
        if (cell instanceof HTMLElement) {
            jest.spyOn(cell, "getBoundingClientRect").mockReturnValue({
                x: 0,
                y: 0,
                left: 0,
                top: 0,
                width: 80,
                height: 20,
                right: 80,
                bottom: 20,
                toJSON: () => "",
            });
        }
        fireEvent.pointerDown(handle, {
            pointerId: 1,
            clientX: 300,
        });
        fireEvent.pointerMove(handle, {
            pointerId: 1,
            clientX: 340,
        });
        expect(onResizeColumn).toHaveBeenCalledWith("author", 120);
    });
});

describe("syncSidewaysScroll", () => {
    test("leaves the table alone when something inside a row scrolls", () => {
        const header = document.createElement("div");
        const rows = document.createElement("div");
        const cell = document.createElement("div");
        rows.append(cell);
        header.scrollLeft = 10;
        rows.scrollLeft = 10;
        cell.scrollLeft = 30;
        syncSidewaysScroll([header, rows], cell);
        expect(header.scrollLeft).toBe(10);
        expect(rows.scrollLeft).toBe(10);
    });
});
