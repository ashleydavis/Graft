//
// The file list view control: the button in a file list pane's header that shows the view its
// files show by its icon and opens the drop-down where the user picks any of the three views, as
// the style guide's commit explorer's view control does.
//

import { faFolderTree, faList, faTableColumns, IconDefinition } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { IconButton, Popover, ToggleButton, ToggleButtonGroup, Tooltip } from "@mui/material";
import { JSX, useState } from "react";
import { DetailTooltip } from "../../../components/tooltip";
import { FileListView, FILE_LIST_VIEWS } from "../../../lib/file-list-view";

//
// One of the three views the control picks: the view itself, the name its toggle shows and the
// icon its toggle and the header's button show.
//
export interface IFileViewControl {
    // The view.
    view: FileListView;

    // The name of the view, as the toggle's tooltip and label show it.
    label: string;

    // The icon of the view.
    icon: IconDefinition;
}

//
// The three views the control picks, by view, with the name and icon of each as the style guide's
// commit explorer gives them.
//
export const FILE_VIEW_CONTROLS: Record<FileListView, IFileViewControl> = {
    paths: {
        view: "paths",
        label: "Full paths",
        icon: faList,
    },
    columns: {
        view: "columns",
        label: "File name and directory",
        icon: faTableColumns,
    },
    tree: {
        view: "tree",
        label: "Tree",
        icon: faFolderTree,
    },
};

//
// Returns the control of the view, whose icon the header's button shows and whose toggle the
// drop-down picks.
//
export function fileViewControlOf(view: FileListView): IFileViewControl {
    return FILE_VIEW_CONTROLS[view];
}

//
// What the control shows and what it reports.
//
export interface IFileViewControlProps {
    // The data-id of the pane the control sits in, which the control's data-ids start with, so a
    // page with several panes can tell them apart.
    dataId: string;

    // The view the pane's files show.
    view: FileListView;

    // Called with the view the user picks in the drop-down.
    onChangeView(view: FileListView): void;
}

//
// Shows the style guide's options button with the icon of the view the pane's files show now, its
// tooltip naming what it does and the key, T, which moves through the views. A click opens a
// drop-down under it, aligned to its right edge, as the style guide's commit explorer's view
// control is: under a "List files as" heading, the three views as toggle buttons in the order T
// moves through them, the view the pane shows now picked, each with its name in a tooltip. Picking
// a view reports it and closes the drop-down, as the theme menu's rows do. Escape or a click
// outside closes the drop-down.
//
export function FileViewControl({ dataId, view, onChangeView }: IFileViewControlProps): JSX.Element {
    const [anchor, setAnchor] = useState<HTMLElement | undefined>(undefined);
    const control = fileViewControlOf(view);

    const backdropProps = {
        "data-id": `${dataId}-file-view-backdrop`,
    };

    return (
        <>
            <DetailTooltip title="List files as" detail="Full paths, file name and directory, or a tree of directories. Key: T.">
                <IconButton
                    data-id={`${dataId}-file-view`}
                    size="small"
                    aria-label="List files as"
                    aria-haspopup="dialog"
                    aria-expanded={anchor !== undefined}
                    onClick={event => setAnchor(event.currentTarget)}
                >
                    <FontAwesomeIcon icon={control.icon} />
                </IconButton>
            </DetailTooltip>
            <Popover
                data-id={`${dataId}-file-view-menu`}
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
                        "aria-label": "List files as",
                    },
                    backdrop: backdropProps,
                }}
            >
                <div className="flex w-[min(calc(var(--space-8)*10),calc(100vw-var(--space-8)))] flex-col gap-[var(--space-3)] p-[var(--space-4)]">
                    <section aria-label="List files as" className="flex flex-col gap-[var(--space-2)]">
                        <div data-id={`${dataId}-file-view-heading`} className="text-[length:var(--text-sm)] font-[var(--weight-bold)] text-[var(--color-text-muted)]">
                            List files as
                        </div>
                        <ToggleButtonGroup
                            size="small"
                            exclusive
                            value={view}
                            onChange={(_event, next: FileListView | null) => {
                                if (next) {
                                    onChangeView(next);
                                    setAnchor(undefined);
                                }
                            }}
                            aria-label="List files as"
                        >
                            {FILE_LIST_VIEWS.map(fileView => {
                                const each = fileViewControlOf(fileView);
                                return (
                                    <Tooltip key={fileView} title={each.label}>
                                        <ToggleButton
                                            data-id={`${dataId}-file-view-${fileView}`}
                                            value={fileView}
                                            aria-label={each.label}
                                        >
                                            <FontAwesomeIcon icon={each.icon} />
                                        </ToggleButton>
                                    </Tooltip>
                                );
                            })}
                        </ToggleButtonGroup>
                    </section>
                </div>
            </Popover>
        </>
    );
}