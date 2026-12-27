//
// The changes pane's column options: the group of its config drop-down where the user shows or hides
// each column of the pane's file lists and puts them back to the columns they start as.
//

import { Button, Switch } from "@mui/material";
import { JSX } from "react";
import { DetailTooltip } from "../../../components/tooltip";
import { isColumnShown, ITableColumn, ITableColumnChoices } from "../../../lib/table-columns";

//
// What the column options list and what they report.
//
export interface IChangesPaneOptionsProps {
    // Every column of the changes pane's file lists, in the order the group lists their switches in.
    columns: ITableColumn[];

    // What the file lists' columns are set to: which show and how wide each was dragged.
    choices: ITableColumnChoices;

    // Called when a column's switch is flipped, with the column's id and whether it shows.
    onChangeColumn(columnId: string, shown: boolean): void;

    // Called when the user clicks "Reset columns", which puts every column back to the choice and
    // width it starts at.
    onResetColumns(): void;
}

//
// Shows the pane's column options, a group of the drop-down its Config button opens. Under a
// "Columns" heading it lists every column of the file lists, each with its name, a line saying what
// the column shows and a switch, and a "Reset columns" button under them that puts every column
// back to the choice and width it starts at.
//
export function ChangesPaneOptions({ columns, choices, onChangeColumn, onResetColumns }: IChangesPaneOptionsProps): JSX.Element {
    return (
        <section aria-label="Columns" className="flex flex-col gap-[var(--space-2)]">
            <div data-id="changes-pane-options-columns-heading" className="text-[length:var(--text-sm)] font-[var(--weight-bold)] text-[var(--color-text-muted)]">
                Columns
            </div>
            {columns.map(({ id, label, detail }) => {
                const inputProps = {
                    "aria-label": `Show the ${label.toLowerCase()} column`,
                    "data-id": `changes-pane-options-toggle-column-${id}`,
                };
                return (
                    <div key={id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-[var(--space-3)]">
                        <div className="flex min-w-0 flex-col">
                            <span className="text-[length:var(--text-sm)] font-[var(--weight-medium)]">{label}</span>
                            <span className="text-[length:var(--text-xs)] text-[var(--color-text-muted)]">{detail}</span>
                        </div>
                        <Switch
                            size="small"
                            checked={isColumnShown(choices, id)}
                            onChange={event => onChangeColumn(id, event.target.checked)}
                            slotProps={{
                                input: inputProps,
                            }}
                        />
                    </div>
                );
            })}
            <DetailTooltip title="Reset columns" detail="Puts every column back to showing as it does by default and to the width it starts at.">
                <span className="block">
                    <Button
                        data-id="changes-pane-options-reset-columns"
                        variant="outlined"
                        size="small"
                        onClick={onResetColumns}
                    >
                        Reset columns
                    </Button>
                </span>
            </DetailTooltip>
        </section>
    );
}
