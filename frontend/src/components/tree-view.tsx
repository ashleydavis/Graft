//
// The tree view every tree in Graft draws with, such as the directory browser and the file lists,
// so every tree looks and behaves the same: the bar with Expand all and Collapse all, one row per
// item shown with its tree lines and +/- toggle and the tree keys while the tree has the keyboard
// focus.
//

import { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { List } from "@mui/material";
import { JSX, KeyboardEvent, ReactNode, useState } from "react";
import { isAllKeyCollapsing, rowAfterMove, treeKeyAction } from "../lib/tree-keys";
import { directoryItems, directoryPaths, ITreeItem, initialOpenDirectories, parentDirectory, rowHolding, shownRows, treeGuides, treeRows } from "../lib/tree-rows";
import { TreeBar } from "./tree-bar";
import { TreeRow } from "./tree-row";

//
// What the tree view shows and the callback it calls when a directory opens.
//
export interface ITreeViewProps {
    // The data-id of the tree, which the data-ids of its bar, rows and toggles start with, so a
    // page with several trees can tell them apart.
    dataId: string;

    // What the tree holds, such as "Changed files", which names it for assistive technology.
    label: string;

    // The items at the top of the tree.
    items: ITreeItem[];

    // Whether every directory is open when the tree first shows, as in a list of changed files,
    // rather than collapsed, as in the directory browser.
    isOpenAtStart: boolean;

    // Called with a directory's path each time the user opens it, so a page that reads a
    // directory's items only as it is opened, such as the directory browser, can read them.
    onOpenDirectory(path: string): void;

    // Picks the icon the row of the item at the path shows in place of its folder or file icon,
    // as the directory browser shows the Git icon on a repo, or undefined for the usual icon.
    rowIcon(path: string): IconDefinition | undefined;

    // Picks what the row of the item at the path shows after its name, such as a repo's menu in
    // the directory browser, or undefined for nothing.
    rowActions(path: string): ReactNode | undefined;

    // Called with the path of a row the user clicks, after the row is selected, so a page can act
    // on the click, as the directory browser opens a repo.
    onClickRow(path: string): void;

    // Called with the path of the selected row when the user presses Enter in the tree, so a page
    // can open it, as the directory browser opens a repo or goes into a directory.
    onEnterRow(path: string): void;
}

//
// Shows the tree and keeps which directories are open, which row is selected and which directory
// the tree is focused on. A click on a row selects it and a click on a toggle opens or closes its
// directory. With the keyboard focus in the tree, Up and Down move the selection, E or Space opens
// or closes the selected directory, F focuses the tree on it, U goes to the directory above and A
// expands or collapses every directory. A click on a row and Enter on the selected row are passed
// on to the page, which decides what they open.
//
export function TreeView({ dataId, label, items, isOpenAtStart, onOpenDirectory, rowIcon, rowActions, onClickRow, onEnterRow }: ITreeViewProps): JSX.Element {
    const [openDirectories, setOpenDirectories] = useState(() => initialOpenDirectories(items, isOpenAtStart));
    const [selectedPath, setSelectedPath] = useState<string | undefined>(undefined);
    const [focusedPath, setFocusedPath] = useState("");
    const allDirectories = directoryPaths(treeRows(items));
    const rows = shownRows(treeRows(directoryItems(items, focusedPath)), openDirectories);
    const guides = treeGuides(rows);

    //
    // Opens or closes the directory at `path`, calling onOpenDirectory when it opens.
    //
    function setDirectoryOpen(path: string, isOpen: boolean): void {
        const next = new Set(openDirectories);
        if (isOpen) {
            next.add(path);
        }
        else {
            next.delete(path);
        }
        setOpenDirectories(next);
        if (isOpen) {
            if (!openDirectories.has(path)) {
                onOpenDirectory(path);
            }
        }
    }

    //
    // Opens every directory of the tree, calling onOpenDirectory for each one that was closed.
    //
    function expandAll(): void {
        const opened = allDirectories.filter(directory => !openDirectories.has(directory));
        setOpenDirectories(new Set(allDirectories));
        for (const directory of opened) {
            onOpenDirectory(directory);
        }
    }

    //
    // Closes every directory of the tree.
    //
    function collapseAll(): void {
        setOpenDirectories(new Set());
    }

    //
    // Focuses the tree on the directory at `path`, showing only the items inside it. It opens the
    // directory too, so its items are read and it shows open when the tree goes back up.
    //
    function focusDirectory(path: string): void {
        setDirectoryOpen(path, true);
        setFocusedPath(path);
        setSelectedPath(undefined);
    }

    //
    // Focuses the tree on the directory above the focused one, or on the top of the tree from a
    // directory at the top, with the row that holds the directory it came from selected.
    //
    function focusParent(): void {
        if (focusedPath === "") {
            return;
        }
        const parent = parentDirectory(focusedPath);
        setSelectedPath(rowHolding(treeRows(directoryItems(items, parent)), focusedPath));
        setFocusedPath(parent);
    }

    //
    // Does what a tree key does to the tree, and leaves every other key to the page.
    //
    function onKeyDown(event: KeyboardEvent): void {
        const action = treeKeyAction(event);
        if (!action) {
            return;
        }
        event.preventDefault();
        if (action === "up") {
            setSelectedPath(rowAfterMove(rows.map(row => row.path), selectedPath, -1));
            return;
        }
        if (action === "down") {
            setSelectedPath(rowAfterMove(rows.map(row => row.path), selectedPath, 1));
            return;
        }
        if (action === "parent") {
            focusParent();
            return;
        }
        if (action === "enter") {
            if (selectedPath !== undefined) {
                onEnterRow(selectedPath);
            }
            return;
        }
        if (action === "all") {
            if (isAllKeyCollapsing(allDirectories, openDirectories)) {
                collapseAll();
            }
            else {
                expandAll();
            }
            return;
        }
        const selected = rows.find(row => row.path === selectedPath);
        if (!selected?.isDirectory) {
            return;
        }
        if (action === "toggle") {
            setDirectoryOpen(selected.path, !openDirectories.has(selected.path));
        }
        else {
            focusDirectory(selected.path);
        }
    }

    return (
        <div data-id={dataId} tabIndex={0} onKeyDown={onKeyDown} className="outline-none focus-visible:shadow-[inset_0_0_0_var(--focus-ring-width)_var(--color-focus)]">
            <TreeBar dataId={dataId} focusedPath={focusedPath} onBack={focusParent} onExpandAll={expandAll} onCollapseAll={collapseAll} />
            <List aria-label={label} className="py-1">
                {rows.map((row, index) => (
                    <TreeRow
                        key={row.path}
                        dataId={dataId}
                        row={row}
                        guides={guides[index]}
                        isOpen={openDirectories.has(row.path)}
                        isSelected={row.path === selectedPath}
                        icon={rowIcon(row.path)}
                        actions={rowActions(row.path)}
                        onSelect={() => {
                            setSelectedPath(row.path);
                            onClickRow(row.path);
                        }}
                        onToggle={() => setDirectoryOpen(row.path, !openDirectories.has(row.path))}
                    />
                ))}
            </List>
        </div>
    );
}
