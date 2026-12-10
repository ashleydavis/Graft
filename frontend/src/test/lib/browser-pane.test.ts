//
// Tests how the repo explorer's keys move between the directory browser pane and the open repo's
// panes: Right leaves the browser, Left in the repo details pane goes back to it, Escape with only
// the repo details pane open closes the repo and a maximised pane keeps both keys.
//

import { browserKeyAction, explorerKeyAction } from "../../lib/browser-pane";
import { COMMITS_LINK, initialRepoExplorerState, selectLink } from "../../lib/repo-explorer";

describe("browserKeyAction", () => {
    test("Right makes the repo details pane active", () => {
        expect(browserKeyAction("ArrowRight", false)).toBe("activate-explorer");
    });

    test("Right held with a modifier is left to the tree, as is every other key", () => {
        expect(browserKeyAction("ArrowRight", true)).toBe("leave-to-tree");
        for (const key of ["ArrowLeft", "ArrowUp", "ArrowDown", "Enter", "Escape", "Backspace", "e", " "]) {
            expect(browserKeyAction(key, false)).toBe("leave-to-tree");
        }
    });
});

describe("explorerKeyAction", () => {
    test("Left in the repo details pane makes the directory browser pane active", () => {
        expect(explorerKeyAction(initialRepoExplorerState, "ArrowLeft")).toBe("activate-browser");
    });

    test("Left in a pane to the right of the repo details pane acts on the repo's panes", () => {
        expect(explorerKeyAction({
            ...selectLink(COMMITS_LINK),
            activePaneIndex: 1,
        }, "ArrowLeft")).toBe("explorer");
    });

    test("Escape with only the repo details pane open closes the repo", () => {
        expect(explorerKeyAction(initialRepoExplorerState, "Escape")).toBe("close-repo");
    });

    test("Escape with a pane open to the right of the repo details pane closes that pane", () => {
        expect(explorerKeyAction(selectLink(COMMITS_LINK), "Escape")).toBe("explorer");
    });

    test("while a pane is maximised Left and Escape act on the repo's panes", () => {
        const maximised = {
            ...initialRepoExplorerState,
            maximisedPaneIndex: 0,
        };
        expect(explorerKeyAction(maximised, "ArrowLeft")).toBe("explorer");
        expect(explorerKeyAction(maximised, "Escape")).toBe("explorer");
    });

    test("every other key acts on the repo's panes", () => {
        expect(explorerKeyAction(initialRepoExplorerState, "ArrowDown")).toBe("explorer");
    });
});
