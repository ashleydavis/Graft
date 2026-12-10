//
// Works out what the directory browser shows: the directory being looked at, the directories read
// inside it as the user opens them, why one could not be read, the breadcrumbs of its path and the
// tree the tree view draws, so the directory browser pane only draws them.
//

import { IDirectoryListing, IListDirectoryError, IListedDirectory } from "./directories";
import { Result } from "./result";
import { ITreeItem } from "./tree-rows";

//
// The key path in Graft's state file of the directory browsed to last, which the browser starts
// in. It sits under `directoryBrowser`, the pane's own key.
//
export const browsedDirectoryStateKey = "directoryBrowser.directory";

//
// What the directory browser holds.
//
export interface IDirectoryBrowserState {
    // Counts the directories gone into, so a listing read for a directory the user has since left
    // is dropped.
    visit: number;

    // The directory being looked at, once it has been read, or undefined while it is read and when
    // it could not be read.
    listing: IDirectoryListing | undefined;

    // The listings of the directories opened in the tree, by their full paths.
    openedListings: ReadonlyMap<string, IDirectoryListing>;

    // Why the directory gone into could not be read, or undefined.
    error: string | undefined;

    // Why each directory opened in the tree that could not be read could not be, in the order they
    // failed.
    treeErrors: string[];
}

//
// The browser before it has gone into any directory: nothing read and nothing failed.
//
export const initialDirectoryBrowserState: IDirectoryBrowserState = {
    visit: 0,
    listing: undefined,
    openedListings: new Map(),
    error: undefined,
    treeErrors: [],
};

//
// Goes into another directory on the visit of the number: nothing read yet, so the browser shows
// "Reading…" until the directory's listing arrives.
//
export function browserStateAfterVisit(visit: number): IDirectoryBrowserState {
    return {
        visit,
        listing: undefined,
        openedListings: new Map(),
        error: undefined,
        treeErrors: [],
    };
}

//
// Takes in the result of reading the directory gone into on the visit: its listing, or why it
// could not be read. A result for an earlier visit leaves the state as it is.
//
export function browserStateAfterListing(state: IDirectoryBrowserState, visit: number, result: Result<IDirectoryListing, IListDirectoryError>): IDirectoryBrowserState {
    if (visit !== state.visit) {
        return state;
    }
    if (!result.ok) {
        return {
            ...state,
            error: result.error.message,
        };
    }
    return {
        ...state,
        listing: result.value,
    };
}

//
// Takes in the result of reading a directory opened in the tree on the visit: its listing, whose
// directories then show under it, or why it could not be read. A result for an earlier visit
// leaves the state as it is.
//
export function browserStateAfterOpenedListing(state: IDirectoryBrowserState, visit: number, result: Result<IDirectoryListing, IListDirectoryError>): IDirectoryBrowserState {
    if (visit !== state.visit) {
        return state;
    }
    if (!result.ok) {
        return {
            ...state,
            treeErrors: [...state.treeErrors, result.error.message],
        };
    }
    const openedListings = new Map(state.openedListings);
    openedListings.set(result.value.path, result.value);
    return {
        ...state,
        openedListings,
    };
}

//
// One step of the breadcrumbs: a directory on the path of the one being looked at.
//
export interface ICrumb {
    // The directory's name, or the root's own path, as in "/" or "C:".
    name: string;

    // The directory's full path, which a click on the step goes to.
    path: string;
}

//
// Splits the path into the steps of its breadcrumbs, from the root of the file system to the
// directory itself. A path with "\" in it is a Windows path, whose first step is its drive, and any
// other path splits at "/", with "/" as its first step.
//
export function crumbsOf(path: string): ICrumb[] {
    let separator = "/";
    if (path.includes("\\")) {
        separator = "\\";
    }
    const names = path.split(separator).filter(name => name !== "");
    const crumbs: ICrumb[] = [];
    let prefix = "";
    if (path.startsWith(separator)) {
        prefix = separator;
        crumbs.push({
            name: separator,
            path: separator,
        });
    }
    for (const name of names) {
        if (prefix === "") {
            prefix = name;
        }
        else {
            if (prefix.endsWith(separator)) {
                prefix = `${prefix}${name}`;
            }
            else {
                prefix = `${prefix}${separator}${name}`;
            }
        }
        if (crumbs.length === 0) {
            crumbs.push({
                name,
                path: `${prefix}${separator}`,
            });
        }
        else {
            crumbs.push({
                name,
                path: prefix,
            });
        }
    }
    return crumbs;
}

//
// The tree the directory browser's tree view draws and the directory each of its rows stands for.
//
export interface IBrowserTree {
    // The items at the top of the tree: the directories inside the one being looked at, each with
    // the directories inside it when it has been opened and read.
    items: ITreeItem[];

    // The directory each item stands for, by the item's path in the tree.
    directories: ReadonlyMap<string, IListedDirectory>;
}

//
// A directory waiting to be put in the tree, with the item its directories go into.
//
interface IPendingDirectory {
    // The listing of the directory whose directories are put in the tree.
    listing: IDirectoryListing;

    // The path in the tree of the directory, or "" for the one being looked at.
    treePath: string;

    // The items the directories go into.
    items: ITreeItem[];
}

//
// Lays out the tree of the directory being looked at: one item for each directory inside it,
// holding the directories inside that one once it has been opened and read, and so on down. An
// item's path joins the names from the top of the tree with "/", as the tree view expects, and the
// directory it stands for keeps its full path. It walks the listings with a list of pending
// directories instead of recursing, so a deep tree cannot run out of stack. With no listing it
// returns no items.
//
export function browserTree(state: IDirectoryBrowserState): IBrowserTree {
    const items: ITreeItem[] = [];
    const directories = new Map<string, IListedDirectory>();
    if (!state.listing) {
        return {
            items,
            directories,
        };
    }
    const pending: IPendingDirectory[] = [
        {
            listing: state.listing,
            treePath: "",
            items,
        },
    ];

    //
    // Each pass puts one listing's directories in the tree, and each listing is put in once, so the
    // limit is the number of listings held.
    //
    const passesMax = state.openedListings.size + 1;
    for (let pass = 0; pass < passesMax; pass++) {
        const next = pending.pop();
        if (!next) {
            break;
        }
        for (const directory of next.listing.directories) {
            let treePath = directory.name;
            if (next.treePath !== "") {
                treePath = `${next.treePath}/${directory.name}`;
            }
            const item: ITreeItem = {
                path: treePath,
                name: directory.name,
                isDirectory: true,
                items: [],
            };
            next.items.push(item);
            directories.set(treePath, directory);
            const opened = state.openedListings.get(directory.path);
            if (opened) {
                pending.push({
                    listing: opened,
                    treePath,
                    items: item.items,
                });
            }
        }
    }
    return {
        items,
        directories,
    };
}

//
// Returns the directory the item at the path in the tree stands for. Every item browserTree lays
// out stands for a directory, so a path with none is a fault in the caller, and it throws.
//
export function listedDirectoryAt(tree: IBrowserTree, treePath: string): IListedDirectory {
    const directory = tree.directories.get(treePath);
    if (!directory) {
        throw new Error(`The directory browser's tree has no directory at ${treePath}, so the row cannot be opened. Pass a path from the tree browserTree laid out.`);
    }
    return directory;
}
