//
// Works out what a search of a list or a tree keeps: whether a row's text matches the typed text,
// which rows of a list or a tree a search keeps, the key that starts search mode and the text the
// search box shows about the matches, so every searchable list and tree in Graft searches the same
// way, as the style guide's commit explorer does.
//

import { ITreeRow } from "./tree-rows";

//
// How long typing must pause before the search runs, in milliseconds: the style guide's
// SEARCH_DEBOUNCE_MS, long enough that a search does not run for every key of a word being typed
// and short enough to feel immediate.
//
export const SEARCH_DEBOUNCE_MS = 250;

//
// The keys that start search mode, as a tooltip names them. Graft matches Ctrl or Cmd with F, so
// the same keys work on every platform.
//
export const SEARCH_KEYS = "Ctrl+F (Cmd+F on macOS)";

//
// The parts of a key press that decide whether it starts search mode.
//
export interface ISearchKeyPress {
    // The key, as KeyboardEvent.key names it.
    key: string;

    // Whether Ctrl is held.
    ctrlKey: boolean;

    // Whether Cmd is held on macOS, or the Windows or Super key elsewhere.
    metaKey: boolean;

    // Whether Alt, or Option on macOS, is held.
    altKey: boolean;

    // Whether Shift is held.
    shiftKey: boolean;
}

//
// Returns true for Ctrl+F, or Cmd+F on macOS, the keys that start search mode, so the repo
// explorer page and the tree view open the search of the pane or tree that has the keys. The
// letter is matched in either case, so the keys work with Caps Lock on. A press that also holds
// Alt or Shift is another shortcut.
//
export function isSearchKey(press: ISearchKeyPress): boolean {
    if (press.key.toLowerCase() !== "f") {
        return false;
    }
    if (press.altKey) {
        return false;
    }
    if (press.shiftKey) {
        return false;
    }
    if (press.ctrlKey) {
        return true;
    }
    return press.metaKey;
}

//
// Returns true when a search for `query` is applied: the query holds more than spaces. An empty
// query shows every row.
//
export function isSearchApplied(query: string): boolean {
    return query.trim() !== "";
}

//
// Returns true when `text`, the text a row shows, holds `query`, ignoring case and the spaces
// around the query, so a search finds a row whatever case the user types it in. An empty query
// matches every row.
//
export function matchesSearch(text: string, query: string): boolean {
    return text.toLowerCase().includes(query.trim().toLowerCase());
}

//
// A row of a list of files: the file's path from the root of the repo, which the row shows.
//
export interface IPathRow {
    // The file's path from the root of the repo.
    path: string;
}

//
// Returns the files whose path, the file name and directory the row shows, holds `query`, in their
// order, so the commit details pane and the changes pane list only the files a search matches.
//
export function matchingFiles<File extends IPathRow>(files: File[], query: string): File[] {
    return files.filter(file => matchesSearch(file.path, query));
}

//
// Writes what the search box shows about the matches of an applied search: how many rows match
// out of how many it searched, as in "3 of 40", or "No matches" when none match.
//
export function searchResultText(matchCount: number, totalCount: number): string {
    if (matchCount === 0) {
        return "No matches";
    }
    return `${matchCount} of ${totalCount}`;
}

//
// The rows a search of a tree keeps.
//
export interface ITreeSearch {
    // The rows the tree shows: each matching row and the directories above it, in the tree's order.
    rows: ITreeRow[];

    // The paths of the matching rows, in the tree's order, which Up and Down move through.
    matchPaths: string[];
}

//
// Works out the rows of a tree a search for `query` keeps from `rows`, the tree's rows with every
// directory open: each row whose name, as the row shows it, holds the query, with the directories
// above it, so a matching file keeps its place in the tree. It walks the rows once, keeping the
// directory row last seen at each depth, which is the directory above the rows that follow it.
//
export function searchTreeRows(rows: ITreeRow[], query: string): ITreeSearch {
    const keptIndexes = new Set<number>();
    const directoryIndexes: number[] = [];
    const matchPaths: string[] = [];
    rows.forEach((row, index) => {
        if (row.isDirectory) {
            directoryIndexes[row.depth] = index;
        }
        if (!matchesSearch(row.name, query)) {
            return;
        }
        matchPaths.push(row.path);
        keptIndexes.add(index);
        for (let depth = 0; depth < row.depth; depth++) {
            keptIndexes.add(directoryIndexes[depth]);
        }
    });
    return {
        rows: rows.filter((row, index) => keptIndexes.has(index)),
        matchPaths,
    };
}

//
// Returns the selected item while it is one of `matches`, the items a search keeps, or undefined
// when the search hides it, so Enter never opens a row the user cannot see and the next Up or Down
// starts from the first match.
//
export function selectionInMatches(selected: string | undefined, matches: string[]): string | undefined {
    if (selected === undefined) {
        return undefined;
    }
    if (matches.includes(selected)) {
        return selected;
    }
    return undefined;
}
