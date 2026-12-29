//
// The common table component Graft's tables draw through: the header row that names the columns
// that show, with a resize handle at the right edge of each, and the rows the table draws below it.
//

import { JSX } from "react";
import { columnStyle, ITableColumn, ITableColumnChoices } from "../../../lib/table-columns";
import { ColumnResizeHandle } from "./column-resize-handle";

//
// What the table shows and what it reports.
//
export interface IDataTableProps {
    // The table's data-id. Its header row names itself from it, as "<data-id>-header", and each of
    // its resize handles as "<data-id>-resize-<column id>".
    dataId: string;

    // The columns that show, in the order they show.
    columns: ITableColumn[];

    // Whether each column shows and the width each resize handle set, which the header cells take
    // their widths from.
    choices: ITableColumnChoices;

    // Called with a column's id and its new width after a drag or a key press on its handle.
    onResizeColumn(columnId: string, widthPx: number): void;

    // The rows the table draws below its header.
    children: JSX.Element;
}

//
// Draws a table's header row above its rows: a cell for each column that shows, holding the column's
// name and a resize handle at its right edge, and the rows below it. The cells take their widths
// from the columns' choices, the same widths the rows' cells take, so a name sits over its column
// whatever width the handles set. The header row is small muted text of medium weight underlined by
// a border, with the scrollbar's room held back so the names line up with the rows as the table
// scrolls. It never scrolls sideways, so it shows no scrollbar of its own: when the columns are
// wider than the pane the rows scroll and the header clips at the pane's edge, because scrolling a
// row of column names sideways has no purpose.
//
export function DataTable({ dataId, columns, choices, onResizeColumn, children }: IDataTableProps): JSX.Element {
    return (
        <>
            <div data-id={`${dataId}-header`} className="flex flex-none items-center gap-3 border-b border-[var(--color-border)] px-3 py-[var(--space-1)] text-[length:var(--text-sm)] leading-[var(--leading-normal)] font-[var(--weight-medium)] text-[var(--color-text-muted)] [scrollbar-gutter:stable] overflow-y-hidden overflow-x-hidden">
                {columns.map(column => (
                    <div
                        key={column.id}
                        data-id={`${dataId}-header-${column.id}`}
                        style={columnStyle(column, choices)}
                        className="relative min-w-0 truncate"
                    >
                        {column.label}
                        <ColumnResizeHandle
                            label={column.label}
                            dataId={`${dataId}-resize-${column.id}`}
                            column={column}
                            onWidth={widthPx => onResizeColumn(column.id, widthPx)}
                        />
                    </div>
                ))}
            </div>
            {children}
        </>
    );
}