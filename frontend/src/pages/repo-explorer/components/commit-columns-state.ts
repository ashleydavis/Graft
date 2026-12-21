//
// Keeps which columns of the commit list show, reads them from Graft's state file as the repo
// explorer opens and saves each change, so Graft starts with the columns as they were left.
//

import { useEffect, useRef, useState } from "react";
import { commitColumnOrder, commitColumnStateKey, CommitColumn, defaultCommitColumns, ICommitColumns, savedCommitColumn } from "../../../lib/commit-columns";

//
// The columns that show and the call that changes one, for the repo explorer page to give the
// commit pane.
export interface ISavedCommitColumns {
    // Which columns of the commit list show.
    columns: ICommitColumns;

    // Shows or hides one column and saves the choice in Graft's state file.
    changeColumn(column: CommitColumn, shown: boolean): void;
}

//
// Reads the columns from Graft's state file when the component that calls it is first shown, and
// returns them with the call that changes one. A choice the user makes before the reads end is
// kept, because it is newer than the saved ones. A failed read or save is logged with what to
// expect, and the columns fall back to the defaults: the badges shown, and no author, no date and
// no short hash.
export function useSavedCommitColumns(): ISavedCommitColumns {
    const [columns, setColumns] = useState<ICommitColumns>(defaultCommitColumns);
    const changedColumns = useRef<CommitColumn[]>([]);

    useEffect(() => {
        for (const column of commitColumnOrder) {
            const stateKey = commitColumnStateKey(column);
            window.ziggy.getState<boolean>(stateKey)
                .then(value => {
                    if (changedColumns.current.includes(column)) {
                        return;
                    }
                    setColumns(previous => ({
                        ...previous,
                        [column]: savedCommitColumn(value, defaultCommitColumns[column]),
                    }));
                })
                .catch(error => {
                    console.error(`Graft could not read whether the ${column} column of the commit list shows from its state file at ${stateKey}: ${String(error)}. The column starts as it does by default until it is changed.`);
                });
        }
    }, []);

    function changeColumn(column: CommitColumn, shown: boolean): void {
        changedColumns.current = [...changedColumns.current, column];
        setColumns(previous => ({
            ...previous,
            [column]: shown,
        }));
        const stateKey = commitColumnStateKey(column);
        window.ziggy.setState(stateKey, shown).catch(error => {
            console.error(`Graft could not save whether the ${column} column of the commit list shows in its state file at ${stateKey}: ${String(error)}. The column stays as it is until Graft closes, and the next run starts as the file holds.`);
        });
    }

    return {
        columns,
        changeColumn,
    };
}