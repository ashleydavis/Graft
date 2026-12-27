//
// Keeps what the columns of one of Graft's tables are set to: which show and how wide each was
// dragged. It reads them from Graft's state file as the repo explorer opens and saves each change,
// so Graft starts with the table's columns as they were left.
//

import { useEffect, useRef, useState } from "react";
import { clampColumnWidth, columnById, columnChoice, defaultColumnChoices, ITableColumn, ITableColumnChoice, ITableColumnChoices, savedColumnShown, savedColumnWidth, TableId, tableColumnChoicesKey, tableColumnWidthKey } from "../../../lib/table-columns";

//
// What a table's columns are set to and the calls that change them, for the repo explorer page to
// give the pane that holds the table.
//
export interface ISavedTableColumns {
    // What every column of the table is set to, keyed by the column's id.
    choices: ITableColumnChoices;

    // Shows or hides one column and saves the choice in Graft's state file.
    changeShown(columnId: string, shown: boolean): void;

    // Sets one column's width and saves it in Graft's state file, for a drag or a key press on the
    // column's resize handle.
    changeWidth(columnId: string, widthPx: number): void;

    // Puts every column back to the choice and width it starts at and clears them from Graft's
    // state file, for the "Reset columns" button in the pane's options drop-down.
    resetColumns(): void;
}

//
// Reads the columns from Graft's state file when the component that calls it is first shown, and
// returns them with the calls that change them. A choice the user makes before the reads end is
// kept, because it is newer than the saved ones. A failed read or save is logged with what to
// expect, and the column falls back to the choice it starts at.
//
export function useSavedTableColumns(tableId: TableId, columns: ITableColumn[]): ISavedTableColumns {
    const [choices, setChoices] = useState<ITableColumnChoices>(() => defaultColumnChoices(columns));
    const changedColumns = useRef<string[]>([]);

    useEffect(() => {
        for (const column of columns) {
            const choicesKey = tableColumnChoicesKey(tableId, column.id);
            window.ziggy.getState<boolean>(choicesKey)
                .then(value => {
                    if (changedColumns.current.includes(column.id)) {
                        return;
                    }
                    setChoices(previous => ({
                        ...previous,
                        [column.id]: {
                            ...columnChoice(previous, column),
                            shown: savedColumnShown(value, column.defaultShown),
                        },
                    }));
                })
                .catch(error => {
                    console.error(`Graft could not read whether the ${column.label} column shows from its state file at ${choicesKey}: ${String(error)}. The column starts as it does by default until it is changed.`);
                });
            const widthKey = tableColumnWidthKey(tableId, column.id);
            window.ziggy.getState<number>(widthKey)
                .then(value => {
                    if (changedColumns.current.includes(column.id)) {
                        return;
                    }
                    setChoices(previous => ({
                        ...previous,
                        [column.id]: {
                            ...columnChoice(previous, column),
                            widthPx: savedColumnWidth(value, column),
                        },
                    }));
                })
                .catch(error => {
                    console.error(`Graft could not read the width of the ${column.label} column from its state file at ${widthKey}: ${String(error)}. The column starts at the width it does by default until it is dragged.`);
                });
        }
    }, [tableId, columns]);

    function saveColumnChoice(columnId: string, choice: ITableColumnChoice): void {
        changedColumns.current = [...changedColumns.current, columnId];
        setChoices(previous => ({
            ...previous,
            [columnId]: choice,
        }));
    }

    function changeShown(columnId: string, shown: boolean): void {
        const column = columnById(columns, columnId);
        const choicesKey = tableColumnChoicesKey(tableId, columnId);
        saveColumnChoice(columnId, {
            ...columnChoice(choices, column),
            shown,
        });
        window.ziggy.setState(choicesKey, shown).catch(error => {
            console.error(`Graft could not save whether the ${column.label} column shows in its state file at ${choicesKey}: ${String(error)}. The column stays as it is until Graft closes, and the next run starts as the file holds.`);
        });
    }

    function changeWidth(columnId: string, widthPx: number): void {
        const column = columnById(columns, columnId);
        const clampedWidthPx = clampColumnWidth(widthPx, column);
        const widthKey = tableColumnWidthKey(tableId, columnId);
        saveColumnChoice(columnId, {
            ...columnChoice(choices, column),
            widthPx: clampedWidthPx,
        });
        window.ziggy.setState(widthKey, clampedWidthPx).catch(error => {
            console.error(`Graft could not save the width of the ${column.label} column in its state file at ${widthKey}: ${String(error)}. The column stays as it is until Graft closes, and the next run starts as the file holds.`);
        });
    }

    function resetColumns(): void {
        for (const column of columns) {
            changedColumns.current = [...changedColumns.current, column.id];
            window.ziggy.setState(tableColumnChoicesKey(tableId, column.id), column.defaultShown).catch(error => {
                console.error(`Graft could not put the ${column.label} column back to showing as it does by default in its state file at ${tableColumnChoicesKey(tableId, column.id)}: ${String(error)}. The column stays as it is until Graft closes.`);
            });
            window.ziggy.setState(tableColumnWidthKey(tableId, column.id), undefined).catch(error => {
                console.error(`Graft could not put the ${column.label} column back to the width it starts at in its state file at ${tableColumnWidthKey(tableId, column.id)}: ${String(error)}. The column stays as it is until Graft closes.`);
            });
        }
        setChoices(defaultColumnChoices(columns));
    }

    return {
        choices,
        changeShown,
        changeWidth,
        resetColumns,
    };
}