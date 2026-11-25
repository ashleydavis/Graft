//
// One row of a tree view, as the style guide's TreeDirectoryRow and TreeFileRow draw it: its tree
// lines, ending in the +/- toggle on a directory's row, its icon and its name. The row is a
// MaterialUI ListItemButton, so it shows the style guide's hover and selected colours.
//

import { faFile, faFolder, faFolderOpen } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { ListItemButton } from "@mui/material";
import { JSX } from "react";
import { ITreeRow, TreeGuide } from "../lib/tree-rows";
import { ITreeDirectory, TreeGuides } from "./tree-guides";

//
// What a row shows and the callbacks its clicks call.
//
export interface ITreeRowProps {
    // The data-id of the tree, which the row's data-id and its toggle's start with.
    dataId: string;

    // The row's directory or file.
    row: ITreeRow;

    // The row's tree lines.
    guides: TreeGuide[];

    // Whether a directory's rows show, which a directory's row draws as its toggle and folder.
    isOpen: boolean;

    // Whether the row is selected.
    isSelected: boolean;

    // Called when the user clicks the row.
    onSelect(): void;

    // Called when the user clicks a directory's toggle.
    onToggle(): void;
}

//
// Shows the row. A click on it selects it. A directory's row opens and closes with its toggle
// alone, shows an open or a closed folder to match and draws in the muted text colour, as the
// style guide's directory rows do.
//
export function TreeRow({ dataId, row, guides, isOpen, isSelected, onSelect, onToggle }: ITreeRowProps): JSX.Element {
    let directory: ITreeDirectory | undefined = undefined;
    let icon = faFile;
    let label = row.path;
    let expanded: boolean | undefined = undefined;
    let colour = "";
    if (row.isDirectory) {
        directory = {
            dataId: `${dataId}-toggle-${row.path}`,
            path: row.path,
            isOpen,
            onToggle,
        };
        icon = faFolder;
        if (isOpen) {
            icon = faFolderOpen;
        }
        label = `Directory ${row.path}`;
        expanded = isOpen;
        colour = "text-[var(--color-text-muted)]";
    }
    return (
        <ListItemButton
            component="li"
            data-id={`${dataId}-row-${row.path}`}
            aria-label={label}
            aria-expanded={expanded}
            selected={isSelected}
            tabIndex={-1}
            onClick={onSelect}
            className={`flex items-center gap-2 px-2 text-[length:var(--text-sm)] ${colour}`}
        >
            <TreeGuides guides={guides} directory={directory} />
            <FontAwesomeIcon icon={icon} className="flex-none text-[length:var(--icon-sm)]" />
            <span className="min-w-0 flex-1 truncate">{row.name}</span>
        </ListItemButton>
    );
}
