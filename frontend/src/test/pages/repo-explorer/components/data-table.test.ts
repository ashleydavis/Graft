//
// Tests the common table component: renders it with the columns that show and a body below them,
// and checks the header row names each column in order with a resize handle at its right edge, that
// each cell takes the width its column is set to, that the header row never scrolls sideways, that
// dragging a handle reports the column and its new width, and that the body sits below the header.
//

import { fireEvent, render } from "@testing-library/react";
import { createElement } from "react";
import { commitTableColumns, defaultColumnChoices } from "../../../../lib/table-columns";
import { DataTable } from "../../../../pages/repo-explorer/components/data-table";

//
// jsdom has no pointer capture, which the handle takes during a drag, so the tests put Jest mocks on
// every element that record which pointer was captured and released.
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

    // The mock called with each column's id and new width.
    onResizeColumn: jest.Mock;
}

//
// Renders a table of the columns named shown with a body under its header, and returns the header
// and the mock the resize handles report to.
//
function renderTable(shownColumnIds: string[], choices = defaultColumnChoices(commitTableColumns)): IRenderedTable {
    const onResizeColumn = jest.fn();
    const shown = commitTableColumns.filter(column => shownColumnIds.includes(column.id));
    render(createElement(DataTable, {
        dataId: "commit-list",
        columns: shown,
        choices,
        onResizeColumn,
        children: createElement("div", {
            "data-id": "commit-list-scroll",
        }),
    }));
    const header = document.querySelector<HTMLElement>("[data-id=\"commit-list-header\"]");
    expect(header).toBeInstanceOf(HTMLElement);
    if (!header) {
        throw new Error("the table drew no header row");
    }
    return {
        header,
        onResizeColumn,
    };
}

describe("DataTable", () => {
    test("names each column that shows in a header row under the table's own data-id", () => {
        const { header } = renderTable(["message", "badges", "author"]);
        expect(header.children.length).toBe(3);
        expect(header.children[0].getAttribute("data-id")).toBe("commit-list-header-message");
        expect(header.children[0].textContent).toContain("Message");
        expect(header.children[1].getAttribute("data-id")).toBe("commit-list-header-badges");
        expect(header.children[2].getAttribute("data-id")).toBe("commit-list-header-author");
    });

    test("is styled as the commit list's header row has always been, and never scrolls sideways", () => {
        const { header } = renderTable(["message"]);
        expect(header.className).toContain("border-b");
        expect(header.className).toContain("text-[var(--color-text-muted)]");
        expect(header.className).toContain("[scrollbar-gutter:stable]");
        expect(header.className).toContain("overflow-y-hidden");
        expect(header.className).toContain("overflow-x-hidden");
    });

    test("puts a resize handle at the right edge of every column it names", () => {
        const { header } = renderTable(["message", "hash"]);
        const handles = Array.from(header.querySelectorAll("[role=separator]"));
        expect(handles.map(handle => handle.getAttribute("data-id"))).toEqual(["commit-list-resize-message", "commit-list-resize-hash"]);
    });

    test("gives each header cell the width its column is set to", () => {
        const { header } = renderTable(["message", "author"]);
        expect(header.children[0].getAttribute("style")).toContain("flex-grow: 1");
        expect(header.children[1].getAttribute("style")).toContain("width: 80px");
    });

    test("draws the body below the header", () => {
        const { header } = renderTable(["message"]);
        expect(header.nextElementSibling?.getAttribute("data-id")).toBe("commit-list-scroll");
    });

    test("a drag on a column's handle reports the column and the width the drag reached", () => {
        const { header, onResizeColumn } = renderTable(["author"]);
        const handle = header.querySelector("[data-id=\"commit-list-resize-author\"]");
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