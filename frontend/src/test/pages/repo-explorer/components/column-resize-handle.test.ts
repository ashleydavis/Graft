//
// Tests the column resize handle: renders it in a column cell whose width the test sets, and checks
// it is a vertical separator with the column's limits and a column resize pointer, that it fills
// the gap after its cell from top to bottom, that its line marks the border between columns down
// its middle and shows in the accent colour under the pointer, that a drag moves the column's right
// edge with the pointer, that Left and Right make the column a step narrower or wider, that each
// stops at the column's limits, that a pointer moving with no drag changes no width, that its
// tooltip names the column and how to use the handle, and the fault a handle in no column cell
// reports.
//

import { fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { commitTableColumns, ITableColumn } from "../../../../lib/table-columns";
import { ColumnResizeHandle, resizedColumnWidthPx } from "../../../../pages/repo-explorer/components/column-resize-handle";
import { boxOfWidth } from "../../../fake-box";

//
// jsdom has no pointer capture, which the handle takes during a drag, so the tests put Jest mocks
// on every element that record which pointer was captured and released.
//
const setPointerCapture = jest.fn();
const releasePointerCapture = jest.fn();
Element.prototype.setPointerCapture = setPointerCapture;
Element.prototype.releasePointerCapture = releasePointerCapture;

//
// A pointer event as the browser sends it: a mouse event with the pointer's id. jsdom has no
// PointerEvent, so fireEvent would send a plain event with no pointer id or position, and the tests
// put this one on the window for fireEvent to make pointer events with.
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
// Picks one of the commit list's columns by its id, so a test can name the column the handle
// resizes without carrying undefined through the tests.
//
function columnOf(columnId: string): ITableColumn {
    const column = commitTableColumns.find(tableColumn => tableColumn.id === columnId);
    if (!column) {
        throw new Error(`the commit list has no ${columnId} column`);
    }
    return column;
}

//
// The author column of the commit list, which the handle resizes.
//
const authorColumn = columnOf("author");

//
// What a rendered handle reports, and the handle itself.
//
interface IRenderedHandle {
    // The handle's element.
    handle: HTMLElement;

    // The mock called with each new width.
    onWidth: jest.Mock;
}

//
// Renders the handle for the author column in a column cell whose width on screen is the width
// given, because jsdom lays out no page and the handle reads the column's width from its cell.
//
function renderHandle(cellWidthPx: number): IRenderedHandle {
    const onWidth = jest.fn();
    render(createElement("div", {
        children: createElement(ColumnResizeHandle, {
            label: "Author",
            dataId: "commit-list-resize-author",
            column: authorColumn,
            onWidth,
        }),
    }));
    const handle = screen.getByRole("separator");
    const cell = handle.parentElement;
    expect(cell).toBeInstanceOf(HTMLElement);
    if (cell instanceof HTMLElement) {
        jest.spyOn(cell, "getBoundingClientRect").mockReturnValue(boxOfWidth(cellWidthPx));
    }
    return {
        handle,
        onWidth,
    };
}

beforeEach(() => {
    setPointerCapture.mockClear();
    releasePointerCapture.mockClear();
});

afterEach(() => {
    jest.restoreAllMocks();
});

describe("ColumnResizeHandle", () => {
    test("is a focusable vertical separator named for its column, with the column's limits", () => {
        const { handle } = renderHandle(80);
        expect(handle.getAttribute("data-id")).toBe("commit-list-resize-author");
        expect(handle.getAttribute("aria-orientation")).toBe("vertical");
        expect(handle.getAttribute("aria-label")).toBe("Resize the Author column");
        expect(handle.getAttribute("aria-valuemin")).toBe("40");
        expect(handle.getAttribute("aria-valuemax")).toBe("400");
        expect(handle.tabIndex).toBe(0);
    });

    test("fills the gap after its cell from top to bottom, taking the pointer there with the column resize pointer, and has a line down its middle that marks the border between columns and shows in the accent colour under the pointer", () => {
        const { handle } = renderHandle(80);
        expect(handle.className).toContain("w-[var(--space-3)]");
        expect(handle.className).toContain("absolute");
        expect(handle.className).toContain("left-full");
        expect(handle.className).toContain("top-0");
        expect(handle.className).toContain("bottom-0");
        expect(handle.className).toContain("pointer-events-auto");
        expect(handle.className).toContain("cursor-col-resize");
        const line = handle.firstElementChild;
        expect(line).not.toBeNull();
        expect(line?.getAttribute("aria-hidden")).toBe("true");
        expect(line?.className).toContain("absolute");
        expect(line?.className).toContain("left-[calc(50%-1px)]");
        expect(line?.className).toContain("top-0");
        expect(line?.className).toContain("bottom-0");
        expect(line?.className).toContain("w-[2px]");
        expect(line?.className).toContain("bg-[var(--color-border)]");
        expect(line?.className).toContain("group-hover:bg-[var(--color-select-pane)]");
        expect(line?.className).toContain("group-focus-visible:bg-[var(--color-select-pane)]");
        expect(line?.className).toContain("group-active:bg-[var(--color-select-pane)]");
    });

    test("a drag moves the column's right edge with the pointer, holding the pointer until it is let go", () => {
        const { handle, onWidth } = renderHandle(80);
        fireEvent.pointerDown(handle, {
            pointerId: 7,
            clientX: 300,
        });
        expect(setPointerCapture).toHaveBeenCalledWith(7);
        fireEvent.pointerMove(handle, {
            pointerId: 7,
            clientX: 350,
        });
        fireEvent.pointerMove(handle, {
            pointerId: 7,
            clientX: 260,
        });
        expect(onWidth.mock.calls).toEqual([[130], [40]]);
        fireEvent.pointerUp(handle, {
            pointerId: 7,
            clientX: 260,
        });
        expect(releasePointerCapture).toHaveBeenCalledWith(7);
        fireEvent.pointerMove(handle, {
            pointerId: 7,
            clientX: 400,
        });
        expect(onWidth).toHaveBeenCalledTimes(2);
    });

    test("a drag stops at the column's limits", () => {
        const { handle, onWidth } = renderHandle(80);
        fireEvent.pointerDown(handle, {
            pointerId: 1,
            clientX: 300,
        });
        fireEvent.pointerMove(handle, {
            pointerId: 1,
            clientX: 0,
        });
        fireEvent.pointerMove(handle, {
            pointerId: 1,
            clientX: 9000,
        });
        expect(onWidth.mock.calls).toEqual([[40], [400]]);
    });

    test("a pointer moving over the handle without a drag changes no width", () => {
        const { handle, onWidth } = renderHandle(80);
        fireEvent.pointerMove(handle, {
            pointerId: 1,
            clientX: 350,
        });
        expect(onWidth).not.toHaveBeenCalled();
    });

    test("Left and Right make the column 8 pixels narrower or wider and keep the key from scrolling the page", () => {
        const { handle, onWidth } = renderHandle(80);
        expect(fireEvent.keyDown(handle, {
            key: "ArrowRight",
        })).toBe(false);
        expect(fireEvent.keyDown(handle, {
            key: "ArrowLeft",
        })).toBe(false);
        expect(onWidth.mock.calls).toEqual([[88], [72]]);
    });

    test("Left and Right stop at the column's limits", () => {
        const narrow = renderHandle(40);
        fireEvent.keyDown(narrow.handle, {
            key: "ArrowLeft",
        });
        expect(narrow.onWidth).toHaveBeenCalledWith(40);
    });

    test("leaves any other key alone", () => {
        const { handle, onWidth } = renderHandle(80);
        expect(fireEvent.keyDown(handle, {
            key: "ArrowUp",
        })).toBe(true);
        expect(fireEvent.keyDown(handle, {
            key: "Enter",
        })).toBe(true);
        expect(onWidth).not.toHaveBeenCalled();
    });

    test("its tooltip names the column and how to use the handle", async () => {
        const { handle } = renderHandle(80);
        fireEvent.mouseOver(handle);
        expect(await screen.findByText("Resize the Author column")).toBeTruthy();
        expect(screen.getByText("Drag, or use Left and Right.")).toBeTruthy();
    });
});

describe("resizedColumnWidthPx", () => {
    test("reads the width of the column cell the handle sits in", () => {
        const cell = document.createElement("div");
        const handle = document.createElement("div");
        cell.append(handle);
        jest.spyOn(cell, "getBoundingClientRect").mockReturnValue(boxOfWidth(123));
        expect(resizedColumnWidthPx(handle)).toBe(123);
    });

    test("throws for a handle in no column cell, naming the fault and what to do", () => {
        expect(() => resizedColumnWidthPx(document.createElement("div"))).toThrow("A column resize handle was rendered outside a column cell, so there is no column width to read. Render the handle inside the cell of its column.");
    });
});