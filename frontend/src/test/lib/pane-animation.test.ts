//
// Tests how a pane of the repo explorer animates: which pane is closing after a pane gives way,
// which animation class a pane's column takes as it opens and closes and under reduced motion, and
// the names of the open panes the columns animate from, worked out from the explorer's state.
//

import { closingPaneId, COMMIT_DETAILS_PANE_ID, COMMIT_INFO_PANE_ID, FILE_PANE_ID, openPaneIds, paneAnimationClass } from "../../lib/pane-animation";
import { branchLink, changeKey, CHANGES_LINK, COMMIT_DETAILS_PATH, COMMITS_LINK, initialRepoExplorerState, IRepoExplorerState, tagLink } from "../../lib/repo-explorer";

describe("closingPaneId", () => {
    test("closes the pane that was open when no pane takes its place", () => {
        expect(closingPaneId("abc", undefined, false)).toBe("abc");
    });

    test("closes no pane when another pane takes its place or one opens", () => {
        expect(closingPaneId("abc", "def", false)).toBeUndefined();
        expect(closingPaneId(undefined, "def", false)).toBeUndefined();
    });

    test("closes no pane when none was open", () => {
        expect(closingPaneId(undefined, undefined, false)).toBeUndefined();
    });

    test("closes no pane under reduced motion, so the pane goes at once", () => {
        expect(closingPaneId("abc", undefined, true)).toBeUndefined();
    });
});

describe("paneAnimationClass", () => {
    test("fades an opening pane in and a closing pane out", () => {
        expect(paneAnimationClass(false, false)).toBe("graft-pane-in");
        expect(paneAnimationClass(true, false)).toBe("graft-pane-out");
    });

    test("gives no animation class under reduced motion", () => {
        expect(paneAnimationClass(false, true)).toBe("");
        expect(paneAnimationClass(true, true)).toBe("");
    });
});

describe("openPaneIds", () => {
    test("names no pane while the repo details pane is alone", () => {
        expect(openPaneIds(initialRepoExplorerState, false)).toEqual({
            commitPane: undefined,
            commitDetailsPane: undefined,
            filePane: undefined,
            changesPane: undefined,
            workingFilePane: undefined,
            tagPane: undefined,
        });
    });

    test("names the commit pane, the commit details pane and the file pane while the Commits link, a commit and a file are open", () => {
        const explorer: IRepoExplorerState = {
            ...initialRepoExplorerState,
            openLink: COMMITS_LINK,
            openHash: "abc",
            openPath: "src/a.ts",
        };
        expect(openPaneIds(explorer, false)).toEqual({
            commitPane: COMMITS_LINK,
            commitDetailsPane: COMMIT_DETAILS_PANE_ID,
            filePane: FILE_PANE_ID,
            changesPane: undefined,
            workingFilePane: undefined,
            tagPane: undefined,
        });
    });

    test("names the commit pane's column after the open branch, so another branch's pane opens afresh", () => {
        const explorer: IRepoExplorerState = {
            ...initialRepoExplorerState,
            openLink: branchLink("feature/x"),
            openHash: "abc",
        };
        expect(openPaneIds(explorer, false)).toEqual({
            commitPane: branchLink("feature/x"),
            commitDetailsPane: COMMIT_DETAILS_PANE_ID,
            filePane: undefined,
            changesPane: undefined,
            workingFilePane: undefined,
        });
        expect(openPaneIds({
            ...explorer,
            openLink: branchLink("main"),
        }, false).commitPane).toBe(branchLink("main"));
    });

    test("names the file pane's column apart while the \"Commit details\" pane is open in it, so it opens afresh in a file pane's place", () => {
        const explorer: IRepoExplorerState = {
            ...initialRepoExplorerState,
            openLink: COMMITS_LINK,
            openHash: "abc",
            openPath: COMMIT_DETAILS_PATH,
        };
        expect(openPaneIds(explorer, false).filePane).toBe(COMMIT_INFO_PANE_ID);
        expect(openPaneIds({
            ...explorer,
            openPath: "src/a.ts",
        }, false).filePane).toBe(FILE_PANE_ID);
    });

    test("keeps the commit details pane's and the file pane's names as another commit or file opens, so their columns stay open", () => {
        const explorer: IRepoExplorerState = {
            ...initialRepoExplorerState,
            openLink: COMMITS_LINK,
            openHash: "abc",
            openPath: "src/a.ts",
        };
        const ids = openPaneIds(explorer, false);
        const otherCommitIds = openPaneIds({
            ...explorer,
            openHash: "def",
        }, false);
        const otherFileIds = openPaneIds({
            ...explorer,
            openPath: "src/b.ts",
        }, false);
        expect(otherCommitIds.commitDetailsPane).toBe(ids.commitDetailsPane);
        expect(otherCommitIds.filePane).toBe(ids.filePane);
        expect(otherFileIds.commitDetailsPane).toBe(ids.commitDetailsPane);
        expect(otherFileIds.filePane).toBe(ids.filePane);
    });

    test("names the commit details pane but no file pane while a commit is open with no file", () => {
        const explorer: IRepoExplorerState = {
            ...initialRepoExplorerState,
            openLink: COMMITS_LINK,
            openHash: "abc",
        };
        expect(openPaneIds(explorer, false).commitDetailsPane).toBe(COMMIT_DETAILS_PANE_ID);
        expect(openPaneIds(explorer, false).filePane).toBeUndefined();
    });

    test("names no file pane while no commit is open", () => {
        const explorer: IRepoExplorerState = {
            ...initialRepoExplorerState,
            openLink: COMMITS_LINK,
            openPath: "src/a.ts",
        };
        expect(openPaneIds(explorer, false).filePane).toBeUndefined();
    });

    test("names the changes pane and the open changed file while the Changes link is open and lists it", () => {
        const explorer: IRepoExplorerState = {
            ...initialRepoExplorerState,
            openLink: CHANGES_LINK,
            openChange: changeKey(false, "notes.txt"),
        };
        expect(openPaneIds(explorer, true)).toEqual({
            commitPane: undefined,
            commitDetailsPane: undefined,
            filePane: undefined,
            changesPane: CHANGES_LINK,
            workingFilePane: changeKey(false, "notes.txt"),
            tagPane: undefined,
        });
    });

    test("names no changed file's pane while the changes pane does not list the open file", () => {
        const explorer: IRepoExplorerState = {
            ...initialRepoExplorerState,
            openLink: CHANGES_LINK,
            openChange: changeKey(false, "notes.txt"),
        };
        expect(openPaneIds(explorer, false).workingFilePane).toBeUndefined();
    });

    test("names no changed file's pane while the Commits link is open", () => {
        const explorer: IRepoExplorerState = {
            ...initialRepoExplorerState,
            openLink: COMMITS_LINK,
            openChange: changeKey(false, "notes.txt"),
        };
        expect(openPaneIds(explorer, true).workingFilePane).toBeUndefined();
    });

    test("names the tag pane by the open tag's link while a tag's link is open", () => {
        const explorer: IRepoExplorerState = {
            ...initialRepoExplorerState,
            openLink: tagLink("v1.0"),
        };
        expect(openPaneIds(explorer, false)).toEqual({
            commitPane: undefined,
            commitDetailsPane: undefined,
            filePane: undefined,
            changesPane: undefined,
            workingFilePane: undefined,
            tagPane: "tag:v1.0",
        });
    });
});
