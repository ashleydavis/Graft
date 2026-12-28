//
// The ways a list of files shows in Graft's file lists, such as the commit details pane's changed
// files and the changes pane's Unstaged and Staged lists: full paths one per row, columns of file
// name and directory, or a tree of directories. It also lays the files out as the tree's rows and
// picks the files in the order a view lists them, so the arrow keys step through the files in the
// order the view shows.
//

import type { IJsonValue } from "ziggy";
import { directoryPaths, ITreeItem, ITreeRow, shownRows, treeGuides, treeRows, TreeGuide } from "./tree-rows";

//
// How a file list shows its files: full paths one per row, columns of file name and directory, or
// a tree of directories.
//
export type FileListView = "paths" | "columns" | "tree";

//
// The views a file list shows, in the order T moves through them: full paths, then columns of file
// name and directory, then a tree of directories.
//
export const FILE_LIST_VIEWS: FileListView[] = ["paths", "columns", "tree"];

//
// The view a file list shows when nothing is saved in Graft's state file: the tree, as the tree
// view spec gives every tree in Graft.
//
export const DEFAULT_FILE_LIST_VIEW: FileListView = "tree";

//
// Works out the view T moves to from the view a file list shows now: full paths to columns of file
// name and directory, columns to a tree, and a tree back to full paths.
//
export function nextFileListView(view: FileListView): FileListView {
    if (view === "paths") {
        return "columns";
    }
    if (view === "columns") {
        return "tree";
    }
    return "paths";
}

//
// Returns the view saved in Graft's state file, or the tree for any other value, such as a string
// that names no view or a missing value, so a window that has just started shows the saved view.
//
export function savedFileListView(value: IJsonValue | undefined): FileListView {
    if (value === "paths" || value === "columns" || value === "tree") {
        return value;
    }
    return DEFAULT_FILE_LIST_VIEW;
}

//
// A directory while the tree of a file list is being built: the directories inside it, by name,
// and the files inside it, by full path from the root of the repo.
//
export interface ITreeDirectory {
    // The directory's path from the root of the repo, empty for the top of the tree.
    path: string;

    // The directory's name, the last part of its path.
    name: string;

    // The directories inside, by name.
    directories: Map<string, ITreeDirectory>;

    // The files inside, by full path.
    files: string[];
}

//
// Makes the directory at the top of a tree of a file list, which holds the paths' directories
// until the tree's items are built from it.
//
export function newTreeDirectory(): ITreeDirectory {
    return {
        path: "",
        name: "",
        directories: new Map(),
        files: [],
    };
}

//
// Returns the directory named `name` inside `directory`, making it when the directory holds no
// such directory yet. The directory's path is the holder's path with the name added.
//
export function childDirectory(directory: ITreeDirectory, name: string): ITreeDirectory {
    let child = directory.directories.get(name);
    if (!child) {
        child = {
            path: directory.path === "" ? name : `${directory.path}/${name}`,
            name,
            directories: new Map(),
            files: [],
        };
        directory.directories.set(name, child);
    }
    return child;
}

//
// Lays the files' paths out as the tree's items: each path's directories built under the top of
// the tree and the path itself added to the deepest directory's files. The items are in no set
// order, because treeRows sorts them.
//
export function fileTreeItems(paths: string[]): ITreeItem[] {
    const root = newTreeDirectory();
    for (const path of paths) {
        const parts = path.split("/");
        let directory = root;
        for (const part of parts.slice(0, -1)) {
            directory = childDirectory(directory, part);
        }
        directory.files.push(path);
    }
    return treeItemsOf(root);
}

//
// Returns the items of the directory at `directory`: each directory inside as an item with the
// items of its own tree under it, then each file as an item named with the file's name, the last
// part of its path.
//
export function treeItemsOf(directory: ITreeDirectory): ITreeItem[] {
    const items: ITreeItem[] = [];
    for (const child of directory.directories.values()) {
        items.push({
            path: child.path,
            name: child.name,
            isDirectory: true,
            items: treeItemsOf(child),
        });
    }
    for (const path of directory.files) {
        items.push({
            path,
            name: path.slice(path.lastIndexOf("/") + 1),
            isDirectory: false,
            items: [],
        });
    }
    return items;
}

//
// Returns the files in the order `view` lists them: as they are for full paths and columns, which
// list the files in the order git gives them, and in the tree's row order for a tree, each file
// where the tree's rows put it, directories skipped because a directory is no file to open.
//
export function filesInViewOrder<File extends IFileTreeFile>(files: File[], view: FileListView): File[] {
    if (view !== "tree") {
        return files;
    }
    const filesByPath = new Map(files.map(file => [file.path, file]));
    const ordered: File[] = [];
    for (const row of treeRows(fileTreeItems(files.map(file => file.path)))) {
        if (row.isDirectory) {
            continue;
        }
        const file = filesByPath.get(row.path);
        if (file) {
            ordered.push(file);
        }
    }
    return ordered;
}

//
// One row of a file list's tree as it is drawn: the row itself, the tree lines its indent columns
// draw, and the file for a file's row. A directory's row holds no file, because a directory is no
// file to open.
//
export interface IFileTreeEntry<File extends IFileTreeFile> {
    // The row: a directory, a run of directories or a file.
    row: ITreeRow;

    // The file the row shows, or undefined for a directory's row.
    file: File | undefined;

    // The pieces of tree line the row's indent columns draw.
    guides: TreeGuide[];

    // Whether the row's directory is open, which a directory's row shows as its toggle and its
    // open folder. A file's row holds no open directory, so it is false.
    directoryIsOpen: boolean;
}

//
// A file of a file list: its path from the root of the repo, which names its row.
//
export interface IFileTreeFile {
    // The file's path from the root of the repo.
    path: string;
}

//
// Lays the files out as the tree's drawn rows: every directory open except the ones in
// `collapsedDirectories`, each row with its tree lines, and each file's row with its file. The
// rows run in the tree's order, each directory's row before the rows of its items.
//
export function fileTreeEntries<File extends IFileTreeFile>(files: File[], collapsedDirectories: ReadonlySet<string>): IFileTreeEntry<File>[] {
    const allRows = treeRows(fileTreeItems(files.map(file => file.path)));
    const openDirectories = new Set(directoryPaths(allRows).filter(path => !collapsedDirectories.has(path)));
    const rows = shownRows(allRows, openDirectories);
    const guides = treeGuides(rows);
    const filesByPath = new Map(files.map(file => [file.path, file]));
    return rows.map((row, index) => ({
        row,
        file: filesByPath.get(row.path),
        guides: guides[index],
        directoryIsOpen: row.isDirectory && openDirectories.has(row.path),
    }));
}
