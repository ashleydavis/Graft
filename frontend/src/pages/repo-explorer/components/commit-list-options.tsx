//
// The commit list options: the commit pane header's options button and the drop-down it opens,
// where the user shows or hides each branch the commit list covers.
//

import { faSliders } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Button, IconButton, ListItemButton, Popover, Switch } from "@mui/material";
import { JSX, useState } from "react";
import { DetailTooltip } from "../../../components/tooltip";
import { branchName, canHideBranch, IBranchVisibility, isBranchVisible, selectBranch, showAllBranches, showOnlySelectedBranch, toggleBranchVisible } from "../../../lib/branch-visibility";
import { isColumnShown, ITableColumn, ITableColumnChoices } from "../../../lib/table-columns";

//
// What the options drop-down lists and what it reports.
//
export interface ICommitListOptionsProps {
    // The full ref names of the branches the commit list covers, in the order of their names, or
    // undefined while they are read.
    refNames: string[] | undefined;

    // Why the branches could not be read, or undefined.
    error: string | undefined;

    // Which branches are visible and which row is selected.
    visibility: IBranchVisibility;

    // Every column of the commit list, in the order the drop-down lists their switches in.
    columns: ITableColumn[];

    // What the commit list's columns are set to: which show and how wide each was dragged.
    choices: ITableColumnChoices;

    // Called when the drop-down opens, so the branches are read afresh.
    onOpen(): void;

    // Called with the visibility a toggle, a row or a button changed it to.
    onChangeVisibility(visibility: IBranchVisibility): void;

    // Called when a column's switch is flipped, with the column's id and whether it shows.
    onChangeColumn(columnId: string, shown: boolean): void;

    // Called when the user clicks "Reset columns", which puts every column back to the choice and
    // width it starts at.
    onResetColumns(): void;
}

//
// Shows the style guide's options button, the sliders icon with a tooltip naming what it does.
// A click opens a drop-down under it, aligned to its right edge, as the style guide's commit list
// options are. Under a "Branches" heading the drop-down lists each branch by name with a toggle
// that shows or hides it. Clicking a row selects the branch for "Show only this branch", which is
// disabled while no row is selected. "Show all branches" shows every branch. The toggle of the
// only visible branch is disabled, so the list always reads at least one branch. Under a "Columns"
// heading it lists every column of the commit list, each with its name,
// a line saying what the column shows and a switch, and a "Reset columns" button under them that
// puts every column back to the choice and width it starts at. The groups sit
// in a column, so another group of options can go under the branches. Escape or a click outside
// closes it.
//
export function CommitListOptions({ refNames, error, visibility, columns, choices, onOpen, onChangeVisibility, onChangeColumn, onResetColumns }: ICommitListOptionsProps): JSX.Element {
    const [anchor, setAnchor] = useState<HTMLElement | undefined>(undefined);

    //
    // Data attributes go in objects of their own, because TypeScript checks an object held in a
    // variable less strictly than one written in place, so MaterialUI's backdrop type accepts
    // them.
    //
    const backdropProps = {
        "data-id": "commit-pane-options-backdrop",
    };

    return (
        <>
            <DetailTooltip title="Commit list options" detail="Which branches and columns show.">
                <IconButton
                    data-id="commit-pane-options"
                    size="small"
                    aria-label="Commit list options"
                    aria-haspopup="dialog"
                    aria-expanded={anchor !== undefined}
                    onClick={event => {
                        setAnchor(event.currentTarget);
                        onOpen();
                    }}
                >
                    <FontAwesomeIcon icon={faSliders} />
                </IconButton>
            </DetailTooltip>
            <Popover
                data-id="commit-pane-options-menu"
                open={anchor !== undefined}
                anchorEl={anchor}
                onClose={() => setAnchor(undefined)}
                anchorOrigin={{
                    vertical: "bottom",
                    horizontal: "right",
                }}
                transformOrigin={{
                    vertical: "top",
                    horizontal: "right",
                }}
                slotProps={{
                    paper: {
                        className: "mt-[var(--space-1)]",
                        role: "dialog",
                        "aria-label": "Commit list options",
                    },
                    backdrop: backdropProps,
                }}
            >
                <div className="flex w-[min(calc(var(--space-8)*10),calc(100vw-var(--space-8)))] flex-col gap-[var(--space-3)] p-[var(--space-4)]">
                    <section aria-label="Branches" className="flex flex-col gap-[var(--space-2)]">
                        <div data-id="commit-pane-options-branches-heading" className="text-[length:var(--text-sm)] font-[var(--weight-bold)] text-[var(--color-text-muted)]">
                            Branches
                        </div>
                        <BranchRows refNames={refNames} error={error} visibility={visibility} onChangeVisibility={onChangeVisibility} />
                        <div className="flex flex-wrap gap-[var(--space-2)]">
                            <Button
                                data-id="commit-pane-options-show-only"
                                variant="outlined"
                                size="small"
                                disabled={visibility.selectedRefName === undefined}
                                onClick={() => onChangeVisibility(showOnlySelectedBranch(visibility))}
                            >
                                Show only this branch
                            </Button>
                            <Button
                                data-id="commit-pane-options-show-all"
                                variant="outlined"
                                size="small"
                                onClick={() => onChangeVisibility(showAllBranches(visibility))}
                            >
                                Show all branches
                            </Button>
                        </div>
                    </section>
                    <section aria-label="Columns" className="flex flex-col gap-[var(--space-2)]">
                        <div data-id="commit-pane-options-columns-heading" className="text-[length:var(--text-sm)] font-[var(--weight-bold)] text-[var(--color-text-muted)]">
                            Columns
                        </div>
                        {columns.map(({ id, label, detail }) => {
                            const inputProps = {
                                "aria-label": `Show the ${label.toLowerCase()} column`,
                                "data-id": `commit-pane-options-toggle-column-${id}`,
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
                                    data-id="commit-pane-options-reset-columns"
                                    variant="outlined"
                                    size="small"
                                    onClick={onResetColumns}
                                >
                                    Reset columns
                                </Button>
                            </span>
                        </DetailTooltip>
                    </section>
                </div>
            </Popover>
        </>
    );
}

//
// What the branch rows list and what they report.
//
export interface IBranchRowsProps {
    // The full ref names of the branches, or undefined while they are read.
    refNames: string[] | undefined;

    // Why the branches could not be read, or undefined.
    error: string | undefined;

    // Which branches are visible and which row is selected.
    visibility: IBranchVisibility;

    // Called with the visibility a toggle or a row changed it to.
    onChangeVisibility(visibility: IBranchVisibility): void;
}

//
// Shows why the branches could not be read, "Loading the branches." while they are read, or a row
// for each branch: its name, which selects the branch when clicked, and its toggle. The rows
// scroll when there are more than fit.
//
export function BranchRows({ refNames, error, visibility, onChangeVisibility }: IBranchRowsProps): JSX.Element {
    if (error !== undefined) {
        return (
            <p data-id="commit-pane-options-error" role="alert" className="m-0 rounded-[var(--radius-md)] bg-[var(--color-danger-subtle)] px-3 py-2 text-[length:var(--text-sm)] text-[var(--color-text)]">
                {error}
            </p>
        );
    }
    if (refNames === undefined) {
        return (
            <div data-id="commit-pane-options-loading" className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">
                Loading the branches.
            </div>
        );
    }
    return (
        <ul data-id="commit-pane-options-branches" className="m-0 flex max-h-[calc(var(--space-8)*8)] list-none flex-col overflow-y-auto p-0">
            {refNames.map(refName => {
                const name = branchName(refName);
                const isVisible = isBranchVisible(visibility, refName);
                const inputProps = {
                    "aria-label": `Show the ${name} branch`,
                    "data-id": `commit-pane-options-toggle-${refName}`,
                };
                return (
                    <li key={refName} className="flex items-center gap-[var(--space-2)]">
                        <ListItemButton
                            data-id={`commit-pane-options-branch-${refName}`}
                            selected={visibility.selectedRefName === refName}
                            onClick={() => onChangeVisibility(selectBranch(visibility, refName))}
                            className="min-w-0 flex-1 rounded-[var(--radius-sm)] px-[var(--space-2)] py-[var(--space-1)]"
                        >
                            <span className="truncate font-[family-name:var(--font-mono)] text-[length:var(--text-sm)] text-[var(--color-text)]">
                                {name}
                            </span>
                        </ListItemButton>
                        <Switch
                            size="small"
                            checked={isVisible}
                            disabled={isVisible && !canHideBranch(visibility, refNames, refName)}
                            onChange={() => onChangeVisibility(toggleBranchVisible(visibility, refNames, refName))}
                            slotProps={{
                                input: inputProps,
                            }}
                        />
                    </li>
                );
            })}
        </ul>
    );
}
