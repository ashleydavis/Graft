//
// The columns of Graft's tables and the logic behind them: which columns each table has and what
// each one shows, how wide each starts and how far it may be dragged, the key paths each column's
// choice and width take in Graft's state file and the values read back from it.
//

import type { CSSProperties } from "react";
import type { IJsonValue } from "ziggy";

//
// The tables Graft draws through the common table component. Each names the keys its columns'
// choices and widths take in Graft's state file, so the two tables keep their settings apart.
//
export type TableId = "commits" | "changes";

//
// One column of a Graft table.
//
export interface ITableColumn {
    // The column's id, which names its data-ids and its keys in Graft's state file.
    id: string;

    // The column's name in the header row and in the pane's options drop-down.
    label: string;

    // What the column shows, as the line under its name in the drop-down.
    detail: string;

    // The width the column starts at, in pixels, or undefined for the column that takes the room
    // the other columns leave.
    defaultWidthPx: number | undefined;

    // How narrow the column may go, in pixels.
    minWidthPx: number;

    // How wide the column may go, in pixels.
    maxWidthPx: number;

    // Whether the column shows with no saved choice.
    defaultShown: boolean;
}

//
// What one column of a table is set to: whether it shows, and the width its resize handle set in
// pixels, or undefined while the column takes the width its own definition gives it.
//
export interface ITableColumnChoice {
    // Whether the column shows.
    shown: boolean;

    // The width the resize handle set, in pixels, or undefined for the column's own width.
    widthPx: number | undefined;
}

//
// What every column of one table is set to, keyed by the column's id.
//
export type ITableColumnChoices = Record<string, ITableColumnChoice>;

//
// The columns of the commit list, in the order they show in a row and the order the commit pane's
// options drop-down lists their switches in. The title takes the room the other columns leave, so
// the list reads the same at any width the pane's resize handle gives it.
//
export const commitTableColumns: ITableColumn[] = [
    {
        id: "message",
        label: "Message",
        detail: "The commit's title.",
        defaultWidthPx: undefined,
        minWidthPx: 120,
        maxWidthPx: 1200,
        defaultShown: true,
    },
    {
        id: "badges",
        label: "Badges",
        detail: "The branches and tags on each commit.",
        defaultWidthPx: 160,
        minWidthPx: 40,
        maxWidthPx: 400,
        defaultShown: true,
    },
    {
        id: "author",
        label: "Author",
        detail: "Who wrote the commit.",
        defaultWidthPx: 80,
        minWidthPx: 40,
        maxWidthPx: 400,
        defaultShown: false,
    },
    {
        id: "date",
        label: "Date",
        detail: "When the commit was written.",
        defaultWidthPx: 52,
        minWidthPx: 40,
        maxWidthPx: 400,
        defaultShown: false,
    },
    {
        id: "hash",
        label: "Hash",
        detail: "The commit's short hash.",
        defaultWidthPx: 60,
        minWidthPx: 40,
        maxWidthPx: 400,
        defaultShown: false,
    },
];

//
// The columns of the changes pane's file lists, in the order they show in a row and the order the
// pane's options drop-down lists their switches in. The file takes the room the status leaves, so
// a long path is cut short rather than pushing the menu off the row. The stage button and the file
// path menu sit beside the columns as the row's own controls, as they do today.
//
export const changesTableColumns: ITableColumn[] = [
    {
        id: "status",
        label: "Status",
        detail: "How the file changed, as git's one letter status.",
        defaultWidthPx: 64,
        minWidthPx: 32,
        maxWidthPx: 200,
        defaultShown: false,
    },
    {
        id: "file",
        label: "File",
        detail: "The file's icon and its path from the root of the repo.",
        defaultWidthPx: undefined,
        minWidthPx: 120,
        maxWidthPx: 1200,
        defaultShown: true,
    },
];

//
// How far one press of Left or Right moves a column's edge, in pixels. Half the step a pane's
// resize handle takes, because a column is narrower than a pane and the same step moves it a large
// share of its width.
//
export const COLUMN_RESIZE_KEY_STEP = 8;

//
// Builds the key path in Graft's state file of whether one column of a table shows, such as
// commits.columns.badges, so useSavedTableColumns reads and saves each column's choice at a key of
// its own. The commit list's keys are the ones its columns were saved at before the columns became
// common to every table.
//
export function tableColumnChoicesKey(tableId: TableId, columnId: string): string {
    return `${tableId}.columns.${columnId}`;
}

//
// Builds the key path in Graft's state file of the width one column of a table was dragged to, such
// as commits.widths.author, kept apart from the column's choice so a column that shows or hides
// keeps the width it was dragged to.
//
export function tableColumnWidthKey(tableId: TableId, columnId: string): string {
    return `${tableId}.widths.${columnId}`;
}

//
// Makes what a column starts as with no saved choice: whether it shows and no width, so the column
// takes the width its own definition gives it.
//
export function defaultColumnChoice(column: ITableColumn): ITableColumnChoice {
    return {
        shown: column.defaultShown,
        widthPx: undefined,
    };
}

//
// Makes what every column of a table starts as with no saved choice, keyed by the column's id, so a
// table with nothing saved in Graft's state file still lays its columns out.
//
export function defaultColumnChoices(columns: ITableColumn[]): ITableColumnChoices {
    const choices: ITableColumnChoices = {};
    for (const column of columns) {
        choices[column.id] = defaultColumnChoice(column);
    }
    return choices;
}

//
// Picks what one column is set to from the choices a table holds: the saved choice when it has one
// and the column's own default when it does not, so a column added after a run of Graft, or one
// whose key was never written, still shows at the width it starts at.
//
export function columnChoice(choices: ITableColumnChoices, column: ITableColumn): ITableColumnChoice {
    const choice = choices[column.id];
    if (choice === undefined) {
        return defaultColumnChoice(column);
    }
    return choice;
}

//
// Rounds a width to a whole pixel and keeps it inside the column's limits, so a column is never
// dragged or saved narrower than it can show its name or wider than the table has room for.
//
export function clampColumnWidth(widthPx: number, column: ITableColumn): number {
    return Math.round(Math.min(Math.max(widthPx, column.minWidthPx), column.maxWidthPx));
}

//
// Works out the column's width after a drag that started at startClientX with the column
// startWidthPx wide has reached clientX, so the column's right edge follows the pointer inside the
// column's limits.
//
export function draggedColumnWidth(startWidthPx: number, startClientX: number, clientX: number, column: ITableColumn): number {
    return clampColumnWidth(startWidthPx + clientX - startClientX, column);
}

//
// Works out the column's width after the key is pressed on its resize handle: a step narrower for
// Left and a step wider for Right, inside the column's limits. Any other key leaves the width
// undefined, because the handle leaves it alone.
//
export function steppedColumnWidth(widthPx: number, key: string, column: ITableColumn): number | undefined {
    if (key === "ArrowLeft") {
        return clampColumnWidth(widthPx - COLUMN_RESIZE_KEY_STEP, column);
    }
    if (key === "ArrowRight") {
        return clampColumnWidth(widthPx + COLUMN_RESIZE_KEY_STEP, column);
    }
    return undefined;
}

//
// Picks whether a column shows from the value the state file holds for it: the saved value when it
// is a boolean and `fallback` for any other value, so a missing or unreadable value leaves the
// column as it starts by default.
//
export function savedColumnShown(value: IJsonValue | undefined, fallback: boolean): boolean {
    if (typeof value === "boolean") {
        return value;
    }
    return fallback;
}

//
// Works out the width from the value read from Graft's state file: a number is kept inside the
// column's limits, in case the file was edited outside Graft, and anything else, a missing value
// among them, is undefined, so the column takes the width its own definition gives it.
//
export function savedColumnWidth(value: IJsonValue | undefined, column: ITableColumn): number | undefined {
    if (typeof value !== "number") {
        return undefined;
    }
    return clampColumnWidth(value, column);
}

//
// Picks the columns of a table that show, in the order the table lists them, so the header row and
// every row lay their cells out over the same columns.
//
export function shownColumns(columns: ITableColumn[], choices: ITableColumnChoices): ITableColumn[] {
    return columns.filter(column => columnChoice(choices, column).shown);
}

//
// Picks whether one column of a table shows, so a row can leave the column's cell out without
// holding the whole list of columns that show. The choices always hold every column of the table,
// because a table's choices start from its own defaults, so the column is always there to read.
//
export function isColumnShown(choices: ITableColumnChoices, columnId: string): boolean {
    return choices[columnId].shown;
}

//
// Picks one of a table's columns by its id, so a row or a call that names a column can take its
// width and its limits from the column itself. A table has no column it was not given, so a call
// for one it does not have is a fault in the caller rather than a column that silently does nothing.
//
export function columnById(columns: ITableColumn[], columnId: string): ITableColumn {
    const column = columns.find(tableColumn => tableColumn.id === columnId);
    if (!column) {
        throw new Error(`Graft was asked for the ${columnId} column, which the table does not have. Its columns are: ${columns.map(tableColumn => tableColumn.id).join(", ")}.`);
    }
    return column;
}

//
// Works out the width to lay a column out at: the width its resize handle set, else the width its
// own definition gives it, or undefined for the column that takes the room the other columns leave.
//
export function columnWidthPx(column: ITableColumn, choices: ITableColumnChoices): number | undefined {
    const choice = columnChoice(choices, column);
    if (choice.widthPx !== undefined) {
        return choice.widthPx;
    }
    return column.defaultWidthPx;
}

//
// Makes the style that gives a header cell or a row's cell the column's width, so a row's cells
// line up with the names above them whatever width the resize handles set. A column that takes the
// room the other columns leave grows to fill it and never goes below its own limit.
//
export function columnStyle(column: ITableColumn, choices: ITableColumnChoices): CSSProperties {
    const widthPx = columnWidthPx(column, choices);
    if (widthPx === undefined) {
        return {
            flexGrow: 1,
            flexShrink: 1,
            flexBasis: "0",
            minWidth: `${column.minWidthPx}px`,
        };
    }
    return {
        flexGrow: 0,
        flexShrink: 0,
        flexBasis: `${widthPx}px`,
        width: `${widthPx}px`,
    };
}