//
// Works out how the repo explorer's keys move between the directory browser pane and the panes of
// the open repo to its right.
//

import { IRepoExplorerState, openPaneCount } from "./repo-explorer";

//
// What a key pressed while the directory browser pane is active does: Right makes the repo details
// pane active and every other key is left to the browser's tree.
//
export type BrowserKeyAction = "activate-explorer" | "leave-to-tree";

//
// What one of the repo explorer's keys pressed in a pane of the open repo does: make the directory
// browser pane active, close the repo or act on the repo's panes as before.
//
export type ExplorerKeyAction = "activate-browser" | "close-repo" | "explorer";

//
// Works out what the key, as KeyboardEvent.key names it, does while the directory browser pane is
// active. Right, with no modifier held, makes the repo details pane active.
//
export function browserKeyAction(key: string, hasModifier: boolean): BrowserKeyAction {
    if (key === "ArrowRight") {
        if (!hasModifier) {
            return "activate-explorer";
        }
    }
    return "leave-to-tree";
}

//
// Works out what the key, as KeyboardEvent.key names it, does in the open repo's panes. Left in the
// repo details pane makes the directory browser pane active, and Escape with only the repo details
// pane open closes the repo. While a pane is maximised both act on the repo's panes as before,
// because the maximised pane stays active and Escape closes it first.
//
export function explorerKeyAction(state: IRepoExplorerState, key: string): ExplorerKeyAction {
    if (state.maximisedPaneIndex !== undefined) {
        return "explorer";
    }
    if (key === "ArrowLeft") {
        if (state.activePaneIndex === 0) {
            return "activate-browser";
        }
    }
    if (key === "Escape") {
        if (openPaneCount(state) === 1) {
            return "close-repo";
        }
    }
    return "explorer";
}
