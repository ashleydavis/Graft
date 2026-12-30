//
// The common table component Graft's tables draw through: the header row that names the columns
// that show, the rows the table draws below it, and the borders between the columns, which run the
// full height of the table and resize the columns.
//

import { JSX, ReactNode, RefObject, WheelEvent } from "react";
import { columnStyle, ITableColumn, TableColumnChoices } from "../../../lib/table-columns";
import { ColumnResizeHandle } from "./column-resize-handle";

//
// What the table shows and what it reports.
//
export interface IDataTableProps {
    // The table's data-id. Its header row names itself from it, as "<data-id>-header", its
    // scrolling area as "<data-id>-scroll" and each of its resize handles as
    // "<data-id>-resize-<column id>".
    dataId: string;

    // The columns that show, in the order they show.
    columns: ITableColumn[];

    // Whether each column shows and the width each resize handle set, which the header cells take
    // their widths from.
    choices: TableColumnChoices;

    // The Tailwind classes of the room the rows leave at the left of their first column and at the
    // right of their last, which the header and the borders leave too, so they line up with the
    // rows.
    insetClass: string;

    // Called with a column's id and its new width after a drag or a key press on its handle.
    onResizeColumn(columnId: string, widthPx: number): void;

    // Holds the scrolling area the table draws its rows in, for a table that measures or scrolls
    // it.
    scrollRef: RefObject<HTMLDivElement | null>;

    // The rows, which the table draws in its scrolling area below its header.
    children: ReactNode;
}

//
// The Tailwind classes of a line of column cells: as wide as its columns and the room beside them,
// or as the pane when that is wider. The header, the borders and the strip under the rows each hold
// one, so all three scroll sideways the same distance.
//
export const columnLineClasses = "flex w-max min-w-full gap-3";

//
// Scrolls the header row, the rows and the column borders sideways together, when any one of them
// scrolls, so every name and border stays on its column when the columns are wider than the pane.
// The rows scroll when the user moves them, and the borders when the keyboard focus reaches a
// resize handle that is out of view. A scroll of anything inside a row is left alone.
//
export function syncSidewaysScroll(tableParts: Element[], scrolledPart: EventTarget): void {
    const source = tableParts.find(part => part === scrolledPart);
    if (!source) {
        return;
    }
    for (const part of tableParts) {
        part.scrollLeft = source.scrollLeft;
    }
}

//
// Scrolls a table's rows by a turn of the mouse wheel over a resize handle, because the handles lie
// over the rows and would otherwise keep the wheel from reaching them. The table always draws the
// rows just before its borders, so the element there is never missing.
//
export function scrollRowsUnderBorders(event: WheelEvent<HTMLDivElement>): void {
    event.currentTarget.previousElementSibling!.scrollBy({
        left: event.deltaX,
        top: event.deltaY,
        behavior: "auto",
    });
}

//
// Draws a table's header row above its rows, with the borders between the columns over both, so
// every table in Graft names, lines up and resizes its columns the same way. It takes the columns
// that show, what each is set to and the rows to draw, and reports the width a border is dragged
// to. The header row and the borders take their widths from the columns' choices, the same widths
// the rows' cells take, so a name and a border sit on their column whatever width the handles set.
// The header row is small muted text of medium weight underlined by a border. It shows no scrollbar
// of its own: when the columns are wider than the pane the rows have the scrollbar, and the header
// and the borders follow them.
//
export function DataTable({ dataId, columns, choices, insetClass, scrollRef, onResizeColumn, children }: IDataTableProps): JSX.Element {
    return (
        <div
            data-id={`${dataId}-table`}
            className="relative flex min-h-0 flex-1 flex-col"
            onScrollCapture={event => syncSidewaysScroll(Array.from(event.currentTarget.children), event.target)}
        >
            {/*
              The scrollbar's room is held back here and in the borders, so the names and the borders
              line up with the rows as the table scrolls.
            */}
            <div data-id={`${dataId}-header`} className="flex-none overflow-hidden border-b border-[var(--color-border)] text-[length:var(--text-sm)] leading-[var(--leading-normal)] font-[var(--weight-medium)] text-[var(--color-text-muted)] [scrollbar-gutter:stable]">
                <div className={`${columnLineClasses} items-center py-[var(--space-1)] ${insetClass}`}>
                    {columns.map(column => (
                        <div
                            key={column.id}
                            data-id={`${dataId}-header-${column.id}`}
                            style={columnStyle(column, choices)}
                            className="min-w-0 truncate"
                        >
                            {column.label}
                        </div>
                    ))}
                </div>
            </div>
            <div ref={scrollRef} data-id={`${dataId}-scroll`} className="min-h-0 flex-1 overflow-auto [scrollbar-gutter:stable]">
                {children}
                {/*
                  An empty strip as wide as the columns and the room beside them, so the rows scroll
                  as far as the header and the borders do, even in a table with no rows, and the last
                  border comes into view. It is a pixel high because the system web view on Linux
                  counts no width for a strip with no height, and its margin takes the pixel back so
                  it adds none to the rows.
                */}
                <div aria-hidden="true" className={`${columnLineClasses} -mt-px h-px ${insetClass}`}>
                    {columns.map(column => <div key={column.id} style={columnStyle(column, choices)} />)}
                </div>
            </div>
            {/*
              The borders are a layer over the whole table, each column's resize handle in the gap
              after its cell, so a border runs the full height of the table and is dragged from
              anywhere on it. The layer lets the pointer through to the rows everywhere but on the
              handles.
            */}
            <div data-id={`${dataId}-borders`} className="pointer-events-none absolute inset-0 overflow-hidden [scrollbar-gutter:stable]" onWheel={scrollRowsUnderBorders}>
                <div className={`${columnLineClasses} h-full ${insetClass}`}>
                    {columns.map(column => (
                        <div key={column.id} style={columnStyle(column, choices)} className="relative min-w-0">
                            <ColumnResizeHandle
                                label={column.label}
                                dataId={`${dataId}-resize-${column.id}`}
                                column={column}
                                onWidth={widthPx => onResizeColumn(column.id, widthPx)}
                            />
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
