//
// Tests the repo explorer's state: what each key and each click does to the open panes, the
// active pane and the selection in each pane, and which key presses are the explorer's to handle
// and which it leaves to a resize handle.
// It also checks which key presses are the copy key, what the copy key copies from each pane and
// when the page holds text the user selected.
// It checks M and the maximise state: maximising and restoring a pane, Left, Right and Escape
// while a pane is maximised, and putting the panes back when the maximised pane closes or stops
// being active.
// It checks C and the collapsed panes: collapsing and restoring a pane, the panes that stay
// collapsed as panes close and moving through a collapsed pane with the keys.
// It checks the Branches link opens the Branches pane and that a branch opened from it opens the
// branch pane and the panes after it one place to the right: opening, moving, closing, maximising
// and collapsing with the extra pane.
// It checks that every key PANE_KEYS lists for a pane changes the state in that pane and every other
// key leaves it as it is.
//

import { PaneOrPage, repoExplorerActivePane } from "../../lib/active-pane";
import { PANE_KEYS } from "../../lib/pane-keys";
import { explorerKeyAction } from "../../lib/browser-pane";
import {
    activePaneHasFileList,
    activatePane,
    BRANCH_LINK_PREFIX,
    BRANCHES_LINK,
    branchLink,
    changeKey,
    changeKeyPath,
    changeKeysOf,
    closeChangeFilePane,
    closeCommitDetailsPane,
    closeFilePane,
    clickLink,
    closeLinkPane,
    closeListPane,
    closeRightmostPane,
    CHANGES_LINK,
    COMMIT_DETAILS_PATH,
    COMMITS_LINK,
    explorerStateAfterKey,
    findChange,
    followMovedChange,
    hasSelectedText,
    initialRepoExplorerState,
    IKeyPress,
    IRepoExplorerItems,
    IRepoExplorerState,
    isCopyKey,
    isCollapseKey,
    isExplorerKey,
    isExplorerKeyTarget,
    isFileViewKey,
    isPaneCollapsed,
    isResizeHandleKey,
    isListLink,
    isListPaneActive,
    isSelectionOpen,
    itemAfterMove,
    keepOpenPanesCollapsed,
    moveCommitSelection,
    moveLinkSelection,
    moveListSelection,
    moveSelection,
    moveSelectionByPage,
    openedRepoLink,
    openPaneCount,
    pageListSelectors,
    pageRowCount,
    measurePageRowCount,
    keepListedChanges,
    linkBranch,
    linkPaneIndex,
    LIST_PANE_SCROLL_DATA_ID,
    openSelection,
    targetPaneIndex,
    selectChange,
    selectCommit,
    selectFile,
    selectFirstFile,
    selectLink,
    selectListItem,
    selectedItemText,
    closeMaximisedPane,
    hasKeyModifier,
    isMaximiseKey,
    keepMaximisedPaneShown,
    MAXIMISE_KEY,
    toggleMaximise,
    toggleCollapsedPane,
    tagLink,
    tagNameOfLink,
} from "../../lib/repo-explorer";

//
// The items the panes list: the Commits and Changes links, three commits, two changed files in the
// commit and three rows in the changes pane, notes.txt in both lists, with two rows to a page.
//
const items: IRepoExplorerItems = {
    links: [COMMITS_LINK, CHANGES_LINK],
    listItems: [],
    commitHashes: ["aaa", "bbb", "ccc"],
    filePaths: ["README.md", "notes.txt"],
    changeKeys: [changeKey(false, "notes.txt"), changeKey(false, "new.txt"), changeKey(true, "notes.txt")],
    pageRowCount: 2,
};

//
// The items of a long list: seven commits, five changed files in the commit and five rows in the
// changes pane, three unstaged then two staged, with three rows to a page, so a page moves part
// way through each list and a second page reaches its end.
//
const longItems: IRepoExplorerItems = {
    links: [COMMITS_LINK, CHANGES_LINK],
    listItems: [],
    commitHashes: ["c1", "c2", "c3", "c4", "c5", "c6", "c7"],
    filePaths: ["f1", "f2", "f3", "f4", "f5"],
    changeKeys: [changeKey(false, "u1"), changeKey(false, "u2"), changeKey(false, "u3"), changeKey(true, "s1"), changeKey(true, "s2")],
    pageRowCount: 3,
};

//
// The explorer with the commit pane open and active and no commit selected.
//
const commitsOpen: IRepoExplorerState = {
    activePaneIndex: 1,
    selectedLink: COMMITS_LINK,
    openList: undefined,
    selectedListItem: undefined,
    openLink: COMMITS_LINK,
    selectedHash: undefined,
    openHash: undefined,
    selectedPath: undefined,
    openPath: undefined,
    selectedChange: undefined,
    openChange: undefined,
    maximisedPaneIndex: undefined,
    collapsedPanes: [],
};

//
// The explorer with the changes pane open and active and no changed file selected.
//
const changesOpen: IRepoExplorerState = {
    ...initialRepoExplorerState,
    activePaneIndex: 1,
    selectedLink: CHANGES_LINK,
    openLink: CHANGES_LINK,
};

//
// The explorer with unstaged notes.txt open and selected in the changes pane and its file pane
// active.
//
const changeFileOpen: IRepoExplorerState = {
    ...changesOpen,
    activePaneIndex: 2,
    selectedChange: changeKey(false, "notes.txt"),
    openChange: changeKey(false, "notes.txt"),
};

//
// The explorer with commit bbb open and selected, no file open and the commit details pane active.
//
const detailsOpen: IRepoExplorerState = {
    ...commitsOpen,
    activePaneIndex: 2,
    selectedHash: "bbb",
    openHash: "bbb",
};

//
// The explorer with commit bbb open and selected, its file notes.txt open and selected, and the
// file pane active.
//
const allOpen: IRepoExplorerState = {
    ...detailsOpen,
    activePaneIndex: 3,
    selectedPath: "notes.txt",
    openPath: "notes.txt",
};

describe("initialRepoExplorerState", () => {
    test("is the repo details pane alone, active, with nothing selected or collapsed", () => {
        expect(initialRepoExplorerState).toEqual({
            activePaneIndex: 0,
            selectedLink: undefined,
            openList: undefined,
            selectedListItem: undefined,
            openLink: undefined,
            selectedHash: undefined,
            openHash: undefined,
            selectedPath: undefined,
            openPath: undefined,
            selectedChange: undefined,
            openChange: undefined,
            maximisedPaneIndex: undefined,
            collapsedPanes: [],
        });
        expect(Object.keys(initialRepoExplorerState)).toContain("maximisedPaneIndex");
    });
});

describe("isExplorerKey", () => {
    test("is true for the arrow keys, Page Up, Page Down, Home, End, Enter, Escape, M and C in either case", () => {
        for (const key of ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "PageUp", "PageDown", "Home", "End", "Enter", "Escape", "m", "M", "c", "C"]) {
            expect(isExplorerKey(key)).toBe(true);
        }
    });

    test("is false for any other key", () => {
        expect(isExplorerKey("a")).toBe(false);
        expect(isExplorerKey("?")).toBe(false);
        expect(isExplorerKey("Tab")).toBe(false);
    });
});

//
// A state for each pane with that pane active, every pane open and an item selected in the
// middle of each list, so every key that works in the pane changes the state.
//
const paneStates: Partial<Record<PaneOrPage, IRepoExplorerState>> = {
    "repo-details-pane": {
        ...allOpen,
        activePaneIndex: 0,
        selectedLink: "middle",
    },
    "commit-pane": {
        ...allOpen,
        activePaneIndex: 1,
    },
    "commit-details-pane": {
        ...allOpen,
        activePaneIndex: 2,
    },
    "file-pane": allOpen,
    "changes-pane": {
        ...changeFileOpen,
        activePaneIndex: 1,
        selectedChange: changeKey(false, "new.txt"),
    },
    "working-file-pane": changeFileOpen,
    "tag-pane": {
        ...initialRepoExplorerState,
        selectedLink: tagLink("v1.0"),
        openLink: tagLink("v1.0"),
        activePaneIndex: 1,
    },
};

//
// The items for paneStates: three links, three commits, three files and the changes pane's rows,
// so each selection has an item above and below.
//
const paneItems: IRepoExplorerItems = {
    ...items,
    links: [COMMITS_LINK, "middle", CHANGES_LINK],
    filePaths: ["README.md", "notes.txt", "z.txt"],
};

describe("PANE_KEYS", () => {
    test("every key listed for a pane changes the state in that pane, or moves to the directory browser pane, while every other key leaves it", () => {
        const explorerKeys = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "PageUp", "PageDown", "Home", "End", "Enter", "Escape", "m", "c"];
        for (const [pane, state] of Object.entries(paneStates)) {
            expect(repoExplorerActivePane(state)).toBe(pane);
            const listed = (PANE_KEYS[repoExplorerActivePane(state)] ?? []).map(paneKey => paneKey.eventKey);
            for (const key of explorerKeys) {
                if (explorerKeyAction(state, key) !== "explorer") {
                    expect([pane, key, listed.includes(key)]).toEqual([pane, key, true]);
                    continue;
                }
                const next = explorerStateAfterKey(state, key, paneItems);
                if (listed.includes(key)) {
                    expect([pane, key, next]).not.toEqual([pane, key, state]);
                }
                else {
                    expect([pane, key, next]).toEqual([pane, key, state]);
                }
            }
        }
    });
});

describe("openPaneCount", () => {
    test("counts the repo details pane, the commit pane, the commit details pane and the file pane that are open", () => {
        expect(openPaneCount(initialRepoExplorerState)).toBe(1);
        expect(openPaneCount(commitsOpen)).toBe(2);
        expect(openPaneCount(detailsOpen)).toBe(3);
        expect(openPaneCount(allOpen)).toBe(4);
    });

    test("counts the repo details pane, the changes pane and a changed file's pane that are open", () => {
        expect(openPaneCount(changesOpen)).toBe(2);
        expect(openPaneCount(changeFileOpen)).toBe(3);
    });
});

describe("itemAfterMove", () => {
    test("picks the item below or above the selected one", () => {
        expect(itemAfterMove(items.commitHashes, "aaa", 1)).toBe("bbb");
        expect(itemAfterMove(items.commitHashes, "ccc", -1)).toBe("bbb");
    });

    test("stays on the first or last item at the ends", () => {
        expect(itemAfterMove(items.commitHashes, "aaa", -1)).toBe("aaa");
        expect(itemAfterMove(items.commitHashes, "ccc", 1)).toBe("ccc");
    });

    test("picks the first item with nothing selected or a selection no longer listed", () => {
        expect(itemAfterMove(items.commitHashes, undefined, 1)).toBe("aaa");
        expect(itemAfterMove(items.commitHashes, undefined, -1)).toBe("aaa");
        expect(itemAfterMove(items.commitHashes, "zzz", 1)).toBe("aaa");
    });

    test("picks nothing from no items", () => {
        expect(itemAfterMove([], undefined, 1)).toBeUndefined();
        expect(itemAfterMove([], "aaa", 1)).toBeUndefined();
        expect(itemAfterMove([], undefined, Infinity)).toBeUndefined();
    });

    test("picks the first item for a step of -Infinity and the last for Infinity", () => {
        expect(itemAfterMove(items.commitHashes, "bbb", -Infinity)).toBe("aaa");
        expect(itemAfterMove(items.commitHashes, "bbb", Infinity)).toBe("ccc");
        expect(itemAfterMove(items.commitHashes, "aaa", -Infinity)).toBe("aaa");
        expect(itemAfterMove(items.commitHashes, "ccc", Infinity)).toBe("ccc");
    });

    test("picks the first item for -Infinity and the last for Infinity with nothing selected or a selection no longer listed", () => {
        expect(itemAfterMove(items.commitHashes, undefined, -Infinity)).toBe("aaa");
        expect(itemAfterMove(items.commitHashes, undefined, Infinity)).toBe("ccc");
        expect(itemAfterMove(items.commitHashes, "zzz", Infinity)).toBe("ccc");
    });
});

describe("selectLink", () => {
    test("selects and opens the link with no commit or file and no pane collapsed, with the repo details pane active", () => {
        expect(selectLink(COMMITS_LINK)).toEqual({
            activePaneIndex: 0,
            selectedLink: COMMITS_LINK,
            openLink: COMMITS_LINK,
            selectedHash: undefined,
            openHash: undefined,
            selectedPath: undefined,
            openPath: undefined,
            selectedChange: undefined,
            openChange: undefined,
            maximisedPaneIndex: undefined,
            collapsedPanes: [],
        });
    });

    test("puts back every pane when a pane was maximised", () => {
        expect(Object.keys(selectLink(CHANGES_LINK))).toContain("maximisedPaneIndex");
        expect(selectLink(CHANGES_LINK).maximisedPaneIndex).toBeUndefined();
    });
});

describe("selectCommit", () => {
    test("selects and opens the commit with no file, with the commit pane active", () => {
        expect(selectCommit(allOpen, "ccc")).toEqual({
            ...commitsOpen,
            activePaneIndex: 1,
            selectedHash: "ccc",
            openHash: "ccc",
        });
    });
});

describe("selectFirstFile", () => {
    test("selects the first file once the files are read", () => {
        expect(selectFirstFile(detailsOpen, ["README.md", "notes.txt"])).toEqual({
            ...detailsOpen,
            selectedPath: "README.md",
        });
    });

    test("keeps a file already selected", () => {
        const notesSelected = {
            ...detailsOpen,
            selectedPath: "notes.txt",
        };
        expect(selectFirstFile(notesSelected, ["README.md", "notes.txt"])).toBe(notesSelected);
    });

    test("selects nothing when the commit changed no files", () => {
        expect(selectFirstFile(detailsOpen, []).selectedPath).toBeUndefined();
    });
});

describe("selectFile", () => {
    test("selects and opens the file, with the commit details pane active", () => {
        expect(selectFile(detailsOpen, "README.md")).toEqual({
            ...detailsOpen,
            activePaneIndex: 2,
            selectedPath: "README.md",
            openPath: "README.md",
        });
    });
});

describe("closeFilePane", () => {
    test("closes the file pane and makes the commit details pane active when the file pane was", () => {
        expect(closeFilePane(allOpen)).toEqual({
            ...allOpen,
            activePaneIndex: 2,
            openPath: undefined,
        });
    });

    test("leaves the commit pane active when it was", () => {
        expect(closeFilePane({
            ...allOpen,
            activePaneIndex: 1,
        }).activePaneIndex).toBe(1);
    });
});

describe("closeCommitDetailsPane", () => {
    test("closes the commit details pane and the file pane, keeping the commit selected", () => {
        expect(closeCommitDetailsPane(allOpen)).toEqual({
            ...commitsOpen,
            activePaneIndex: 1,
            selectedHash: "bbb",
        });
    });

    test("leaves the repo details pane active when it was", () => {
        expect(closeCommitDetailsPane({
            ...allOpen,
            activePaneIndex: 0,
        }).activePaneIndex).toBe(0);
    });
});

describe("closeLinkPane", () => {
    test("closes the commit pane and every pane to its right, keeping the Commits link selected", () => {
        expect(closeLinkPane(allOpen)).toEqual({
            ...initialRepoExplorerState,
            selectedLink: COMMITS_LINK,
        });
    });

    test("closes the changes pane and its file pane, keeping the Changes link selected", () => {
        expect(closeLinkPane(changeFileOpen)).toEqual({
            ...initialRepoExplorerState,
            selectedLink: CHANGES_LINK,
        });
    });
});

describe("activatePane", () => {
    test("makes the pane at the index active and leaves the rest of the state as it is", () => {
        expect(activatePane(allOpen, 0)).toEqual({
            ...allOpen,
            activePaneIndex: 0,
        });
        expect(activatePane(allOpen, 2)).toEqual({
            ...allOpen,
            activePaneIndex: 2,
        });
        expect(activatePane(changeFileOpen, 1)).toEqual({
            ...changeFileOpen,
            activePaneIndex: 1,
        });
    });

    test("makes the rightmost open pane active for an index beyond the open panes", () => {
        expect(activatePane(commitsOpen, 3)).toEqual({
            ...commitsOpen,
            activePaneIndex: 1,
        });
        expect(activatePane(initialRepoExplorerState, 1)).toEqual(initialRepoExplorerState);
    });
});

describe("targetPaneIndex", () => {
    test("finds the position of the pane that holds the target, at any depth in the pane", () => {
        const columns = document.createElement("div");
        const firstPane = document.createElement("section");
        const secondPane = document.createElement("section");
        const titleBar = document.createElement("div");
        const title = document.createTextNode("Commits");
        titleBar.append(title);
        secondPane.append(titleBar);
        columns.append(firstPane, secondPane);
        expect(targetPaneIndex(columns, firstPane)).toBe(0);
        expect(targetPaneIndex(columns, secondPane)).toBe(1);
        expect(targetPaneIndex(columns, titleBar)).toBe(1);
        expect(targetPaneIndex(columns, title)).toBe(1);
    });

    test("finds no pane for the columns themselves, a node outside them or the window", () => {
        const columns = document.createElement("div");
        columns.append(document.createElement("section"));
        expect(targetPaneIndex(columns, columns)).toBeUndefined();
        expect(targetPaneIndex(columns, document.createElement("section"))).toBeUndefined();
        expect(targetPaneIndex(columns, window)).toBeUndefined();
    });

    test("finds no pane for a resize handle or its line, which sit in the column beside the pane", () => {
        const columns = document.createElement("div");
        const column = document.createElement("div");
        const handle = document.createElement("div");
        handle.setAttribute("role", "separator");
        const line = document.createElement("span");
        handle.append(line);
        column.append(document.createElement("section"), handle);
        columns.append(column);
        expect(targetPaneIndex(columns, handle)).toBeUndefined();
        expect(targetPaneIndex(columns, line)).toBeUndefined();
        expect(targetPaneIndex(columns, column)).toBe(0);
    });
});

describe("isResizeHandleKey", () => {
    //
    // Makes a resize handle with its line in it, as the repo explorer draws it.
    //
    function makeHandle(): HTMLElement {
        const handle = document.createElement("div");
        handle.setAttribute("role", "separator");
        handle.append(document.createElement("span"));
        return handle;
    }

    test("is true for Left and Right on a resize handle or inside it", () => {
        const handle = makeHandle();
        expect(isResizeHandleKey(handle, "ArrowLeft")).toBe(true);
        expect(isResizeHandleKey(handle, "ArrowRight")).toBe(true);
        expect(isResizeHandleKey(handle.firstElementChild, "ArrowRight")).toBe(true);
    });

    test("is false for the repo explorer's other keys on a resize handle", () => {
        const handle = makeHandle();
        for (const key of ["ArrowUp", "ArrowDown", "Enter", "Escape"]) {
            expect(isResizeHandleKey(handle, key)).toBe(false);
        }
    });

    test("is false for Left and Right anywhere else", () => {
        expect(isResizeHandleKey(document.createElement("div"), "ArrowLeft")).toBe(false);
        expect(isResizeHandleKey(document.body, "ArrowRight")).toBe(false);
        expect(isResizeHandleKey(window, "ArrowRight")).toBe(false);
        expect(isResizeHandleKey(null, "ArrowLeft")).toBe(false);
    });
});

describe("changeKey", () => {
    test("names a row by its list and path, so a file in both lists has two keys", () => {
        expect(changeKey(false, "notes.txt")).toBe("unstaged:notes.txt");
        expect(changeKey(true, "notes.txt")).toBe("staged:notes.txt");
    });
});

describe("selectChange", () => {
    test("selects the changed file and opens its file pane with the changes pane active", () => {
        expect(selectChange({
            ...changeFileOpen,
            activePaneIndex: 0,
        }, changeKey(true, "notes.txt"))).toEqual({
            ...changesOpen,
            selectedChange: changeKey(true, "notes.txt"),
            openChange: changeKey(true, "notes.txt"),
        });
    });
});

describe("closeChangeFilePane", () => {
    test("closes the changed file's pane and makes the changes pane active, keeping it selected", () => {
        expect(closeChangeFilePane(changeFileOpen)).toEqual({
            ...changeFileOpen,
            activePaneIndex: 1,
            openChange: undefined,
        });
    });

    test("leaves the repo details pane active when it was", () => {
        expect(closeChangeFilePane({
            ...changeFileOpen,
            activePaneIndex: 0,
        }).activePaneIndex).toBe(0);
    });
});

describe("followMovedChange", () => {
    test("moves the selection and the open file to the file's row in the other list", () => {
        expect(followMovedChange(changeFileOpen, changeKey(false, "notes.txt"), changeKey(true, "notes.txt"))).toEqual({
            ...changeFileOpen,
            selectedChange: changeKey(true, "notes.txt"),
            openChange: changeKey(true, "notes.txt"),
        });
    });

    test("leaves the selection and the open file alone when another file moved", () => {
        expect(followMovedChange(changeFileOpen, changeKey(false, "new.txt"), changeKey(true, "new.txt"))).toEqual(changeFileOpen);
    });
});

describe("keepListedChanges", () => {
    test("keeps a selection and an open file that are still listed", () => {
        expect(keepListedChanges(changeFileOpen, items.changeKeys)).toBe(changeFileOpen);
    });

    test("drops a selection and an open file whose rows have gone, closing the file pane", () => {
        expect(keepListedChanges(changeFileOpen, [changeKey(true, "notes.txt")])).toEqual({
            ...changesOpen,
            activePaneIndex: 1,
        });
    });

    test("changes nothing with nothing selected or open", () => {
        expect(keepListedChanges(changesOpen, [])).toBe(changesOpen);
    });
});

describe("moveCommitSelection", () => {
    test("opens the newly selected commit's details while none are open, keeping the commit pane active", () => {
        expect(moveCommitSelection(commitsOpen, items.commitHashes, 1)).toEqual({
            ...commitsOpen,
            selectedHash: "aaa",
            openHash: "aaa",
        });
    });

    test("opens the newly selected commit's details at once, keeping the commit pane active", () => {
        const state: IRepoExplorerState = {
            ...allOpen,
            activePaneIndex: 1,
        };
        expect(moveCommitSelection(state, items.commitHashes, 1)).toEqual({
            ...commitsOpen,
            selectedHash: "ccc",
            openHash: "ccc",
        });
        expect(moveCommitSelection(state, items.commitHashes, -1)).toEqual({
            ...commitsOpen,
            selectedHash: "aaa",
            openHash: "aaa",
        });
    });

    test("keeps the open details and their file pane at the first or last commit", () => {
        const first: IRepoExplorerState = {
            ...allOpen,
            activePaneIndex: 1,
            selectedHash: "aaa",
            openHash: "aaa",
        };
        expect(moveCommitSelection(first, items.commitHashes, -1)).toBe(first);
        const last: IRepoExplorerState = {
            ...allOpen,
            activePaneIndex: 1,
            selectedHash: "ccc",
            openHash: "ccc",
        };
        expect(moveCommitSelection(last, items.commitHashes, 1)).toBe(last);
    });

    test("keeps the open details when there are no commits to move through", () => {
        const state: IRepoExplorerState = {
            ...detailsOpen,
            activePaneIndex: 1,
        };
        expect(moveCommitSelection(state, [], 1)).toBe(state);
    });
});

describe("moveSelection", () => {
    test("moves the selected link in the repo details pane", () => {
        expect(moveSelection(initialRepoExplorerState, items, 1).selectedLink).toBe(COMMITS_LINK);
    });

    test("moves the selected commit in the commit pane", () => {
        expect(moveSelection(commitsOpen, items, 1).selectedHash).toBe("aaa");
    });

    test("moves the selected file in the commit details pane with no file open and opens its diff, keeping the open commit and the pane active", () => {
        const down = moveSelection({
            ...detailsOpen,
            selectedPath: "README.md",
        }, items, 1);
        expect(down).toEqual({
            ...detailsOpen,
            selectedPath: "notes.txt",
            openPath: "notes.txt",
        });
        const up = moveSelection(down, items, -1);
        expect(up).toEqual({
            ...detailsOpen,
            selectedPath: "README.md",
            openPath: "README.md",
        });
    });

    test("selects and opens the first file in the commit details pane with no file selected", () => {
        expect(moveSelection(detailsOpen, items, -1)).toEqual({
            ...detailsOpen,
            selectedPath: "README.md",
            openPath: "README.md",
        });
    });

    test("opens the first or last file in the commit details pane when Up or Down stays on it", () => {
        const first: IRepoExplorerState = {
            ...detailsOpen,
            selectedPath: "README.md",
        };
        expect(moveSelection(first, items, -1)).toEqual({
            ...first,
            openPath: "README.md",
        });
        const last: IRepoExplorerState = {
            ...detailsOpen,
            selectedPath: "notes.txt",
        };
        expect(moveSelection(last, items, 1)).toEqual({
            ...last,
            openPath: "notes.txt",
        });
    });

    test("opens the newly selected file in the file pane when a file is open, keeping the commit details pane active", () => {
        const fileOpen: IRepoExplorerState = {
            ...allOpen,
            activePaneIndex: 2,
            selectedPath: "README.md",
            openPath: "README.md",
        };
        const down = moveSelection(fileOpen, items, 1);
        expect(down.selectedPath).toBe("notes.txt");
        expect(down.openPath).toBe("notes.txt");
        expect(down.activePaneIndex).toBe(2);
        const up = moveSelection(down, items, -1);
        expect(up.selectedPath).toBe("README.md");
        expect(up.openPath).toBe("README.md");
        expect(up.activePaneIndex).toBe(2);
    });

    test("keeps the open file when the commit's files are not listed yet", () => {
        const fileOpen: IRepoExplorerState = {
            ...allOpen,
            activePaneIndex: 2,
        };
        expect(moveSelection(fileOpen, {
            ...items,
            filePaths: [],
        }, 1)).toBe(fileOpen);
    });

    test("changes nothing in the file pane, which lists no items", () => {
        expect(moveSelection(allOpen, items, 1)).toBe(allOpen);
        expect(moveSelection(changeFileOpen, items, 1)).toBe(changeFileOpen);
    });

    test("opens the newly selected row's diff in the changes pane, keeping the changes pane active", () => {
        const down = moveSelection(changesOpen, items, 1);
        expect(down.selectedChange).toBe(changeKey(false, "notes.txt"));
        expect(down.openChange).toBe(changeKey(false, "notes.txt"));
        expect(down.activePaneIndex).toBe(1);
        const next = moveSelection(down, items, 1);
        expect(next.openChange).toBe(changeKey(false, "new.txt"));
        expect(next.activePaneIndex).toBe(1);
    });

    test("changes nothing in the changes pane with no rows", () => {
        expect(moveSelection(changesOpen, {
            ...items,
            changeKeys: [],
        }, 1)).toBe(changesOpen);
    });

    test("opens the newly selected link's pane in the repo details pane, keeping the repo details pane active", () => {
        const down = moveSelection(initialRepoExplorerState, items, 1);
        expect(down.openLink).toBe(COMMITS_LINK);
        expect(down.activePaneIndex).toBe(0);
    });

    test("moves through the unstaged rows then the staged rows in the changes pane", () => {
        expect(moveSelection(changesOpen, items, 1).selectedChange).toBe(changeKey(false, "notes.txt"));
        expect(moveSelection({
            ...changesOpen,
            selectedChange: changeKey(false, "new.txt"),
        }, items, 1).selectedChange).toBe(changeKey(true, "notes.txt"));
    });
});

describe("moveLinkSelection", () => {
    test("selects the next link and opens its pane afresh, keeping the repo details pane active", () => {
        expect(moveLinkSelection(initialRepoExplorerState, items.links, 1)).toEqual(selectLink(COMMITS_LINK));
        expect(moveLinkSelection(selectLink(COMMITS_LINK), items.links, 1)).toEqual(selectLink(CHANGES_LINK));
        expect(moveLinkSelection(selectLink(CHANGES_LINK), items.links, -1)).toEqual(selectLink(COMMITS_LINK));
    });

    test("closes the panes the link before had open to its right", () => {
        const state: IRepoExplorerState = {
            ...allOpen,
            activePaneIndex: 0,
        };
        const down = moveLinkSelection(state, items.links, 1);
        expect(down.openLink).toBe(CHANGES_LINK);
        expect(down.openHash).toBeUndefined();
        expect(down.openPath).toBeUndefined();
        expect(down.selectedHash).toBeUndefined();
        expect(down.activePaneIndex).toBe(0);
    });

    test("leaves the open link's panes as they are when the selection stays on it at the first or last link", () => {
        const state: IRepoExplorerState = {
            ...allOpen,
            activePaneIndex: 0,
        };
        expect(moveLinkSelection(state, items.links, -1)).toEqual(state);
    });

    test("selects the open link again when the selection had moved away from it, without closing its panes", () => {
        const state: IRepoExplorerState = {
            ...allOpen,
            activePaneIndex: 0,
            selectedLink: undefined,
        };
        expect(moveLinkSelection(state, items.links, -1)).toEqual({
            ...state,
            selectedLink: COMMITS_LINK,
        });
    });

    test("keeps a collapsed or maximised repo details pane as it is and opens the next pane in full", () => {
        const state: IRepoExplorerState = {
            ...selectLink(COMMITS_LINK),
            maximisedPaneIndex: 0,
            collapsedPanes: [0, 1],
        };
        const down = moveLinkSelection(state, items.links, 1);
        expect(down.openLink).toBe(CHANGES_LINK);
        expect(down.maximisedPaneIndex).toBe(0);
        expect(down.collapsedPanes).toEqual([0]);
    });

    test("changes nothing with no links", () => {
        expect(moveLinkSelection(initialRepoExplorerState, [], 1)).toBe(initialRepoExplorerState);
    });
});

describe("isSelectionOpen", () => {
    test("is true when the active pane's selected item is the one open to its right", () => {
        expect(isSelectionOpen(selectLink(COMMITS_LINK))).toBe(true);
        expect(isSelectionOpen({
            ...detailsOpen,
            activePaneIndex: 1,
        })).toBe(true);
        expect(isSelectionOpen({
            ...allOpen,
            activePaneIndex: 2,
        })).toBe(true);
        expect(isSelectionOpen({
            ...changeFileOpen,
            activePaneIndex: 1,
        })).toBe(true);
    });

    test("is false when another item is selected or nothing is", () => {
        expect(isSelectionOpen(initialRepoExplorerState)).toBe(false);
        expect(isSelectionOpen({
            ...selectLink(COMMITS_LINK),
            selectedLink: CHANGES_LINK,
        })).toBe(false);
        expect(isSelectionOpen(commitsOpen)).toBe(false);
        expect(isSelectionOpen({
            ...detailsOpen,
            activePaneIndex: 1,
            selectedHash: "ccc",
        })).toBe(false);
        expect(isSelectionOpen(detailsOpen)).toBe(false);
        expect(isSelectionOpen({
            ...allOpen,
            activePaneIndex: 2,
            selectedPath: "README.md",
        })).toBe(false);
        expect(isSelectionOpen(changesOpen)).toBe(false);
        expect(isSelectionOpen({
            ...changeFileOpen,
            activePaneIndex: 1,
            selectedChange: changeKey(true, "notes.txt"),
        })).toBe(false);
    });

    test("is false in the panes with no items, the file panes and the tag pane", () => {
        expect(isSelectionOpen(allOpen)).toBe(false);
        expect(isSelectionOpen(changeFileOpen)).toBe(false);
        expect(isSelectionOpen({
            ...selectLink(tagLink("v1.0")),
            activePaneIndex: 1,
        })).toBe(false);
    });
});

describe("openSelection", () => {
    test("only makes the pane of a commit Down already opened active, keeping the file selected in it", () => {
        const state: IRepoExplorerState = {
            ...detailsOpen,
            activePaneIndex: 1,
            selectedPath: "README.md",
        };
        expect(openSelection(state)).toEqual({
            ...state,
            activePaneIndex: 2,
        });
    });

    test("only makes the pane of a link Down already opened active, keeping what is open in it", () => {
        const state: IRepoExplorerState = {
            ...allOpen,
            activePaneIndex: 0,
        };
        expect(openSelection(state)).toEqual({
            ...state,
            activePaneIndex: 1,
        });
    });

    test("opens the selected link and makes the commit pane active", () => {
        expect(openSelection({
            ...initialRepoExplorerState,
            selectedLink: COMMITS_LINK,
        })).toEqual(commitsOpen);
    });

    test("opens the selected commit and makes the commit details pane active", () => {
        expect(openSelection({
            ...commitsOpen,
            selectedHash: "aaa",
        })).toEqual({
            ...commitsOpen,
            activePaneIndex: 2,
            selectedHash: "aaa",
            openHash: "aaa",
        });
    });

    test("opens the selected file and makes the file pane active", () => {
        expect(openSelection({
            ...detailsOpen,
            selectedPath: "README.md",
        })).toEqual({
            ...detailsOpen,
            activePaneIndex: 3,
            selectedPath: "README.md",
            openPath: "README.md",
        });
    });

    test("changes nothing with nothing selected or in the file pane", () => {
        expect(openSelection(initialRepoExplorerState)).toBe(initialRepoExplorerState);
        expect(openSelection(commitsOpen)).toBe(commitsOpen);
        expect(openSelection(detailsOpen)).toBe(detailsOpen);
        expect(openSelection(allOpen)).toBe(allOpen);
        expect(openSelection(changesOpen)).toBe(changesOpen);
        expect(openSelection(changeFileOpen)).toBe(changeFileOpen);
    });

    test("opens the selected Changes link and makes the changes pane active", () => {
        expect(openSelection({
            ...initialRepoExplorerState,
            selectedLink: CHANGES_LINK,
        })).toEqual(changesOpen);
    });

    test("opens the selected changed file and makes its file pane active", () => {
        expect(openSelection({
            ...changesOpen,
            selectedChange: changeKey(true, "notes.txt"),
        })).toEqual({
            ...changesOpen,
            activePaneIndex: 2,
            selectedChange: changeKey(true, "notes.txt"),
            openChange: changeKey(true, "notes.txt"),
        });
    });
});

describe("closeRightmostPane", () => {
    test("closes the file pane and makes the commit details pane active", () => {
        expect(closeRightmostPane({
            ...allOpen,
            activePaneIndex: 0,
        })).toEqual({
            ...allOpen,
            activePaneIndex: 2,
            openPath: undefined,
        });
    });

    test("closes the commit details pane and makes the commit pane active", () => {
        expect(closeRightmostPane({
            ...detailsOpen,
            activePaneIndex: 0,
        })).toEqual({
            ...commitsOpen,
            activePaneIndex: 1,
            selectedHash: "bbb",
        });
    });

    test("closes the commit pane and makes the repo details pane active", () => {
        expect(closeRightmostPane(commitsOpen)).toEqual(closeLinkPane(commitsOpen));
    });

    test("closes a changed file's pane and makes the changes pane active", () => {
        expect(closeRightmostPane({
            ...changeFileOpen,
            activePaneIndex: 0,
        })).toEqual({
            ...changeFileOpen,
            activePaneIndex: 1,
            openChange: undefined,
        });
    });

    test("closes the changes pane and makes the repo details pane active", () => {
        expect(closeRightmostPane(changesOpen)).toEqual(closeLinkPane(changesOpen));
    });

    test("changes nothing with only the repo details pane open", () => {
        expect(closeRightmostPane(initialRepoExplorerState)).toBe(initialRepoExplorerState);
    });
});

describe("explorerStateAfterKey", () => {
    test("Down and Up move the selection in the active pane", () => {
        expect(explorerStateAfterKey(initialRepoExplorerState, "ArrowDown", items).selectedLink).toBe(COMMITS_LINK);
        expect(explorerStateAfterKey(commitsOpen, "ArrowDown", items).selectedHash).toBe("aaa");
        expect(explorerStateAfterKey({
            ...commitsOpen,
            selectedHash: "bbb",
        }, "ArrowUp", items).selectedHash).toBe("aaa");
    });

    test("Down in the commit's file list shows the next file's diff at once, and Enter then makes the file pane active", () => {
        const fileOpen: IRepoExplorerState = {
            ...allOpen,
            activePaneIndex: 2,
            selectedPath: "README.md",
            openPath: "README.md",
        };
        const down = explorerStateAfterKey(fileOpen, "ArrowDown", items);
        expect(down.openPath).toBe("notes.txt");
        expect(down.activePaneIndex).toBe(2);
        const enter = explorerStateAfterKey(down, "Enter", items);
        expect(enter.openPath).toBe("notes.txt");
        expect(enter.activePaneIndex).toBe(3);
    });

    test("Left makes the pane to the left active and stops at the repo details pane", () => {
        expect(explorerStateAfterKey(allOpen, "ArrowLeft", items).activePaneIndex).toBe(2);
        expect(explorerStateAfterKey(initialRepoExplorerState, "ArrowLeft", items).activePaneIndex).toBe(0);
    });

    test("Right makes the pane to the right active only when there is one", () => {
        expect(explorerStateAfterKey({
            ...allOpen,
            activePaneIndex: 2,
        }, "ArrowRight", items).activePaneIndex).toBe(3);
        expect(explorerStateAfterKey(allOpen, "ArrowRight", items).activePaneIndex).toBe(3);
        expect(explorerStateAfterKey(initialRepoExplorerState, "ArrowRight", items).activePaneIndex).toBe(0);
    });

    test("Down and Up in the commit pane open the newly selected commit while its details are open", () => {
        const state: IRepoExplorerState = {
            ...detailsOpen,
            activePaneIndex: 1,
        };
        const afterDown = explorerStateAfterKey(state, "ArrowDown", items);
        expect(afterDown.selectedHash).toBe("ccc");
        expect(afterDown.openHash).toBe("ccc");
        expect(afterDown.activePaneIndex).toBe(1);
        const afterUp = explorerStateAfterKey(state, "ArrowUp", items);
        expect(afterUp.selectedHash).toBe("aaa");
        expect(afterUp.openHash).toBe("aaa");
    });

    test("Up and Down after Enter on a commit move through the commit's files and keep the open commit", () => {
        const enter = explorerStateAfterKey({
            ...commitsOpen,
            selectedHash: "bbb",
        }, "Enter", items);
        expect(enter.activePaneIndex).toBe(2);
        const afterDown = explorerStateAfterKey({
            ...enter,
            selectedPath: "README.md",
        }, "ArrowDown", items);
        expect(afterDown.selectedPath).toBe("notes.txt");
        expect(afterDown.openPath).toBe("notes.txt");
        expect(afterDown.selectedHash).toBe("bbb");
        expect(afterDown.openHash).toBe("bbb");
        expect(afterDown.activePaneIndex).toBe(2);
        const afterUp = explorerStateAfterKey(afterDown, "ArrowUp", items);
        expect(afterUp.selectedPath).toBe("README.md");
        expect(afterUp.openHash).toBe("bbb");
        expect(afterUp.activePaneIndex).toBe(2);
    });

    test("Up and Down with a file open in the commit details pane still move through the commit's files", () => {
        const fileOpen: IRepoExplorerState = {
            ...allOpen,
            activePaneIndex: 2,
            selectedPath: "notes.txt",
            openPath: "notes.txt",
        };
        const afterUp = explorerStateAfterKey(fileOpen, "ArrowUp", items);
        expect(afterUp.openPath).toBe("README.md");
        expect(afterUp.openHash).toBe("bbb");
        const afterDown = explorerStateAfterKey(afterUp, "ArrowDown", items);
        expect(afterDown.openPath).toBe("notes.txt");
        expect(afterDown.openHash).toBe("bbb");
    });

    test("Enter on the commit whose details are open makes the commit details pane active", () => {
        const afterDown = explorerStateAfterKey({
            ...detailsOpen,
            activePaneIndex: 1,
        }, "ArrowDown", items);
        expect(explorerStateAfterKey(afterDown, "Enter", items)).toEqual({
            ...detailsOpen,
            selectedHash: "ccc",
            openHash: "ccc",
        });
    });

    test("Enter opens the selected item", () => {
        expect(explorerStateAfterKey({
            ...commitsOpen,
            selectedHash: "ccc",
        }, "Enter", items).openHash).toBe("ccc");
    });

    test("Escape closes the rightmost pane", () => {
        expect(explorerStateAfterKey(allOpen, "Escape", items).openPath).toBeUndefined();
    });

    test("Home and End select the first and last link in the repo details pane", () => {
        expect(explorerStateAfterKey(initialRepoExplorerState, "End", items).selectedLink).toBe(CHANGES_LINK);
        expect(explorerStateAfterKey(initialRepoExplorerState, "Home", items).selectedLink).toBe(COMMITS_LINK);
        expect(explorerStateAfterKey({
            ...initialRepoExplorerState,
            selectedLink: CHANGES_LINK,
        }, "Home", items).selectedLink).toBe(COMMITS_LINK);
    });

    test("Home and End select the first and last commit in the commit pane, with and without a selection", () => {
        expect(explorerStateAfterKey(commitsOpen, "End", items).selectedHash).toBe("ccc");
        expect(explorerStateAfterKey(commitsOpen, "Home", items).selectedHash).toBe("aaa");
        const middle: IRepoExplorerState = {
            ...commitsOpen,
            selectedHash: "bbb",
        };
        expect(explorerStateAfterKey(middle, "End", items).selectedHash).toBe("ccc");
        expect(explorerStateAfterKey(middle, "Home", items).selectedHash).toBe("aaa");
        expect(explorerStateAfterKey(middle, "End", items).openHash).toBe("ccc");
        expect(explorerStateAfterKey(middle, "Home", items).openHash).toBe("aaa");
        expect(explorerStateAfterKey(middle, "End", items).activePaneIndex).toBe(1);
    });

    test("End in the commit pane selects the last commit read so far, and after the next page is read End moves on to its last commit", () => {
        const firstPage = explorerStateAfterKey(commitsOpen, "End", items);
        expect(firstPage.selectedHash).toBe("ccc");
        const nextPage = explorerStateAfterKey(firstPage, "End", {
            ...items,
            commitHashes: [...items.commitHashes, "ddd", "eee"],
        });
        expect(nextPage.selectedHash).toBe("eee");
    });

    test("Home and End in the commit pane open the newly selected commit while its details are open", () => {
        const state: IRepoExplorerState = {
            ...detailsOpen,
            activePaneIndex: 1,
        };
        const end = explorerStateAfterKey(state, "End", items);
        expect(end.selectedHash).toBe("ccc");
        expect(end.openHash).toBe("ccc");
        expect(end.activePaneIndex).toBe(1);
        const home = explorerStateAfterKey(state, "Home", items);
        expect(home.selectedHash).toBe("aaa");
        expect(home.openHash).toBe("aaa");
        expect(home.activePaneIndex).toBe(1);
    });

    test("Home and End in the commit details pane with no file open select and open the first and last row, open no other commit and keep the pane active", () => {
        const end = explorerStateAfterKey(detailsOpen, "End", items);
        expect(end.selectedPath).toBe("notes.txt");
        expect(end.openPath).toBe("notes.txt");
        expect(end.openHash).toBe(detailsOpen.openHash);
        expect(end.activePaneIndex).toBe(2);
        const home = explorerStateAfterKey(end, "Home", items);
        expect(home.selectedPath).toBe("README.md");
        expect(home.openPath).toBe("README.md");
        expect(home.openHash).toBe(detailsOpen.openHash);
        expect(home.activePaneIndex).toBe(2);
    });

    test("Home and End in the commit's file list select the first and last file and show its diff while a file is open", () => {
        const fileOpen: IRepoExplorerState = {
            ...allOpen,
            activePaneIndex: 2,
            selectedPath: "README.md",
            openPath: "README.md",
        };
        const end = explorerStateAfterKey(fileOpen, "End", items);
        expect(end.selectedPath).toBe("notes.txt");
        expect(end.openPath).toBe("notes.txt");
        expect(end.openHash).toBe("bbb");
        expect(end.activePaneIndex).toBe(2);
        const home = explorerStateAfterKey(end, "Home", items);
        expect(home.selectedPath).toBe("README.md");
        expect(home.openPath).toBe("README.md");
    });

    test("Home and End in the changes pane select and open the first unstaged row and the last staged row, keeping the changes pane active", () => {
        const end = explorerStateAfterKey(changesOpen, "End", items);
        expect(end.selectedChange).toBe(changeKey(true, "notes.txt"));
        expect(end.openChange).toBe(changeKey(true, "notes.txt"));
        expect(end.activePaneIndex).toBe(1);
        const home = explorerStateAfterKey(end, "Home", items);
        expect(home.selectedChange).toBe(changeKey(false, "notes.txt"));
        expect(home.openChange).toBe(changeKey(false, "notes.txt"));
        expect(home.activePaneIndex).toBe(1);
        expect(explorerStateAfterKey(changesOpen, "Home", items).selectedChange).toBe(changeKey(false, "notes.txt"));
    });

    test("Home and End in the file pane leave the selection as it is", () => {
        expect(explorerStateAfterKey(allOpen, "Home", items)).toEqual(allOpen);
        expect(explorerStateAfterKey(allOpen, "End", items)).toEqual(allOpen);
        expect(explorerStateAfterKey(changeFileOpen, "Home", items)).toEqual(changeFileOpen);
        expect(explorerStateAfterKey(changeFileOpen, "End", items)).toEqual(changeFileOpen);
    });

    test("Home and End in an empty list select nothing", () => {
        const noItems: IRepoExplorerItems = {
            ...items,
            commitHashes: [],
            changeKeys: [],
        };
        expect(explorerStateAfterKey(commitsOpen, "End", noItems).selectedHash).toBeUndefined();
        expect(explorerStateAfterKey(changesOpen, "Home", noItems).selectedChange).toBeUndefined();
    });

    test("Page Down moves the selection down a page and Page Up moves it back", () => {
        const down = explorerStateAfterKey({
            ...commitsOpen,
            selectedHash: "c1",
        }, "PageDown", longItems);
        expect(down.selectedHash).toBe("c4");
        expect(explorerStateAfterKey(down, "PageUp", longItems).selectedHash).toBe("c1");
    });

    test("any other key changes nothing", () => {
        expect(explorerStateAfterKey(allOpen, "a", items)).toBe(allOpen);
    });
});

describe("moveSelectionByPage with the repo details pane active", () => {
    test("moves to the last link by a page down and the first by a page up", () => {
        const links: IRepoExplorerItems = {
            ...longItems,
            links: [COMMITS_LINK, CHANGES_LINK],
        };
        expect(moveSelectionByPage(initialRepoExplorerState, links, 1).selectedLink).toBe(CHANGES_LINK);
        expect(moveSelectionByPage({
            ...initialRepoExplorerState,
            selectedLink: CHANGES_LINK,
        }, links, -1).selectedLink).toBe(COMMITS_LINK);
    });
});

describe("maximise and collapse together", () => {
    test("C leaves the state alone while a pane is maximised", () => {
        const maximised = toggleMaximise(allOpen, 2);
        expect(explorerStateAfterKey(maximised, "c", items)).toBe(maximised);
    });

    test("maximising a collapsed pane opens it in full", () => {
        const collapsed = toggleCollapsedPane(allOpen, 2);
        expect(toggleMaximise(collapsed, 2).collapsedPanes).toEqual([]);
    });
});

describe("moveSelectionByPage", () => {
    test("moves the selected commit down by the page's rows, then stops at the last commit and back up to the first", () => {
        const start: IRepoExplorerState = {
            ...commitsOpen,
            selectedHash: "c2",
        };
        const once = moveSelectionByPage(start, longItems, 1);
        expect(once.selectedHash).toBe("c5");
        const twice = moveSelectionByPage(once, longItems, 1);
        expect(twice.selectedHash).toBe("c7");
        expect(moveSelectionByPage(twice, longItems, 1).selectedHash).toBe("c7");
        const up = moveSelectionByPage(twice, longItems, -1);
        expect(up.selectedHash).toBe("c4");
        expect(moveSelectionByPage(up, longItems, -1).selectedHash).toBe("c1");
        expect(moveSelectionByPage(moveSelectionByPage(up, longItems, -1), longItems, -1).selectedHash).toBe("c1");
    });

    test("selects the first item when none is selected, whichever way it moves", () => {
        expect(moveSelectionByPage(commitsOpen, longItems, 1).selectedHash).toBe("c1");
        expect(moveSelectionByPage(commitsOpen, longItems, -1).selectedHash).toBe("c1");
        expect(moveSelectionByPage(changesOpen, longItems, 1).selectedChange).toBe(changeKey(false, "u1"));
        expect(moveSelectionByPage(initialRepoExplorerState, longItems, -1).selectedLink).toBe(COMMITS_LINK);
    });

    test("moves to the last or first link in the repo details pane", () => {
        const down = moveSelectionByPage({
            ...initialRepoExplorerState,
            selectedLink: COMMITS_LINK,
        }, longItems, 1);
        expect(down.selectedLink).toBe(CHANGES_LINK);
        expect(moveSelectionByPage(down, longItems, -1).selectedLink).toBe(COMMITS_LINK);
    });

    test("moves through the Unstaged rows, then the Staged rows, in the changes pane", () => {
        const down = moveSelectionByPage({
            ...changesOpen,
            selectedChange: changeKey(false, "u2"),
        }, longItems, 1);
        expect(down.selectedChange).toBe(changeKey(true, "s2"));
        expect(moveSelectionByPage(down, longItems, -1).selectedChange).toBe(changeKey(false, "u2"));
    });

    test("opens the newly selected commit while a commit's details are open, with the commit pane active", () => {
        const down = moveSelectionByPage({
            ...commitsOpen,
            selectedHash: "c1",
            openHash: "c1",
        }, longItems, 1);
        expect(down.selectedHash).toBe("c4");
        expect(down.openHash).toBe("c4");
        expect(down.activePaneIndex).toBe(1);
    });

    test("moves the file selection a page away with the commit details pane active and no file open, opens its diff and opens no other commit", () => {
        const down = moveSelectionByPage({
            ...commitsOpen,
            activePaneIndex: 2,
            selectedHash: "c1",
            openHash: "c1",
            selectedPath: "f1",
        }, longItems, 1);
        expect(down.selectedPath).toBe("f4");
        expect(down.openPath).toBe("f4");
        expect(down.openHash).toBe("c1");
        expect(down.activePaneIndex).toBe(2);
    });

    test("shows the file a page away while a file's diff is open, with the commit details pane active", () => {
        const down = moveSelectionByPage({
            ...commitsOpen,
            activePaneIndex: 2,
            selectedHash: "c1",
            openHash: "c1",
            selectedPath: "f1",
            openPath: "f1",
        }, longItems, 1);
        expect(down.selectedPath).toBe("f4");
        expect(down.openPath).toBe("f4");
        expect(down.openHash).toBe("c1");
        expect(down.activePaneIndex).toBe(2);
    });

    test("leaves the selection as it is in the file pane", () => {
        expect(moveSelectionByPage(allOpen, longItems, 1)).toEqual(allOpen);
        expect(moveSelectionByPage(changeFileOpen, longItems, -1)).toEqual(changeFileOpen);
    });
});

describe("pageRowCount", () => {
    test("counts the whole rows that fit in the area", () => {
        expect(pageRowCount(360, 36)).toBe(10);
        expect(pageRowCount(370, 36)).toBe(10);
        expect(pageRowCount(359, 36)).toBe(9);
    });

    test("counts one row when no whole row fits or the row has no height", () => {
        expect(pageRowCount(20, 36)).toBe(1);
        expect(pageRowCount(0, 36)).toBe(1);
        expect(pageRowCount(360, 0)).toBe(1);
    });
});

describe("pageListSelectors", () => {
    test("picks the commit list in the commit pane", () => {
        expect(pageListSelectors(commitsOpen)).toEqual({
            areaSelector: "[data-id=\"commit-list-scroll\"]",
            rowSelector: "li",
        });
    });

    test("picks the changed files in the commit details pane, with no file open and while one is open", () => {
        expect(pageListSelectors(detailsOpen)).toEqual({
            areaSelector: "[data-id=\"commit-details-scroll\"]",
            rowSelector: "li[data-id^=\"changed-file-\"]",
        });
        expect(pageListSelectors({
            ...allOpen,
            activePaneIndex: 2,
        })).toEqual({
            areaSelector: "[data-id=\"commit-details-scroll\"]",
            rowSelector: "li[data-id^=\"changed-file-\"]",
        });
    });

    test("picks the changes pane's list that holds the selected row, the Unstaged list before one is selected", () => {
        expect(pageListSelectors(changesOpen)?.areaSelector).toBe("[data-id=\"changes-unstaged-scroll\"]");
        expect(pageListSelectors({
            ...changesOpen,
            selectedChange: changeKey(false, "notes.txt"),
        })?.areaSelector).toBe("[data-id=\"changes-unstaged-scroll\"]");
        expect(pageListSelectors({
            ...changesOpen,
            selectedChange: changeKey(true, "notes.txt"),
        })?.areaSelector).toBe("[data-id=\"changes-staged-scroll\"]");
    });

    test("picks a file's row in the changes pane, because a directory's row is shorter", () => {
        const row = document.createElement("li");
        const rowSelector = pageListSelectors(changesOpen)?.rowSelector ?? "";
        row.setAttribute("data-id", "changes-unstaged-files-row-docs");
        expect(row.matches(rowSelector)).toBe(false);
        row.setAttribute("data-id", "change-unstaged-docs/guide.md");
        expect(row.matches(rowSelector)).toBe(true);
    });

    test("picks no list in the repo details pane or a file pane", () => {
        expect(pageListSelectors(initialRepoExplorerState)).toBeUndefined();
        expect(pageListSelectors(allOpen)).toBeUndefined();
        expect(pageListSelectors(changeFileOpen)).toBeUndefined();
    });
});

describe("measurePageRowCount", () => {
    //
    // Makes a repo explorer page with a commit list scrolling area of the height holding rows of
    // the height, as a browser lays them out, and puts it on the document.
    //
    function makePage(areaHeightPx: number, rowHeightPx: number, rowCount: number): HTMLElement {
        const page = document.createElement("main");
        const area = document.createElement("div");
        area.setAttribute("data-id", "commit-list-scroll");
        Object.defineProperty(area, "clientHeight", {
            configurable: true,
            value: areaHeightPx,
        });
        for (let index = 0; index < rowCount; index += 1) {
            const row = document.createElement("li");
            row.getBoundingClientRect = () => rowRect(index * rowHeightPx, rowHeightPx);
            area.appendChild(row);
        }
        page.appendChild(area);
        document.body.appendChild(page);
        return page;
    }

    //
    // Makes the bounds of a row at the top with the height, as a browser reports them, field by
    // field, so the test runs in jsdom.
    //
    function rowRect(topPx: number, heightPx: number): DOMRect {
        return {
            x: 0,
            y: topPx,
            width: 100,
            height: heightPx,
            top: topPx,
            right: 100,
            bottom: topPx + heightPx,
            left: 0,
            toJSON: () => ({}),
        };
    }

    afterEach(() => {
        document.body.innerHTML = "";
    });

    test("counts the whole rows that fit in the active pane's scrolling area, following its height", () => {
        expect(measurePageRowCount(makePage(360, 36, 3), commitsOpen)).toBe(10);
        expect(measurePageRowCount(makePage(200, 36, 3), commitsOpen)).toBe(5);
        expect(measurePageRowCount(makePage(360, 45, 3), commitsOpen)).toBe(8);
    });

    test("counts one row with no page, no list in the active pane, no scrolling area or no row drawn", () => {
        expect(measurePageRowCount(null, commitsOpen)).toBe(1);
        expect(measurePageRowCount(makePage(360, 36, 3), initialRepoExplorerState)).toBe(1);
        expect(measurePageRowCount(makePage(360, 36, 3), changesOpen)).toBe(1);
        expect(measurePageRowCount(makePage(360, 36, 0), commitsOpen)).toBe(1);
    });
});

describe("isExplorerKeyTarget", () => {
    //
    // Makes a repo explorer page with a row, a text box, a text area, a link, a button and an
    // editable element in it, and puts it on the document.
    //
    function makePage(): HTMLElement {
        const page = document.createElement("main");
        page.innerHTML = "<div data-id=\"row\" role=\"button\"><span data-id=\"title\">A</span></div><input data-id=\"input\"><textarea data-id=\"textarea\"></textarea><select data-id=\"select\"></select><a data-id=\"link\" href=\"#\">About</a><button data-id=\"button\"><span data-id=\"icon\">X</span></button><div data-id=\"editable\"></div>";
        document.body.appendChild(page);
        return page;
    }

    //
    // Finds the element with the data-id in the page, failing the test when it is not there.
    //
    function elementIn(page: HTMLElement, dataId: string): HTMLElement {
        const element = page.querySelector<HTMLElement>(`[data-id="${dataId}"]`);
        expect(element).not.toBeNull();

        //
        // The cast is safe because the expect above fails the test on null, and a type guard
        // cannot narrow it because Jest's expect does not narrow the type.
        //
        return element as HTMLElement;
    }

    afterEach(() => {
        document.body.innerHTML = "";
    });

    test("is true for the page's body and for a row or its text in the page", () => {
        const page = makePage();
        expect(isExplorerKeyTarget(document.body, page, false)).toBe(true);
        expect(isExplorerKeyTarget(elementIn(page, "row"), page, false)).toBe(true);
        expect(isExplorerKeyTarget(elementIn(page, "title"), page, false)).toBe(true);
    });

    test("is false for a text box, text area, select, link or button, or inside one", () => {
        const page = makePage();
        for (const dataId of ["input", "textarea", "select", "link", "button", "icon"]) {
            expect(isExplorerKeyTarget(elementIn(page, dataId), page, false)).toBe(false);
        }
    });

    test("is false for an editable element", () => {
        const page = makePage();
        const editable = elementIn(page, "editable");

        //
        // jsdom does not work out isContentEditable from the contenteditable attribute, so the
        // test gives the element the value a browser would.
        //
        Object.defineProperty(editable, "isContentEditable", {
            value: true,
        });
        expect(isExplorerKeyTarget(editable, page, false)).toBe(false);
    });

    test("is false outside the page, such as in a menu or dialog, and before the page is drawn", () => {
        const page = makePage();
        const menu = document.createElement("ul");
        document.body.appendChild(menu);
        expect(isExplorerKeyTarget(menu, page, false)).toBe(false);
        expect(isExplorerKeyTarget(elementIn(page, "row"), null, false)).toBe(false);
    });

    test("is false with Ctrl, Alt or Cmd held, and for a target that is not an element", () => {
        const page = makePage();
        expect(isExplorerKeyTarget(document.body, page, true)).toBe(false);
        expect(isExplorerKeyTarget(null, page, false)).toBe(false);
        expect(isExplorerKeyTarget(document, page, false)).toBe(false);
    });
});

//
// The working tree's changes as the working changes task gives them: notes.txt modified and
// unstaged and old.txt deleted and staged.
//
const changesJson = {
    unstaged: [{
        status: "M",
        path: "notes.txt",
    }],
    staged: [{
        status: "D",
        path: "old.txt",
    }],
};

describe("changeKeysOf", () => {
    test("lists the unstaged rows then the staged rows in git's order for the full paths and columns views, or none before the changes are read", () => {
        expect(changeKeysOf(changesJson, "paths")).toEqual(["unstaged:notes.txt", "staged:old.txt"]);
        expect(changeKeysOf(changesJson, "columns")).toEqual(["unstaged:notes.txt", "staged:old.txt"]);
        expect(changeKeysOf(undefined, "paths")).toEqual([]);
    });

    test("lists the rows in the tree's order for the tree view, each directory's files before the files at the top of the tree", () => {
        const nested = {
            unstaged: [
                {
                    status: "M",
                    path: "docs/guide.md",
                },
                {
                    status: "M",
                    path: "README.md",
                },
            ],
            staged: [
                {
                    status: "A",
                    path: "src/lib/tree.ts",
                },
            ],
        };
        expect(changeKeysOf(nested, "tree")).toEqual(["unstaged:docs/guide.md", "unstaged:README.md", "staged:src/lib/tree.ts"]);
    });
});

describe("changeKeyPath", () => {
    test("returns the file's path from the key of a row of the list it is in, and nothing for the other list or no key", () => {
        expect(changeKeyPath("unstaged:docs/guide.md", false)).toBe("docs/guide.md");
        expect(changeKeyPath("staged:src/lib/tree.ts", true)).toBe("src/lib/tree.ts");
        expect(changeKeyPath("staged:src/lib/tree.ts", false)).toBeUndefined();
        expect(changeKeyPath("unstaged:notes.txt", true)).toBeUndefined();
        expect(changeKeyPath(undefined, false)).toBeUndefined();
    });
});

describe("activePaneHasFileList", () => {
    test("is true for the commit details pane while a commit's details are open and for the changes pane while the Changes link is open", () => {
        expect(activePaneHasFileList({
            ...initialRepoExplorerState,
            openHash: "abc1234",
            activePaneIndex: 2,
        })).toBe(true);
        expect(activePaneHasFileList({
            ...initialRepoExplorerState,
            openLink: CHANGES_LINK,
            activePaneIndex: 1,
        })).toBe(true);
        expect(activePaneHasFileList({
            ...initialRepoExplorerState,
            openLink: CHANGES_LINK,
            activePaneIndex: 2,
        })).toBe(false);
        expect(activePaneHasFileList({
            ...initialRepoExplorerState,
            openHash: "abc1234",
            activePaneIndex: 1,
        })).toBe(false);
        expect(activePaneHasFileList({
            ...initialRepoExplorerState,
            activePaneIndex: 2,
        })).toBe(false);
    });
});

describe("isFileViewKey", () => {
    test("is true for T with no modifier held, in either case, and false for any modifier held and for any other key", () => {
        const press: IKeyPress = {
            key: "t",
            shiftKey: false,
            ctrlKey: false,
            altKey: false,
            metaKey: false,
        };
        expect(isFileViewKey(press)).toBe(true);
        expect(isFileViewKey({
            ...press,
            key: "T",
        })).toBe(true);
        expect(isFileViewKey({
            ...press,
            shiftKey: true,
        })).toBe(false);
        expect(isFileViewKey({
            ...press,
            ctrlKey: true,
        })).toBe(false);
        expect(isFileViewKey({
            ...press,
            altKey: true,
        })).toBe(false);
        expect(isFileViewKey({
            ...press,
            metaKey: true,
        })).toBe(false);
        expect(isFileViewKey({
            ...press,
            key: "c",
        })).toBe(false);
    });
});

describe("findChange", () => {
    test("finds the row with the key in either list and nothing for no key or a row that has gone", () => {
        expect(findChange(changesJson, "unstaged:notes.txt")).toEqual({
            file: changesJson.unstaged[0],
            isStaged: false,
        });
        expect(findChange(changesJson, "staged:old.txt")).toEqual({
            file: changesJson.staged[0],
            isStaged: true,
        });
        expect(findChange(changesJson, "staged:notes.txt")).toBeUndefined();
        expect(findChange(changesJson, undefined)).toBeUndefined();
        expect(findChange(undefined, "staged:old.txt")).toBeUndefined();
    });
});

describe("the Commit details row", () => {
    //
    // The commit details pane's rows as the page lists them: the Commit details row, then the two
    // changed files.
    //
    const rowItems: IRepoExplorerItems = {
        ...items,
        filePaths: [COMMIT_DETAILS_PATH, "README.md", "notes.txt"],
    };

    test("is a path no file git lists can have", () => {
        expect(COMMIT_DETAILS_PATH).toBe("");
    });

    test("a click selects it and opens the Commit details pane in the file pane's place, with the commit details pane active", () => {
        expect(selectFile(allOpen, COMMIT_DETAILS_PATH)).toEqual({
            ...allOpen,
            activePaneIndex: 2,
            selectedPath: COMMIT_DETAILS_PATH,
            openPath: COMMIT_DETAILS_PATH,
        });
        expect(openPaneCount(selectFile(allOpen, COMMIT_DETAILS_PATH))).toBe(4);
    });

    test("Up from the first file selects it and opens its pane while a file pane is open, and Down from it opens the first file", () => {
        const readmeOpen: IRepoExplorerState = {
            ...allOpen,
            activePaneIndex: 2,
            selectedPath: "README.md",
            openPath: "README.md",
        };
        const rowOpen = explorerStateAfterKey(readmeOpen, "ArrowUp", rowItems);
        expect(rowOpen.selectedPath).toBe(COMMIT_DETAILS_PATH);
        expect(rowOpen.openPath).toBe(COMMIT_DETAILS_PATH);
        expect(rowOpen.activePaneIndex).toBe(2);
        expect(explorerStateAfterKey(rowOpen, "ArrowUp", rowItems)).toEqual(rowOpen);
        expect(explorerStateAfterKey(rowOpen, "ArrowDown", rowItems)).toEqual(readmeOpen);
    });

    test("Enter on it opens the Commit details pane and makes it active", () => {
        const rowSelected: IRepoExplorerState = {
            ...detailsOpen,
            selectedPath: COMMIT_DETAILS_PATH,
        };
        expect(explorerStateAfterKey(rowSelected, "Enter", rowItems)).toEqual({
            ...rowSelected,
            activePaneIndex: 3,
            openPath: COMMIT_DETAILS_PATH,
        });
    });

    test("Escape closes the Commit details pane and makes the commit details pane active, with the row still selected", () => {
        const rowOpen: IRepoExplorerState = {
            ...detailsOpen,
            activePaneIndex: 3,
            selectedPath: COMMIT_DETAILS_PATH,
            openPath: COMMIT_DETAILS_PATH,
        };
        expect(explorerStateAfterKey(rowOpen, "Escape", rowItems)).toEqual({
            ...rowOpen,
            activePaneIndex: 2,
            openPath: undefined,
        });
    });
});

describe("branchLink", () => {
    test("names a branch's row with the branch prefix before the branch's name", () => {
        expect(branchLink("feature/x")).toBe("branch:feature/x");
        expect(branchLink("main").startsWith(BRANCH_LINK_PREFIX)).toBe(true);
    });
});

describe("linkBranch", () => {
    test("reads the branch's name from a branch's row name", () => {
        expect(linkBranch(branchLink("feature/x"))).toBe("feature/x");
    });

    test("finds no branch in a link's name or in no name", () => {
        expect(linkBranch(COMMITS_LINK)).toBeUndefined();
        expect(linkBranch(CHANGES_LINK)).toBeUndefined();
        expect(linkBranch(undefined)).toBeUndefined();
    });
});

//
// Makes a key press of the key with no modifier held, for a test to add the modifiers it needs.
//
function keyPress(key: string): IKeyPress {
    return {
        key,
        ctrlKey: false,
        metaKey: false,
        altKey: false,
        shiftKey: false,
    };
}

describe("isCopyKey", () => {
    test("is Ctrl+C or Cmd+C, whatever the case of the key", () => {
        expect(isCopyKey({
            ...keyPress("c"),
            ctrlKey: true,
        })).toBe(true);
        expect(isCopyKey({
            ...keyPress("c"),
            metaKey: true,
        })).toBe(true);
        expect(isCopyKey({
            ...keyPress("C"),
            ctrlKey: true,
        })).toBe(true);
    });

    test("is not C alone, another key or C with Alt or Shift also held", () => {
        expect(isCopyKey(keyPress("c"))).toBe(false);
        expect(isCopyKey({
            ...keyPress("v"),
            ctrlKey: true,
        })).toBe(false);
        expect(isCopyKey({
            ...keyPress("c"),
            ctrlKey: true,
            altKey: true,
        })).toBe(false);
        expect(isCopyKey({
            ...keyPress("C"),
            ctrlKey: true,
            shiftKey: true,
        })).toBe(false);
    });
});

describe("isMaximiseKey", () => {
    test("is true for M in either case and false for any other key", () => {
        expect(MAXIMISE_KEY).toBe("M");
        expect(isMaximiseKey("m")).toBe(true);
        expect(isMaximiseKey("M")).toBe(true);
        expect(isMaximiseKey("n")).toBe(false);
        expect(isMaximiseKey("Enter")).toBe(false);
    });
});

describe("hasKeyModifier", () => {
    test("is false for a key held with no modifier", () => {
        expect(hasKeyModifier(keyPress("m"))).toBe(false);
        expect(hasKeyModifier(keyPress("ArrowDown"))).toBe(false);
    });

    test("is true for any key held with Ctrl, Alt or Cmd", () => {
        for (const key of ["m", "ArrowDown"]) {
            expect(hasKeyModifier({
                ...keyPress(key),
                ctrlKey: true,
            })).toBe(true);
            expect(hasKeyModifier({
                ...keyPress(key),
                altKey: true,
            })).toBe(true);
            expect(hasKeyModifier({
                ...keyPress(key),
                metaKey: true,
            })).toBe(true);
        }
    });

    test("counts Shift only with M, so Shift with an arrow key still moves through the panes", () => {
        expect(hasKeyModifier({
            ...keyPress("M"),
            shiftKey: true,
        })).toBe(true);
        expect(hasKeyModifier({
            ...keyPress("ArrowDown"),
            shiftKey: true,
        })).toBe(false);
    });
});

describe("selectedItemText", () => {
    //
    // The commit pane open, with a commit and one of its files selected.
    //
    const commitsState: IRepoExplorerState = {
        ...initialRepoExplorerState,
        selectedLink: "commits",
        openLink: "commits",
        selectedHash: "1111111111111111111111111111111111111111",
        openHash: "1111111111111111111111111111111111111111",
        selectedPath: "docs/readme.md",
    };

    //
    // The changes pane open, with the staged old.txt selected.
    //
    const changesState: IRepoExplorerState = {
        ...initialRepoExplorerState,
        selectedLink: "changes",
        openLink: "changes",
        activePaneIndex: 1,
        selectedChange: "staged:old.txt",
    };

    test("is the selected commit's full hash in the commit pane", () => {
        expect(selectedItemText({
            ...commitsState,
            activePaneIndex: 1,
        }, undefined)).toBe("1111111111111111111111111111111111111111");
    });

    test("is the selected file's path in the commit details pane", () => {
        expect(selectedItemText({
            ...commitsState,
            activePaneIndex: 2,
        }, undefined)).toBe("docs/readme.md");
    });

    test("is the selected file's path in the changes pane, in either list", () => {
        expect(selectedItemText(changesState, changesJson)).toBe("old.txt");
        expect(selectedItemText({
            ...changesState,
            selectedChange: "unstaged:notes.txt",
        }, changesJson)).toBe("notes.txt");
    });

    test("is none with no item selected in the active pane", () => {
        expect(selectedItemText({
            ...commitsState,
            activePaneIndex: 1,
            selectedHash: undefined,
        }, undefined)).toBeUndefined();
        expect(selectedItemText({
            ...commitsState,
            activePaneIndex: 2,
            selectedPath: undefined,
        }, undefined)).toBeUndefined();
        expect(selectedItemText({
            ...changesState,
            selectedChange: undefined,
        }, changesJson)).toBeUndefined();
        expect(selectedItemText(changesState, undefined)).toBeUndefined();
    });

    test("is none for the \"Commit details\" row", () => {
        expect(selectedItemText({
            ...commitsState,
            activePaneIndex: 2,
            selectedPath: COMMIT_DETAILS_PATH,
        }, undefined)).toBeUndefined();
    });

    test("is none in the repo details pane and the file pane", () => {
        expect(selectedItemText(initialRepoExplorerState, undefined)).toBeUndefined();
        expect(selectedItemText({
            ...commitsState,
            activePaneIndex: 0,
        }, undefined)).toBeUndefined();
        expect(selectedItemText({
            ...commitsState,
            openPath: "docs/readme.md",
            activePaneIndex: 3,
        }, undefined)).toBeUndefined();
        expect(selectedItemText({
            ...changesState,
            openChange: "staged:old.txt",
            activePaneIndex: 2,
        }, changesJson)).toBeUndefined();
        expect(selectedItemText({
            ...changesState,
            activePaneIndex: 0,
        }, changesJson)).toBeUndefined();
    });
});

describe("hasSelectedText", () => {
    test("is true only when the selection holds text", () => {
        const paragraph = document.createElement("p");
        paragraph.textContent = "The commit's description.";
        document.body.appendChild(paragraph);
        const selection = document.getSelection();
        selection?.removeAllRanges();
        expect(hasSelectedText(selection)).toBe(false);
        selection?.selectAllChildren(paragraph);
        expect(hasSelectedText(selection)).toBe(true);
        selection?.removeAllRanges();
        paragraph.remove();
        expect(hasSelectedText(null)).toBe(false);
    });
});

describe("toggleMaximise", () => {
    test("maximises the pane and makes it active", () => {
        const maximised = toggleMaximise(allOpen, 1);
        expect(maximised).toEqual({
            ...allOpen,
            activePaneIndex: 1,
            maximisedPaneIndex: 1,
        });
    });

    test("puts every pane back when the pane is the maximised one, keeping it active", () => {
        const restored = toggleMaximise(toggleMaximise(allOpen, 2), 2);
        expect(restored.maximisedPaneIndex).toBeUndefined();
        expect(restored.activePaneIndex).toBe(2);
        expect(restored.openPath).toBe("notes.txt");
    });

    test("maximises another pane in place of the maximised one", () => {
        const other = toggleMaximise(toggleMaximise(allOpen, 2), 3);
        expect(other.maximisedPaneIndex).toBe(3);
        expect(other.activePaneIndex).toBe(3);
    });
});

describe("closeMaximisedPane", () => {
    test("closes the maximised file pane and makes the commit details pane active, with every pane back", () => {
        const closed = closeMaximisedPane(toggleMaximise(allOpen, 3));
        expect(closed.openPath).toBeUndefined();
        expect(closed.openHash).toBe("bbb");
        expect(closed.activePaneIndex).toBe(2);
        expect(closed.maximisedPaneIndex).toBeUndefined();
    });

    test("closes the maximised commit pane and every pane to its right", () => {
        const closed = closeMaximisedPane(toggleMaximise(allOpen, 1));
        expect(closed.openLink).toBeUndefined();
        expect(closed.openHash).toBeUndefined();
        expect(closed.openPath).toBeUndefined();
        expect(closed.activePaneIndex).toBe(0);
        expect(closed.maximisedPaneIndex).toBeUndefined();
    });

    test("closes the maximised changes pane and its file pane", () => {
        const closed = closeMaximisedPane(toggleMaximise(changeFileOpen, 1));
        expect(closed.openLink).toBeUndefined();
        expect(closed.openChange).toBeUndefined();
        expect(closed.activePaneIndex).toBe(0);
    });

    test("puts the panes back without closing any when the repo details pane is maximised", () => {
        const closed = closeMaximisedPane(toggleMaximise(allOpen, 0));
        expect(closed).toEqual({
            ...allOpen,
            activePaneIndex: 0,
            maximisedPaneIndex: undefined,
        });
    });

    test("changes nothing but the maximised pane when no pane is maximised", () => {
        expect(closeMaximisedPane(allOpen)).toEqual(allOpen);
    });
});

describe("keepMaximisedPaneShown", () => {
    test("keeps a maximised pane that is open and active", () => {
        const maximised = toggleMaximise(allOpen, 2);
        expect(keepMaximisedPaneShown(maximised)).toBe(maximised);
    });

    test("keeps the state as it is with no pane maximised", () => {
        expect(keepMaximisedPaneShown(allOpen)).toBe(allOpen);
    });

    test("puts every pane back when the maximised pane is no longer active", () => {
        const opened = keepMaximisedPaneShown({
            ...toggleMaximise(allOpen, 2),
            activePaneIndex: 3,
        });
        expect(opened.maximisedPaneIndex).toBeUndefined();
        expect(opened.activePaneIndex).toBe(3);
    });

    test("puts every pane back when the maximised pane has closed with its close button", () => {
        expect(keepMaximisedPaneShown(closeFilePane(toggleMaximise(allOpen, 3))).maximisedPaneIndex).toBeUndefined();
        expect(keepMaximisedPaneShown(closeCommitDetailsPane(toggleMaximise(allOpen, 2))).maximisedPaneIndex).toBeUndefined();
        expect(keepMaximisedPaneShown(closeChangeFilePane(toggleMaximise(changeFileOpen, 2))).maximisedPaneIndex).toBeUndefined();
    });

    test("puts every pane back when a maximised index is beyond the open panes", () => {
        expect(keepMaximisedPaneShown({
            ...commitsOpen,
            activePaneIndex: 3,
            maximisedPaneIndex: 3,
        }).maximisedPaneIndex).toBeUndefined();
    });
});

describe("explorerStateAfterKey with a pane maximised", () => {
    test("M maximises the active pane and M again restores the panes", () => {
        const maximised = explorerStateAfterKey(detailsOpen, "m", items);
        expect(maximised.maximisedPaneIndex).toBe(2);
        expect(explorerStateAfterKey(maximised, "M", items).maximisedPaneIndex).toBeUndefined();
    });

    test("Left and Right keep the maximised pane active", () => {
        const maximised = toggleMaximise(allOpen, 2);
        expect(explorerStateAfterKey(maximised, "ArrowLeft", items)).toBe(maximised);
        expect(explorerStateAfterKey(maximised, "ArrowRight", items)).toBe(maximised);
    });

    test("Up and Down move the selection in the maximised pane as before", () => {
        const maximised = toggleMaximise(detailsOpen, 1);
        const down = explorerStateAfterKey(maximised, "ArrowDown", items);
        expect(down.openHash).toBe("ccc");
        expect(down.activePaneIndex).toBe(1);
        expect(down.maximisedPaneIndex).toBe(1);
    });

    test("Escape closes the maximised pane and every pane to its right", () => {
        const closed = explorerStateAfterKey(toggleMaximise(allOpen, 2), "Escape", items);
        expect(closed.openHash).toBeUndefined();
        expect(closed.openPath).toBeUndefined();
        expect(closed.maximisedPaneIndex).toBeUndefined();
        expect(closed.activePaneIndex).toBe(1);
    });
});

//
// The explorer of allOpen with the commit pane collapsed and the commit details pane active.
//
const commitPaneCollapsed: IRepoExplorerState = {
    ...allOpen,
    activePaneIndex: 1,
    collapsedPanes: [1],
};

describe("isCollapseKey", () => {
    test("is true for C in either case", () => {
        expect(isCollapseKey("c")).toBe(true);
        expect(isCollapseKey("C")).toBe(true);
    });

    test("is false for any other key", () => {
        expect(isCollapseKey("x")).toBe(false);
        expect(isCollapseKey("Enter")).toBe(false);
    });
});

describe("hasKeyModifier with C", () => {
    test("counts Shift with C, as it does with M", () => {
        const press = {
            key: "C",
            ctrlKey: false,
            metaKey: false,
            altKey: false,
            shiftKey: true,
        };
        expect(hasKeyModifier(press)).toBe(true);
        expect(hasKeyModifier({
            ...press,
            key: "c",
        })).toBe(true);
    });
});

describe("toggleCollapsedPane", () => {
    test("collapses a pane and restores it, leaving the active pane and the other collapsed panes as they are", () => {
        const collapsed = toggleCollapsedPane(allOpen, 2);
        expect(collapsed).toEqual({
            ...allOpen,
            collapsedPanes: [2],
        });
        expect(isPaneCollapsed(collapsed, 2)).toBe(true);
        expect(isPaneCollapsed(collapsed, 1)).toBe(false);
        const both = toggleCollapsedPane(collapsed, 0);
        expect(both.collapsedPanes).toEqual([2, 0]);
        const restored = toggleCollapsedPane(both, 2);
        expect(restored).toEqual({
            ...allOpen,
            collapsedPanes: [0],
        });
        expect(isPaneCollapsed(restored, 2)).toBe(false);
    });
});

describe("keepOpenPanesCollapsed", () => {
    test("takes the panes that have closed out of the collapsed panes and keeps the open ones", () => {
        expect(keepOpenPanesCollapsed({
            ...detailsOpen,
            collapsedPanes: [0, 3, 2],
        }).collapsedPanes).toEqual([0, 2]);
    });
});

describe("collapsed panes as panes close", () => {
    test("closing the file pane takes it out of the collapsed panes and keeps the others", () => {
        expect(closeFilePane({
            ...allOpen,
            collapsedPanes: [1, 3],
        }).collapsedPanes).toEqual([1]);
    });

    test("closing the commit details pane takes it and the file pane out of the collapsed panes", () => {
        expect(closeCommitDetailsPane({
            ...allOpen,
            collapsedPanes: [3, 2, 1],
        }).collapsedPanes).toEqual([1]);
    });

    test("opening another commit closes the file pane and takes it out of the collapsed panes", () => {
        expect(selectCommit({
            ...allOpen,
            collapsedPanes: [2, 3],
        }, "ccc").collapsedPanes).toEqual([2]);
    });

    test("closing the link's pane leaves only the repo details pane collapsed, when it was", () => {
        expect(closeLinkPane({
            ...allOpen,
            collapsedPanes: [1, 0, 2],
        }).collapsedPanes).toEqual([0]);
    });

    test("closing a changed file's pane takes it out of the collapsed panes", () => {
        expect(closeChangeFilePane({
            ...changeFileOpen,
            collapsedPanes: [2, 1],
        }).collapsedPanes).toEqual([1]);
    });

    test("Enter on a link of the collapsed repo details pane opens its pane afresh and leaves only the repo details pane collapsed", () => {
        expect(openSelection({
            ...allOpen,
            activePaneIndex: 0,
            selectedLink: CHANGES_LINK,
            collapsedPanes: [0, 1, 2],
        })).toEqual({
            ...selectLink(CHANGES_LINK),
            activePaneIndex: 1,
            collapsedPanes: [0],
        });
    });

    test("Escape closes the rightmost pane and takes it out of the collapsed panes", () => {
        expect(explorerStateAfterKey({
            ...allOpen,
            collapsedPanes: [3],
        }, "Escape", items).collapsedPanes).toEqual([]);
    });
});

describe("explorerStateAfterKey with C", () => {
    test("C collapses the active pane and C again restores it, in either case", () => {
        const collapsed = explorerStateAfterKey(allOpen, "c", items);
        expect(collapsed).toEqual({
            ...allOpen,
            collapsedPanes: [3],
        });
        expect(explorerStateAfterKey(collapsed, "C", items)).toEqual({
            ...allOpen,
            collapsedPanes: [],
        });
    });

    test("C collapses the repo details pane while it is active", () => {
        expect(explorerStateAfterKey(initialRepoExplorerState, "c", items).collapsedPanes).toEqual([0]);
    });

    test("Left and Right move through a collapsed pane, which can be the active pane", () => {
        const onCollapsed = explorerStateAfterKey({
            ...commitPaneCollapsed,
            activePaneIndex: 2,
        }, "ArrowLeft", items);
        expect(onCollapsed.activePaneIndex).toBe(1);
        expect(explorerStateAfterKey(onCollapsed, "ArrowLeft", items).activePaneIndex).toBe(0);
        expect(explorerStateAfterKey(onCollapsed, "ArrowRight", items).activePaneIndex).toBe(2);
        expect(onCollapsed.collapsedPanes).toEqual([1]);
    });

    test("Up and Down in a collapsed commit pane still move its selection and show the commit's details", () => {
        const after = explorerStateAfterKey(commitPaneCollapsed, "ArrowDown", items);
        expect(after.selectedHash).toBe("ccc");
        expect(after.openHash).toBe("ccc");
        expect(after.openPath).toBe(undefined);
        expect(after.activePaneIndex).toBe(1);
        expect(after.collapsedPanes).toEqual([1]);
    });

    test("Enter in a collapsed commit pane opens the selected commit's details and makes them active", () => {
        const after = explorerStateAfterKey(commitPaneCollapsed, "Enter", items);
        expect(after.openHash).toBe("bbb");
        expect(after.activePaneIndex).toBe(2);
        expect(after.collapsedPanes).toEqual([1]);
    });
});

//
// The items the panes list with the Branches link in the repo details pane and three branches in
// the Branches pane, with two rows to a page.
//
const branchItems: IRepoExplorerItems = {
    ...items,
    links: [COMMITS_LINK, CHANGES_LINK, BRANCHES_LINK, tagLink("v1.0")],
    listItems: [branchLink("docs"), branchLink("feature/x"), branchLink("main")],
};

//
// The explorer with the Branches pane open alone and active, with no branch selected.
//
const branchesOpen: IRepoExplorerState = {
    ...initialRepoExplorerState,
    activePaneIndex: 1,
    selectedLink: BRANCHES_LINK,
    openList: BRANCHES_LINK,
};

//
// The explorer with feature/x open from the Branches pane and its branch pane active.
//
const branchOpen: IRepoExplorerState = {
    ...branchesOpen,
    activePaneIndex: 2,
    selectedListItem: branchLink("feature/x"),
    openLink: branchLink("feature/x"),
};

//
// The explorer with commit bbb and its file notes.txt open from feature/x, with the file pane
// active.
//
const branchFileOpen: IRepoExplorerState = {
    ...branchOpen,
    activePaneIndex: 4,
    selectedHash: "bbb",
    openHash: "bbb",
    selectedPath: "notes.txt",
    openPath: "notes.txt",
};

describe("the Branches link", () => {
    test("is a list link and the other links are not", () => {
        expect(isListLink(BRANCHES_LINK)).toBe(true);
        expect(isListLink(COMMITS_LINK)).toBe(false);
        expect(isListLink(branchLink("branches"))).toBe(false);
    });

    test("opens the Branches pane and makes it active when it is clicked and any other link leaves the repo details pane active", () => {
        expect(clickLink(BRANCHES_LINK)).toEqual(branchesOpen);
        expect(clickLink(COMMITS_LINK)).toEqual(selectLink(COMMITS_LINK));
        expect(clickLink(COMMITS_LINK).activePaneIndex).toBe(0);
    });

    test("opens the Branches pane as Down reaches it, with the repo details pane still active and Down again opens the next link in its place", () => {
        let state = selectLink(CHANGES_LINK);
        state = explorerStateAfterKey(state, "ArrowDown", branchItems);
        expect(state).toEqual({
            ...branchesOpen,
            activePaneIndex: 0,
        });
        state = explorerStateAfterKey(state, "ArrowDown", branchItems);
        expect(state.openList).toBeUndefined();
        expect(state.openLink).toBe(tagLink("v1.0"));
    });

    test("opens the Branches pane and makes it active on Enter and Enter on the open link only makes the pane active", () => {
        expect(explorerStateAfterKey({
            ...initialRepoExplorerState,
            selectedLink: BRANCHES_LINK,
        }, "Enter", branchItems)).toEqual(branchesOpen);
        const inRepoPane: IRepoExplorerState = {
            ...branchOpen,
            activePaneIndex: 0,
        };
        expect(isSelectionOpen(inRepoPane)).toBe(true);
        expect(explorerStateAfterKey(inRepoPane, "Enter", branchItems)).toEqual({
            ...branchOpen,
            activePaneIndex: 1,
        });
    });

    test("is the repo details pane's open link whichever branch is open and otherwise the open link is", () => {
        expect(openedRepoLink(branchesOpen)).toBe(BRANCHES_LINK);
        expect(openedRepoLink(branchOpen)).toBe(BRANCHES_LINK);
        expect(openedRepoLink(commitsOpen)).toBe(COMMITS_LINK);
        expect(openedRepoLink(initialRepoExplorerState)).toBeUndefined();
    });

    test("keeps its panes open when Down stays on it at the end of the repo details pane", () => {
        const inRepoPane: IRepoExplorerState = {
            ...branchFileOpen,
            activePaneIndex: 0,
        };
        const after = moveLinkSelection(inRepoPane, [COMMITS_LINK, BRANCHES_LINK], 1);
        expect(after.openLink).toBe(branchLink("feature/x"));
        expect(after.openHash).toBe("bbb");
    });
});

describe("the positions of the panes with the Branches pane open", () => {
    test("put the open link's pane after the Branches pane", () => {
        expect(linkPaneIndex(initialRepoExplorerState)).toBe(1);
        expect(linkPaneIndex(commitsOpen)).toBe(1);
        expect(linkPaneIndex(branchesOpen)).toBe(2);
    });

    test("count the Branches pane among the open panes", () => {
        expect(openPaneCount(branchesOpen)).toBe(2);
        expect(openPaneCount(branchOpen)).toBe(3);
        expect(openPaneCount(selectCommit(branchOpen, "aaa"))).toBe(4);
        expect(openPaneCount(branchFileOpen)).toBe(5);
    });

    test("make the pane at 1 the Branches pane only while it is open", () => {
        expect(isListPaneActive(branchesOpen)).toBe(true);
        expect(isListPaneActive(branchOpen)).toBe(false);
        expect(isListPaneActive(commitsOpen)).toBe(false);
    });

    test("give the file list keys the commit details pane after the branch pane", () => {
        const details: IRepoExplorerState = {
            ...branchFileOpen,
            activePaneIndex: 3,
        };
        expect(activePaneHasFileList(details)).toBe(true);
        expect(activePaneHasFileList(branchOpen)).toBe(false);
    });
});

describe("selecting a branch in the Branches pane", () => {
    test("opens its branch pane afresh and makes it active, closing the panes of the branch before", () => {
        expect(selectListItem(branchesOpen, branchLink("feature/x"))).toEqual(branchOpen);
        const other = selectListItem(branchFileOpen, branchLink("main"));
        expect(other).toEqual({
            ...branchOpen,
            selectedListItem: branchLink("main"),
            openLink: branchLink("main"),
        });
    });

    test("keeps the repo details pane and the Branches pane collapsed and restores the panes to their right", () => {
        const collapsed: IRepoExplorerState = {
            ...branchFileOpen,
            collapsedPanes: [0, 1, 2, 3],
        };
        expect(selectListItem(collapsed, branchLink("main")).collapsedPanes).toEqual([0, 1]);
    });

    test("Down and Up open each branch with the Branches pane still active and stay at the ends", () => {
        let state = explorerStateAfterKey(branchesOpen, "ArrowDown", branchItems);
        expect(state.openLink).toBe(branchLink("docs"));
        expect(state.selectedListItem).toBe(branchLink("docs"));
        expect(state.activePaneIndex).toBe(1);
        expect(explorerStateAfterKey(state, "ArrowUp", branchItems)).toEqual(state);
        state = explorerStateAfterKey(state, "ArrowDown", branchItems);
        expect(state.openLink).toBe(branchLink("feature/x"));
        expect(state.selectedLink).toBe(BRANCHES_LINK);
        expect(state.activePaneIndex).toBe(1);
    });

    test("Page Down, End, Page Up and Home open the branch they reach with the Branches pane still active", () => {
        let state: IRepoExplorerState = {
            ...branchesOpen,
            selectedListItem: branchLink("docs"),
            openLink: branchLink("docs"),
        };
        state = explorerStateAfterKey(state, "PageDown", branchItems);
        expect(state.openLink).toBe(branchLink("main"));
        state = explorerStateAfterKey(state, "PageUp", branchItems);
        expect(state.openLink).toBe(branchLink("docs"));
        state = explorerStateAfterKey(state, "End", branchItems);
        expect(state.openLink).toBe(branchLink("main"));
        state = explorerStateAfterKey(state, "Home", branchItems);
        expect(state.openLink).toBe(branchLink("docs"));
        expect(state.activePaneIndex).toBe(1);
    });

    test("moving onto another branch closes the commit and the file open from the one before and staying on it keeps them", () => {
        const inBranches: IRepoExplorerState = {
            ...branchFileOpen,
            activePaneIndex: 1,
        };
        const moved = explorerStateAfterKey(inBranches, "ArrowDown", branchItems);
        expect(moved.openLink).toBe(branchLink("main"));
        expect(moved.openHash).toBeUndefined();
        expect(moved.openPath).toBeUndefined();
        expect(moveListSelection(inBranches, [branchLink("feature/x")], 1)).toBe(inBranches);
    });

    test("moving changes nothing until the branches are read or in a repo with none", () => {
        expect(explorerStateAfterKey(branchesOpen, "ArrowDown", items)).toEqual(branchesOpen);
        expect(moveListSelection(branchesOpen, [], 1)).toBe(branchesOpen);
    });

    test("Enter makes the open branch's pane active and keeps its panes, opens a closed one and does nothing with no branch selected", () => {
        const inBranches: IRepoExplorerState = {
            ...branchFileOpen,
            activePaneIndex: 1,
        };
        expect(isSelectionOpen(inBranches)).toBe(true);
        expect(explorerStateAfterKey(inBranches, "Enter", branchItems)).toEqual({
            ...branchFileOpen,
            activePaneIndex: 2,
        });
        expect(explorerStateAfterKey({
            ...branchesOpen,
            selectedListItem: branchLink("feature/x"),
        }, "Enter", branchItems)).toEqual(branchOpen);
        expect(isSelectionOpen(branchesOpen)).toBe(false);
        expect(explorerStateAfterKey(branchesOpen, "Enter", branchItems)).toEqual(branchesOpen);
        expect(openSelection(branchesOpen)).toBe(branchesOpen);
    });

    test("measures a page of the Branches pane by its own list", () => {
        expect(pageListSelectors(branchesOpen)).toEqual({
            areaSelector: `[data-id="${LIST_PANE_SCROLL_DATA_ID}"]`,
            rowSelector: "li",
        });
    });

    test("measures the branch pane and the commit details pane after it by their own lists", () => {
        expect(pageListSelectors(branchOpen)).toEqual(pageListSelectors(commitsOpen));
        expect(pageListSelectors(selectFile(branchFileOpen, "notes.txt"))).toEqual(pageListSelectors(detailsOpen));
        expect(pageListSelectors(branchFileOpen)).toEqual(pageListSelectors(allOpen));
    });
});

describe("the panes to the right of the Branches pane", () => {
    test("open a commit and then a file, one place further right than the commit pane's", () => {
        let state = explorerStateAfterKey(branchOpen, "ArrowDown", branchItems);
        expect(state.openHash).toBe("aaa");
        expect(state.activePaneIndex).toBe(2);

        state = explorerStateAfterKey(state, "Enter", branchItems);
        expect(state.activePaneIndex).toBe(3);
        state = explorerStateAfterKey(selectFirstFile(state, branchItems.filePaths), "Enter", branchItems);
        expect(state.openPath).toBe("README.md");
        expect(state.activePaneIndex).toBe(4);
        state = explorerStateAfterKey(state, "ArrowLeft", branchItems);
        expect(state.activePaneIndex).toBe(3);
        expect(selectCommit(branchFileOpen, "aaa").activePaneIndex).toBe(2);
        expect(selectFile(branchFileOpen, "README.md").activePaneIndex).toBe(3);
    });

    test("Enter opens the selected commit and the selected file when they are not open", () => {
        const commitSelected: IRepoExplorerState = {
            ...branchOpen,
            selectedHash: "bbb",
        };
        const opened = explorerStateAfterKey(commitSelected, "Enter", branchItems);
        expect(opened.openHash).toBe("bbb");
        expect(opened.activePaneIndex).toBe(3);
        const fileOpened = explorerStateAfterKey(selectFirstFile(opened, branchItems.filePaths), "Enter", branchItems);
        expect(fileOpened.openPath).toBe("README.md");
        expect(fileOpened.activePaneIndex).toBe(4);
    });

    test("Escape closes them right to left, then the Branches pane, one at a time", () => {
        let state = explorerStateAfterKey(branchFileOpen, "Escape", branchItems);
        expect(state.openPath).toBeUndefined();
        expect(state.activePaneIndex).toBe(3);
        state = explorerStateAfterKey(state, "Escape", branchItems);
        expect(state.openHash).toBeUndefined();
        expect(state.activePaneIndex).toBe(2);
        state = explorerStateAfterKey(state, "Escape", branchItems);
        expect(state.openLink).toBeUndefined();
        expect(state.openList).toBe(BRANCHES_LINK);
        expect(state.selectedListItem).toBe(branchLink("feature/x"));
        expect(state.activePaneIndex).toBe(1);
        state = explorerStateAfterKey(state, "Escape", branchItems);
        expect(state.openList).toBeUndefined();
        expect(state.selectedListItem).toBeUndefined();
        expect(state.selectedLink).toBe(BRANCHES_LINK);
        expect(state.activePaneIndex).toBe(0);
        expect(closeRightmostPane(state)).toEqual(state);
    });

    test("the close buttons keep the panes to the left open, with the active pane kept when it is still open", () => {
        expect(closeFilePane(branchFileOpen).activePaneIndex).toBe(3);
        expect(closeCommitDetailsPane(branchFileOpen).activePaneIndex).toBe(2);
        const branchClosed = closeLinkPane(branchFileOpen);
        expect(branchClosed.activePaneIndex).toBe(1);
        expect(branchClosed.openList).toBe(BRANCHES_LINK);
        expect(openPaneCount(branchClosed)).toBe(2);
        expect(closeLinkPane({
            ...branchFileOpen,
            activePaneIndex: 0,
        }).activePaneIndex).toBe(0);
        const listClosed = closeListPane({
            ...branchFileOpen,
            collapsedPanes: [0, 1, 3],
        });
        expect(listClosed).toEqual({
            ...initialRepoExplorerState,
            selectedLink: BRANCHES_LINK,
            collapsedPanes: [0],
        });
    });

    test("maximise and collapse with the Branches pane among them", () => {
        const maximised = toggleMaximise(branchFileOpen, 4);
        expect(maximised.maximisedPaneIndex).toBe(4);
        expect(closeMaximisedPane(maximised).openPath).toBeUndefined();
        const listMaximised = toggleMaximise({
            ...branchFileOpen,
            activePaneIndex: 1,
        }, 1);
        expect(listMaximised.maximisedPaneIndex).toBe(1);
        const listClosed = closeMaximisedPane(listMaximised);
        expect(listClosed.openList).toBeUndefined();
        expect(listClosed.activePaneIndex).toBe(0);
        expect(toggleCollapsedPane(branchFileOpen, 1).collapsedPanes).toEqual([1]);
    });

    test("moving through the branches with the Branches pane maximised keeps it maximised", () => {
        const maximised = toggleMaximise(branchesOpen, 1);
        const moved = explorerStateAfterKey(maximised, "ArrowDown", branchItems);
        expect(moved.openLink).toBe(branchLink("docs"));
        expect(moved.maximisedPaneIndex).toBe(1);
    });
});

describe("tagLink and tagNameOfLink", () => {
    test("make a tag's link from its name and read the name back", () => {
        expect(tagLink("v1.0")).toBe("tag:v1.0");
        expect(tagNameOfLink(tagLink("v1.0"))).toBe("v1.0");
        expect(tagNameOfLink(tagLink("release/commits"))).toBe("release/commits");
    });

    test("give a tag's link a name no other link has, even for a tag named after one", () => {
        expect(tagLink(COMMITS_LINK)).not.toBe(COMMITS_LINK);
        expect(tagLink(CHANGES_LINK)).not.toBe(CHANGES_LINK);
    });

    test("read no tag from the Commits and Commit links or from no link", () => {
        expect(tagNameOfLink(COMMITS_LINK)).toBeUndefined();
        expect(tagNameOfLink(CHANGES_LINK)).toBeUndefined();
        expect(tagNameOfLink(undefined)).toBeUndefined();
    });
});

describe("the keys with a tag in the repo details pane", () => {
    //
    // The items the panes list for a repo with the tag v1.0: the Commits and Commit links, then the
    // tag's link, and no commits, files or changes because no pane that lists them is open.
    //
    const tagItems: IRepoExplorerItems = {
        links: [COMMITS_LINK, CHANGES_LINK, tagLink("v1.0")],
        listItems: [],
        commitHashes: [],
        filePaths: [],
        changeKeys: [],
        pageRowCount: 10,
    };

    //
    // The explorer with the tag pane of v1.0 open and active.
    //
    const tagOpen: IRepoExplorerState = {
        ...selectLink(tagLink("v1.0")),
        activePaneIndex: 1,
    };

    test("Down moves past the links to the tag's row and opens the tag pane with the repo details pane still active", () => {
        let state = initialRepoExplorerState;
        for (let press = 0; press < 3; press += 1) {
            state = explorerStateAfterKey(state, "ArrowDown", tagItems);
        }
        expect(state.selectedLink).toBe(tagLink("v1.0"));
        expect(state.openLink).toBe(tagLink("v1.0"));
        expect(state.activePaneIndex).toBe(0);
    });

    test("Enter on the tag's row opens the tag pane and makes it active", () => {
        const state = explorerStateAfterKey({
            ...initialRepoExplorerState,
            selectedLink: tagLink("v1.0"),
        }, "Enter", tagItems);
        expect(state).toEqual(tagOpen);
        expect(openPaneCount(state)).toBe(2);
    });

    test("a click on the tag's row opens the tag pane in place of any other pane, with the repo details pane active", () => {
        const state = selectLink(tagLink("v1.0"));
        expect(state.openLink).toBe(tagLink("v1.0"));
        expect(state.openHash).toBeUndefined();
        expect(state.openChange).toBeUndefined();
        expect(state.activePaneIndex).toBe(0);
    });

    test("Up, Down and Enter in the tag pane change nothing, because it lists no items", () => {
        expect(explorerStateAfterKey(tagOpen, "ArrowDown", tagItems)).toEqual(tagOpen);
        expect(explorerStateAfterKey(tagOpen, "ArrowUp", tagItems)).toEqual(tagOpen);
        expect(explorerStateAfterKey(tagOpen, "Enter", tagItems)).toEqual(tagOpen);
    });

    test("Left and Right move between the repo details pane and the tag pane", () => {
        const left = explorerStateAfterKey(tagOpen, "ArrowLeft", tagItems);
        expect(left.activePaneIndex).toBe(0);
        expect(explorerStateAfterKey(left, "ArrowRight", tagItems)).toEqual(tagOpen);
        expect(explorerStateAfterKey(tagOpen, "ArrowRight", tagItems)).toEqual(tagOpen);
    });

    test("Escape in the tag pane closes it, keeps the tag selected and makes the repo details pane active", () => {
        const state = explorerStateAfterKey(tagOpen, "Escape", tagItems);
        expect(state.openLink).toBeUndefined();
        expect(state.selectedLink).toBe(tagLink("v1.0"));
        expect(state.activePaneIndex).toBe(0);
        expect(openPaneCount(state)).toBe(1);
    });
});
