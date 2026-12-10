//
// The keys of a tree view and what each does to the tree: Up and Down move the selection, Enter
// opens the selected row as the page that shows the tree decides, E or Space opens or closes the
// selected directory, F focuses the tree on it, U goes to the directory above and A expands or
// collapses every directory, as the style guide's trees use them.
//

//
// What a key does to the tree.
//
export type TreeKeyAction = "up" | "down" | "enter" | "toggle" | "focus" | "parent" | "all";

//
// The letter keys of the tree, the ones the style guide's trees use. The tooltips name them from
// here, so the keys and the tooltips stay the same.
//
export const TREE_KEYS = {
    toggle: "e",
    focus: "f",
    parent: "u",
    all: "a",
};

//
// The parts of a key press the tree reads.
//
export interface ITreeKeyEvent {
    // The key, as the browser names it.
    key: string;

    // Whether Ctrl was held.
    ctrlKey: boolean;

    // Whether Alt was held.
    altKey: boolean;

    // Whether Cmd (Meta) was held.
    metaKey: boolean;

    // Whether Shift was held.
    shiftKey: boolean;
}

//
// Returns what the key does to the tree, or undefined for a key the tree leaves to the page. A key
// held with Ctrl, Alt, Cmd or Shift returns undefined, so the app's own shortcuts and typed
// capitals pass the tree by.
//
export function treeKeyAction(event: ITreeKeyEvent): TreeKeyAction | undefined {
    if (event.ctrlKey) {
        return undefined;
    }
    if (event.altKey) {
        return undefined;
    }
    if (event.metaKey) {
        return undefined;
    }
    if (event.shiftKey) {
        return undefined;
    }
    if (event.key === "ArrowUp") {
        return "up";
    }
    if (event.key === "ArrowDown") {
        return "down";
    }
    if (event.key === "Enter") {
        return "enter";
    }
    if (event.key === " ") {
        return "toggle";
    }
    const letter = event.key.toLowerCase();
    if (letter === TREE_KEYS.toggle) {
        return "toggle";
    }
    if (letter === TREE_KEYS.focus) {
        return "focus";
    }
    if (letter === TREE_KEYS.parent) {
        return "parent";
    }
    if (letter === TREE_KEYS.all) {
        return "all";
    }
    return undefined;
}

//
// Returns the row Up or Down selects from `selected`, `step` rows up or down among `paths`,
// staying on the first or last row at the ends. With no row selected, or a selected row that is
// hidden now, it selects the first row. It returns undefined for a tree with no rows.
//
export function rowAfterMove(paths: string[], selected: string | undefined, step: number): string | undefined {
    const index = paths.indexOf(selected ?? "");
    if (index < 0) {
        return paths[0];
    }
    return paths[Math.min(Math.max(index + step, 0), paths.length - 1)];
}

//
// Returns true when A collapses the tree: when any of `directories` is open. When every one is
// collapsed, A expands them all instead.
//
export function isAllKeyCollapsing(directories: string[], openDirectories: ReadonlySet<string>): boolean {
    return directories.some(directory => openDirectories.has(directory));
}
