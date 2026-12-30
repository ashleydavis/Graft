//
// The tree view every tree in Graft draws with, such as the directory browser and the file lists,
// so every tree looks and behaves the same: the bar with the search button, Expand all and Collapse
// all, the search box while search mode is on, one row per item shown with its tree lines and +/-
// toggle and the tree keys while the tree has the keyboard focus.
//

import { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { List } from "@mui/material";
import { JSX, KeyboardEvent, ReactNode, useEffect, useRef, useState } from "react";
import { isSearchApplied, isSearchKey, searchTreeRows, selectionInMatches } from "../lib/search";
import { isAllKeyCollapsing, rowAfterMove, treeKeyAction } from "../lib/tree-keys";
import { directoryItems, directoryPaths, ITreeItem, initialOpenDirectories, parentDirectory, rowHolding, shownRows, treeGuides, treeRows } from "../lib/tree-rows";
import { SearchBox, useSearchMode } from "./search-box";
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

    // Called with the path of the row Up or Down selects, after the row is selected, so a page can
    // show what the row holds as the selection moves, as the directory browser opens a repo.
    onMoveToRow(path: string): void;

    // Called with the path of the selected row when the user presses Enter in the tree, so a page
    // can open it, as the directory browser opens a repo or goes into a directory.
    onEnterRow(path: string): void;
}

//
// Shows the tree and keeps which directories are open, which row is selected and which directory
// the tree is focused on. A click on a row selects it and a click on a toggle opens or closes its
// directory. With the keyboard focus in the tree, Up and Down move the selection, which is passed
// on to the page, E or Space opens or closes the selected directory, F focuses the tree on it, U
// goes to the directory above and A expands or collapses every directory. A click on a row and
// Enter on the selected row are passed on to the page, which decides what they open. The search
// button or Ctrl+F starts search mode, whose box shows under the bar and takes the keys. Once a
// search is applied the tree shows each row
// whose name holds the search, with the directories above it, Up and Down move through the matching
// rows only and Enter opens only a matching row. Escape or the box's close button ends search mode,
// shows the tree as it was and gives the keys back to the tree.
//
export function TreeView({ dataId, label, items, isOpenAtStart, onOpenDirectory, rowIcon, rowActions, onClickRow, onMoveToRow, onEnterRow }: ITreeViewProps): JSX.Element {
    const [openDirectories, setOpenDirectories] = useState(() => initialOpenDirectories(items, isOpenAtStart));
    const [selectedPath, setSelectedPath] = useState<string | undefined>(undefined);
    const [focusedPath, setFocusedPath] = useState("");
    const treeRef = useRef<HTMLDivElement>(null);
    const search = useSearchMode(() => treeRef.current?.focus());
    const allDirectories = directoryPaths(treeRows(items));
    const focusedRows = treeRows(directoryItems(items, focusedPath));
    const treeSearch = searchTreeRows(focusedRows, search.query);
    const isSearching = isSearchApplied(search.query);
    let rows = shownRows(focusedRows, openDirectories);
    let movePaths = rows.map(row => row.path);
    if (isSearching) {
        rows = treeSearch.rows;
        movePaths = treeSearch.matchPaths;
    }
    const guides = treeGuides(rows);

    useEffect(() => {
        if (isSearchApplied(search.query)) {
            setSelectedPath(selected => selectionInMatches(selected, treeSearch.matchPaths));
        }
    }, [search.query]);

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
    // Moves the selection one row up for step -1 or down for step 1 and passes the newly selected
    // row on to the page. With no rows the selection stays empty and the page is left as it is.
    //
    function moveSelection(step: number): void {
        console.assert(Math.abs(step) === 1, `The tree moves one row at a time, so step ${step} is a bug.`);
        const movedPath = rowAfterMove(movePaths, selectedPath, step);
        setSelectedPath(movedPath);
        if (movedPath !== undefined) {
            console.assert(movePaths.includes(movedPath), `The row ${movedPath} the selection moved to is not one of the tree's rows.`);
            onMoveToRow(movedPath);
        }
    }

    //
    // Does what a tree key does to the tree, and leaves every other key to the page.
    //
    function onKeyDown(event: KeyboardEvent): void {
        if (isSearchKey(event)) {
            event.preventDefault();
            event.stopPropagation();
            search.open();
            return;
        }
        const action = treeKeyAction(event);
        if (!action) {
            return;
        }
        event.preventDefault();
        if (action === "up") {
            moveSelection(-1);
            return;
        }
        if (action === "down") {
            moveSelection(1);
            return;
        }
        if (action === "parent") {
            focusParent();
            return;
        }
        if (action === "enter") {
            const enteredPath = selectionInMatches(selectedPath, movePaths);
            if (enteredPath !== undefined) {
                onEnterRow(enteredPath);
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
        <div ref={treeRef} data-id={dataId} tabIndex={0} onKeyDown={onKeyDown} className="outline-none focus-visible:shadow-[inset_0_0_0_var(--focus-ring-width)_var(--color-focus)]">
            <TreeBar dataId={dataId} focusedPath={focusedPath} onBack={focusParent} onExpandAll={expandAll} onCollapseAll={collapseAll} search={search} searchWhat={label.toLowerCase()} />
            <SearchBox search={search} what={label.toLowerCase()} dataId={`${dataId}-search-box`} matchCount={treeSearch.matchPaths.length} totalCount={focusedRows.length} />
            {isSearching && treeSearch.matchPaths.length === 0 && (
                <p data-id={`${dataId}-no-matches`} className="m-0 px-3 py-2 text-[length:var(--text-sm)] text-[var(--color-text-muted)]">No rows match the search.</p>
            )}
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
                        heightPx={undefined}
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
