//
// One row of a tree view, as the style guide's TreeDirectoryRow and TreeFileRow draw it: its tree
// lines, ending in the +/- toggle on a directory's row, its icon and its name. The row is a
// MaterialUI ListItemButton, so it shows the style guide's hover and selected colours.
//

import { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { faFile, faFolder, faFolderOpen } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { ListItemButton } from "@mui/material";
import { JSX, ReactNode } from "react";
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

    // The icon the row shows in place of its folder or file icon, as the directory browser shows
    // the Git icon on a repo, or undefined for the usual icon.
    icon: IconDefinition | undefined;

    // What the row shows after its name, such as a repo's menu in the directory browser, or
    // undefined for nothing.
    actions: ReactNode | undefined;

    // The height the row is given in pixels, for a virtual list that has to know it, or undefined
    // for the height of what the row shows.
    heightPx: number | undefined;

    // Called when the user clicks the row.
    onSelect(): void;

    // Called when the user clicks a directory's toggle.
    onToggle(): void;
}

//
// Shows the row. A click on it selects it. A directory's row opens and closes with its toggle
// alone, shows an open or a closed folder to match and draws in the muted text colour, as the
// style guide's directory rows do. The icon given takes the folder's or the file's place, and the
// actions show at the row's end. The icon's data-id names the icon and the row's path, so a smoke
// test can tell which icon a row shows.
//
export function TreeRow({ dataId, row, guides, isOpen, isSelected, icon: givenIcon, actions, heightPx, onSelect, onToggle }: ITreeRowProps): JSX.Element {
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
    if (givenIcon) {
        icon = givenIcon;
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
            style={{
                height: heightPx,
            }}
        >
            <TreeGuides guides={guides} directory={directory} />
            <FontAwesomeIcon icon={icon} data-id={`${dataId}-icon-${icon.iconName}-${row.path}`} className="flex-none text-[length:var(--icon-sm)]" />
            <span className="min-w-0 flex-1 truncate">{row.name}</span>
            {actions}
        </ListItemButton>
    );
}
