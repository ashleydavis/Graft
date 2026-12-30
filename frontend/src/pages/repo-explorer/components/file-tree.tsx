//
// A file list's tree: the list's files laid out as the tree view's rows, directory rows drawn by
// the tree view's row component with their +/- toggles and file rows drawn by the list that shows
// them, so the tree draws with the same rows, guide lines and toggles as every tree in Graft. A
// click on a directory's row, or on its toggle, opens or closes the directory. The collapsed
// directories are the tree's own, so each list keeps its own as the user folds them.
//

import { JSX, useState } from "react";
import { TreeRow } from "../../../components/tree-row";
import { fileTreeEntries, IFileTreeFile } from "../../../lib/file-list-view";
import { TreeGuide } from "../../../lib/tree-rows";

//
// What one of the list's file rows shows and reports, as the list draws it.
//
export interface IFileTreeRowProps<File extends IFileTreeFile> {
    // The file the row shows.
    file: File;

    // The pieces of tree line the row's indent columns draw.
    guides: TreeGuide[];

    // Whether the file is selected, which the row shows on the selected background.
    isSelected: boolean;

    // Whether the file's pane is open, which the row shows with a bar at its left edge.
    isOpen: boolean;

    // Called when the user clicks the row.
    onSelect(): void;
}

//
// What the tree shows and what it reports.
//
export interface IFileTreeProps<File extends IFileTreeFile> {
    // The data-id of the tree, which the data-ids of its directory rows and toggles start with,
    // so a page with several trees can tell them apart.
    dataId: string;

    // The files the tree lists, in the order the list shows them.
    files: File[];

    // The path of the selected file, which the tree shows as selected, or undefined.
    selectedPath: string | undefined;

    // The path of the file whose pane is open, which the tree shows with a bar at its left edge,
    // or undefined.
    openPath: string | undefined;

    // Called with the path of the file the user clicks.
    onSelectFile(path: string): void;

    // Draws a file's row with its tree lines, whether the file is selected, whether its pane is
    // open and the call that selects it. The element it returns carries the key React lists the
    // rows by.
    renderFileRow(row: IFileTreeRowProps<File>): JSX.Element;
}

//
// EXPERIMENT: how many of the tree's rows are put on the page, from VITE_EXPERIMENT_DRAWN_ROWS in the build's environment.
// Without it every row is, as in the real app. 50 is more than the list has room to show, as a list that draws only the rows in
// view would. The whole tree is still worked out from every file.
//
const EXPERIMENT_DRAWN_ROWS = Number(import.meta.env.VITE_EXPERIMENT_DRAWN_ROWS || Infinity);

//
// Shows the files as a tree: one row per directory and per file, each directory's row before the
// rows of its items, with the tree's guide lines and toggles. Every directory starts open, as a
// list of changed files does. A file's row is drawn by the list that shows it, which gives the
// file's icon, its name, its tooltip and its menu, and marks the selected file and the open one.
//
export function FileTree<File extends IFileTreeFile>({ dataId, files, selectedPath, openPath, onSelectFile, renderFileRow }: IFileTreeProps<File>): JSX.Element {
    const [collapsedDirectories, setCollapsedDirectories] = useState<ReadonlySet<string>>(new Set());
    const entries = fileTreeEntries(files, collapsedDirectories);

    //
    // Opens or closes the directory at `path`, hiding or showing the rows inside it.
    //
    function toggleDirectory(path: string): void {
        const next = new Set(collapsedDirectories);
        if (next.has(path)) {
            next.delete(path);
        }
        else {
            next.add(path);
        }
        setCollapsedDirectories(next);
    }

    return (
        <>
            {entries.slice(0, EXPERIMENT_DRAWN_ROWS).map(entry => {
                if (!entry.file) {
                    return (
                        <TreeRow
                            key={entry.row.path}
                            dataId={dataId}
                            row={entry.row}
                            guides={entry.guides}
                            isOpen={entry.directoryIsOpen}
                            isSelected={false}
                            icon={undefined}
                            actions={undefined}
                            onSelect={() => toggleDirectory(entry.row.path)}
                            onToggle={() => toggleDirectory(entry.row.path)}
                        />
                    );
                }
                const file = entry.file;
                return renderFileRow({
                    file,
                    guides: entry.guides,
                    isSelected: file.path === selectedPath,
                    isOpen: file.path === openPath,
                    onSelect: () => onSelectFile(file.path),
                });
            })}
        </>
    );
}
