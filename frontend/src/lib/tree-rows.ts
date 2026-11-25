//
// Lays out the rows of a tree view from the tree's items: which rows show, in what order, at what
// depth and with which pieces of tree line, so the tree view component only draws them.
//

//
// One item of a tree: a directory with the items inside it, or a file.
//
export interface ITreeItem {
    // The item's path from the top of the tree, its directories joined with "/". It names the
    // item's row, so it is unique in the tree.
    path: string;

    // The name the item's row shows.
    name: string;

    // Whether the item is a directory, which the tree draws with a +/- toggle.
    isDirectory: boolean;

    // The items inside the directory: empty for a file and for a directory whose items the page
    // reads as the user opens it.
    items: ITreeItem[];
}

//
// One row of the tree as it is drawn: a directory, a run of directories or a file.
//
export interface ITreeRow {
    // Whether the row is a directory or a run of directories.
    isDirectory: boolean;

    // The path of the row's item. For a run of directories it is the last directory's path, so
    // opening the row opens the directory whose items show below it.
    path: string;

    // The name the row shows: the item's name, or the names of a run of directories that each hold
    // only the next one, joined with "/", as in "frontend/src/components".
    name: string;

    // How many directories deep the row sits, from the top of the tree it is drawn from.
    depth: number;
}

//
// The piece of tree line one indent column of a row draws: no line, a line straight down for an
// outer directory whose rows carry on below, a junction for an item with more items after it in its
// directory or a corner for the last item of its directory.
//
export type TreeGuide = "none" | "line" | "tee" | "corner";

//
// An item waiting to be laid out, with the depth its row sits at.
//
interface IPendingItem {
    // The item.
    item: ITreeItem;

    // The depth of the item's row.
    depth: number;
}

//
// Compares two items by name, so a directory's items sort in name order whatever the locale's
// defaults are.
//
export function compareNames(first: ITreeItem, second: ITreeItem): number {
    return first.name.localeCompare(second.name, "en", {
        sensitivity: "variant",
        numeric: false,
    });
}

//
// Returns the items with the directories first and then the files, both in name order, which is
// the order a directory's rows show in.
//
export function sortedItems(items: ITreeItem[]): ITreeItem[] {
    const directories = items.filter(item => item.isDirectory).sort(compareNames);
    const files = items.filter(item => !item.isDirectory).sort(compareNames);
    return [...directories, ...files];
}

//
// Lays the items out as the tree's rows, every directory open: each directory's row followed by
// the rows of its items, its subdirectories before its files. A run of directories that each hold
// only the next directory is one row, so a deep path with no other item beside it takes one
// line. It walks the items with a list of pending items instead of recursing, so a deep tree
// cannot run out of stack.
//
export function treeRows(items: ITreeItem[]): ITreeRow[] {
    const rows: ITreeRow[] = [];
    const pending: IPendingItem[] = sortedItems(items).reverse().map(item => ({
        item,
        depth: 0,
    }));
    let next = pending.pop();
    while (next) {
        const { item, depth } = next;
        if (item.isDirectory) {
            const names = [item.name];
            let inner = item;
            while (inner.items.length === 1) {
                if (!inner.items[0].isDirectory) {
                    break;
                }
                inner = inner.items[0];
                names.push(inner.name);
            }
            rows.push({
                isDirectory: true,
                path: inner.path,
                name: names.join("/"),
                depth,
            });
            for (const child of sortedItems(inner.items).reverse()) {
                pending.push({
                    item: child,
                    depth: depth + 1,
                });
            }
        }
        else {
            rows.push({
                isDirectory: false,
                path: item.path,
                name: item.name,
                depth,
            });
        }
        next = pending.pop();
    }
    return rows;
}

//
// Returns the rows without the rows inside a directory that is not open, `openDirectories` holding
// the paths of the open directories. A closed directory's own row stays, so it can be opened again.
//
export function shownRows(rows: ITreeRow[], openDirectories: ReadonlySet<string>): ITreeRow[] {
    const shown: ITreeRow[] = [];
    let closedDepth: number | undefined = undefined;
    for (const row of rows) {
        if (closedDepth !== undefined) {
            if (row.depth > closedDepth) {
                continue;
            }
        }
        closedDepth = undefined;
        shown.push(row);
        if (row.isDirectory) {
            if (!openDirectories.has(row.path)) {
                closedDepth = row.depth;
            }
        }
    }
    return shown;
}

//
// Returns the paths of the directory rows, the directories that Expand all opens and Collapse all
// closes.
//
export function directoryPaths(rows: ITreeRow[]): string[] {
    return rows.filter(row => row.isDirectory).map(row => row.path);
}

//
// Returns the directories open when the tree first shows: every directory of the items when
// `isOpenAtStart` is true, for a list such as changed files, and none otherwise, for a tree such as
// the directory browser, which reads a directory's items as it is opened.
//
export function initialOpenDirectories(items: ITreeItem[], isOpenAtStart: boolean): ReadonlySet<string> {
    if (isOpenAtStart) {
        return new Set(directoryPaths(treeRows(items)));
    }
    return new Set();
}

//
// Returns, for each row, the pieces of tree line its indent columns draw, one column per directory
// it sits inside: a line down where an outer directory's rows carry on and a junction or a corner
// beside the row itself, joining it to its directory.
//
export function treeGuides(rows: ITreeRow[]): TreeGuide[][] {
    const isLast = rows.map((row, index) => isLastInDirectory(rows, index));
    const carriesOn: boolean[] = [];
    return rows.map((row, index) => {
        carriesOn[row.depth] = !isLast[index];
        return Array.from({
            length: row.depth,
        }, (_unused, column): TreeGuide => {
            if (column === row.depth - 1) {
                if (isLast[index]) {
                    return "corner";
                }
                return "tee";
            }
            if (carriesOn[column + 1]) {
                return "line";
            }
            return "none";
        });
    });
}

//
// Returns true when the row at `index` is the last row of its directory: no later row sits at its
// depth before the rows go back out to a shallower depth. treeGuides draws a corner beside such a
// row and a junction beside any other.
//
export function isLastInDirectory(rows: ITreeRow[], index: number): boolean {
    const depth = rows[index].depth;
    for (let laterIndex = index + 1; laterIndex < rows.length; laterIndex++) {
        const laterDepth = rows[laterIndex].depth;
        if (laterDepth < depth) {
            return true;
        }
        if (laterDepth === depth) {
            return false;
        }
    }
    return true;
}

//
// Returns the items inside the directory at `directory`, so a tree focused on that directory draws
// only them, or the top items for "". A path that matches no directory of the items, such as one
// that was removed, returns no items.
//
export function directoryItems(items: ITreeItem[], directory: string): ITreeItem[] {
    let current = items;
    let currentPath = "";
    while (currentPath !== directory) {
        const holder = current.find(item => isAtOrAbove(item, directory));
        if (!holder) {
            return [];
        }
        current = holder.items;
        currentPath = holder.path;
    }
    return current;
}

//
// Returns true when `item` is the directory at `directory` or a directory that holds it, which
// directoryItems follows down to the directory.
//
export function isAtOrAbove(item: ITreeItem, directory: string): boolean {
    if (!item.isDirectory) {
        return false;
    }
    if (item.path === directory) {
        return true;
    }
    return directory.startsWith(`${item.path}/`);
}

//
// Returns the directory that holds `directory`, or "" for a directory at the top of the tree, which
// U focuses the tree on.
//
export function parentDirectory(directory: string): string {
    const slash = directory.lastIndexOf("/");
    if (slash < 0) {
        return "";
    }
    return directory.slice(0, slash);
}

//
// Returns the path of the first row that is the directory `directory` or sits inside it, so going
// back up from a focused directory selects the row that holds it, a run of directories included,
// or undefined when no row does.
//
export function rowHolding(rows: ITreeRow[], directory: string): string | undefined {
    const holder = rows.find(row => isAtOrInside(row.path, directory));
    if (!holder) {
        return undefined;
    }
    return holder.path;
}

//
// Returns true when `path` is the directory `directory` or sits inside it, which rowHolding looks
// for to find the row that holds the directory.
//
export function isAtOrInside(path: string, directory: string): boolean {
    if (path === directory) {
        return true;
    }
    return path.startsWith(`${directory}/`);
}
