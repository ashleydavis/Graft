//
// The strip in the gap after one of a table's columns, as tall as the table, which a drag or the
// Left and Right keys move to make the column narrower or wider, as the repo explorer's panes are
// resized.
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
// Reads the width on screen of the column's cell the handle sits in. The table lays that cell out
// at the column's width, so the cell is as wide as the column. A handle in no cell is a fault in
// the table that renders it, so it throws rather than return a width that would jump the column to
// its limit.
//
export function resizedColumnWidthPx(handle: HTMLElement): number {
    const columnCell = handle.parentElement;
    if (!columnCell) {
        throw new Error("A column resize handle was rendered outside a column cell, so there is no column width to read. Render the handle inside the cell of its column.");
    }
    return columnCell.getBoundingClientRect().width;
}

//
// Draws the handle as a strip that fills the gap after its column's cell from the top of the table
// to the bottom, so it covers none of the cells' text, with a line down its middle that marks the
// border between columns. The line shows all the time in the border colour, so it is clear where to
// grab, and in the accent colour under the pointer, while dragging and while the handle has the
// keyboard focus. The strip takes the pointer itself, because the layer the table draws its borders
// in lets the pointer through to the rows. Dragging moves the column's right edge with the pointer,
// Left and Right move it a step, each inside the column's limits. It holds the pointer during a
// drag, so the drag goes on when the pointer leaves the strip. It is a vertical separator for
// assistive technology, with the column's limits. Its tooltip waits half a second, as the tooltips
// in the rows do, so it stays closed while the pointer passes over the border on its way across a
// row.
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
            enterDelay={500}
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
                className="group pointer-events-auto absolute left-full top-0 bottom-0 w-[var(--space-3)] cursor-col-resize touch-none outline-none"
            >
                <span aria-hidden="true" className="absolute left-[calc(50%-1px)] top-0 bottom-0 w-[2px] bg-[var(--color-border)] transition-colors group-hover:bg-[var(--color-select-pane)] group-focus-visible:bg-[var(--color-select-pane)] group-active:bg-[var(--color-select-pane)]" />
            </div>
        </Tooltip>
    );
}