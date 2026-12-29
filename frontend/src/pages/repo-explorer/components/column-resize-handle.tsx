//
// The strip at the right edge of one of a table's header cells, which a drag or the Left and Right
// keys move to make the column narrower or wider, as the repo explorer's panes are resized.
//

import Tooltip from "@mui/material/Tooltip";
import { JSX, KeyboardEvent, PointerEvent, useRef } from "react";
import { draggedColumnWidth, ITableColumn, steppedColumnWidth } from "../../../lib/table-columns";

//
// What the handle resizes and what it reports.
//
export interface IColumnResizeHandleProps {
    // The column's name, as in "Author", which the tooltip and the label for assistive technology
    // show.
    label: string;

    // The handle's data-id, which the smoke tests find it by.
    dataId: string;

    // The column it resizes, whose limits bound the width the drag and the keys move it to.
    column: ITableColumn;

    // Called with the column's new width after a drag moves or a key press.
    onWidth(widthPx: number): void;
}

//
// Where a drag started: the pointer's distance from the window's left edge and the column's width.
//
interface IDragStart {
    // The pointer's distance from the window's left edge as the drag started, in pixels.
    pointerClientX: number;

    // The column's width as the drag started, in pixels.
    widthPx: number;
}

//
// Reads the width on screen of the header cell the handle sits in. The handle is placed inside the
// cell at its right edge, so the cell is the column's width. A handle in no cell is a fault in the
// table that renders it, so it throws rather than return a width that would jump the column to its
// limit.
//
export function resizedColumnWidthPx(handle: HTMLElement): number {
    const headerCell = handle.parentElement;
    if (!headerCell) {
        throw new Error("A column resize handle was rendered outside a header cell, so there is no column width to read. Render the handle inside the header cell of its column.");
    }
    return headerCell.getBoundingClientRect().width;
}

//
// Draws the handle as a strip down the right edge of its header cell, with a line at the cell's
// right edge that marks the border between columns: it shows all the time in the border colour, so
// it is clear where to grab, and in the accent colour under the pointer, while dragging and while
// the handle has the keyboard focus. Dragging moves the column's right edge with the pointer, Left
// and Right move it a step, each inside the column's limits. It holds the pointer during a drag, so
// the drag goes on when the pointer leaves the strip. It is a vertical separator for assistive
// technology, with the column's limits.
//
export function ColumnResizeHandle({ label, dataId, column, onWidth }: IColumnResizeHandleProps): JSX.Element {
    const dragStart = useRef<IDragStart | undefined>(undefined);

    function onPointerDown(event: PointerEvent<HTMLDivElement>): void {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        dragStart.current = {
            pointerClientX: event.clientX,
            widthPx: resizedColumnWidthPx(event.currentTarget),
        };
    }

    function onPointerMove(event: PointerEvent<HTMLDivElement>): void {
        if (!dragStart.current) {
            return;
        }
        onWidth(draggedColumnWidth(dragStart.current.widthPx, dragStart.current.pointerClientX, event.clientX, column));
    }

    function onPointerUp(event: PointerEvent<HTMLDivElement>): void {
        dragStart.current = undefined;
        event.currentTarget.releasePointerCapture(event.pointerId);
    }

    function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
        const widthPx = steppedColumnWidth(resizedColumnWidthPx(event.currentTarget), event.key, column);
        if (widthPx === undefined) {
            return;
        }
        event.preventDefault();
        onWidth(widthPx);
    }

    return (
        <Tooltip
            title={(
                <span className="flex flex-col gap-[2px] py-[2px]">
                    <span className="font-[var(--weight-bold)]">{`Resize the ${label} column`}</span>
                    <span className="text-[length:var(--text-xs)] font-[var(--weight-normal)] opacity-80">Drag, or use Left and Right.</span>
                </span>
            )}
            placement="top"
            followCursor
        >
            <div
                data-id={dataId}
                role="separator"
                aria-orientation="vertical"
                aria-label={`Resize the ${label} column`}
                aria-valuemin={column.minWidthPx}
                aria-valuemax={column.maxWidthPx}
                tabIndex={0}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onKeyDown={onKeyDown}
                className="group absolute right-0 top-0 bottom-0 w-[var(--space-3)] cursor-col-resize touch-none outline-none"
            >
                <span aria-hidden="true" className="absolute right-0 top-0 bottom-0 w-[2px] rounded-[var(--radius-full)] bg-[var(--color-border)] transition-colors group-hover:bg-[var(--color-select-pane)] group-focus-visible:bg-[var(--color-select-pane)] group-active:bg-[var(--color-select-pane)]" />
            </div>
        </Tooltip>
    );
}