//
// Works out what the repo explorer shows after each key the user presses and each click: which
// panes are open, which one is active and which item is selected in each, as in the column view
// of macOS Finder. The repo explorer page keeps the state and draws it.
//

import { FileListView, filesInViewOrder } from "./file-list-view";
import { PANE_KEYS } from "./pane-keys";
import { DIRECTORY_BROWSER_PANE } from "./panes";
import { IWorkingChanges, IWorkingFile } from "./working-changes";

//
// The repo explorer's panes, their selections, which are collapsed and which is maximised. The
// open panes are the repo details pane, then the commit pane while the Commits link is open, then
// the commit details pane while a commit is open, then the file pane while a file is open. While
// the Changes link is open the changes pane follows the repo details pane in place of the commit
// pane, then the file pane while a changed file is open. While a tag's link is open the tag pane
// alone follows the repo details pane. While the Branches link is open a list pane, the Branches
// pane, follows the repo details pane and an item opened from it opens its own pane to the list
// pane's right: a branch opens the branch pane, which is the commit pane listing only that branch's
// commits, with the same panes to its right.
//
export interface IRepoExplorerState {
    // The position of the active pane among the open panes, counted from 0 for the repo details
    // pane. A list pane is at 1 while one is open. The open link's own pane is at the position
    // linkPaneIndex gives and the panes opened from it follow in order. The keys act on this pane.
    activePaneIndex: number;

    // The name of the selected row in the repo details pane, a link as in "commits" or a tag as
    // tagLink names it, or undefined before one is selected.
    selectedLink: string | undefined;

    // The name of the link whose list pane is open between the repo details pane and the pane of
    // the item opened from the list, as in "branches", or undefined while no list pane is open.
    openList: string | undefined;

    // The name of the selected row in the list pane, a branch as branchLink names it, or undefined
    // before one is selected.
    selectedListItem: string | undefined;

    // The name of the link or the list pane's item whose own pane is open, or undefined while
    // neither has one open.
    openLink: string | undefined;

    // The hash of the selected commit in the commit pane, or undefined before one is selected.
    selectedHash: string | undefined;

    // The hash of the commit whose details pane is open, or undefined when it is closed.
    openHash: string | undefined;

    // The path of the selected file in the commit details pane, COMMIT_DETAILS_PATH while its
    // "Commit details" row is selected, or undefined before one is selected.
    selectedPath: string | undefined;

    // The path of the file whose file pane is open, COMMIT_DETAILS_PATH while the "Commit details"
    // pane is open in its place, or undefined when both are closed.
    openPath: string | undefined;

    // The key of the selected file in the changes pane, as changeKey makes it, or undefined before
    // one is selected.
    selectedChange: string | undefined;

    // The key of the changed file whose file pane is open, as changeKey makes it, or undefined when
    // it is closed.
    openChange: string | undefined;

    // The position of the maximised pane among the open panes, as activePaneIndex counts them, or
    // undefined while every open pane shows. A maximised pane fills the repo explorer and the other
    // panes are hidden. It is always the active pane, so the keys act on the pane the user sees.
    maximisedPaneIndex: number | undefined;
    // The positions among the open panes of the panes folded into a narrow strip, as
    // activePaneIndex counts them. A pane that closes takes its position out, so it opens again in
    // full.
    collapsedPanes: number[];
}

//
// What the panes list, which Up, Down, Home and End move through.
//
export interface IRepoExplorerItems {
    // The names of the rows in the repo details pane, its links then its tags as tagLink names
    // them, in the order it lists them.
    links: string[];

    // The names of the rows in the open list pane, the branches as branchLink names them in the
    // Branches pane, in the order it lists them, or none until they are read or while no list pane
    // is open.
    listItems: string[];

    // The hashes of the commits in the commit pane, in the order it lists them.
    commitHashes: string[];

    // The paths of the commit details pane's rows, COMMIT_DETAILS_PATH for its "Commit details" row
    // and then the open commit's changed files, in the order the pane lists them, or none until
    // they are read.
    filePaths: string[];

    // The keys of the files in the changes pane, as changeKey makes them, the unstaged files then
    // the staged files, as the pane lists them, or none until they are read.
    changeKeys: string[];

    // The number of whole rows that fit in the scrolling area of the list the keys move through in
    // the active pane, which Page Up and Page Down move the selection by, as measurePageRowCount
    // measures it when the key is pressed.
    pageRowCount: number;
}

//
// The name of the repo details pane's Commits link, which opens the commit pane. The page lists
// the link under this name and the state records it, so both use this one name.
//
export const COMMITS_LINK = "commits";

//
// The name of the repo details pane's Changes link, which opens the changes pane, used by the page
// and the state as COMMITS_LINK is.
//
export const CHANGES_LINK = "changes";

//
// The name of the repo details pane's Branches link, which opens the Branches pane, used by the
// page and the state as COMMITS_LINK is.
//
export const BRANCHES_LINK = "branches";

//
// Returns true when the link opens a list pane, whose items open panes of their own, so the state
// records it as the open list. The other links open their own pane straight from the repo details
// pane.
//
export function isListLink(link: string): boolean {
    return link === BRANCHES_LINK;
}

//
// The path that stands for the commit details pane's "Commit details" row, so the row is selected
// and opened through selectedPath and openPath and Up and Down move through it and the changed
// files alike. It is empty because every path git lists has at least one character, so no changed
// file can share it.
//
export const COMMIT_DETAILS_PATH = "";

//
// What the name of a branch's row in the Branches pane starts with, before the branch's name.
// Git refuses a branch name with a colon in it, so no branch's row has the name of a link.
//
export const BRANCH_LINK_PREFIX = "branch:";

//
// Makes the name the explorer's state records for the branch's row in the Branches pane, so an open
// branch is recorded as an open link is, and its pane takes the commit pane's place.
//
export function branchLink(branchName: string): string {
    return `${BRANCH_LINK_PREFIX}${branchName}`;
}

//
// Reads the branch's name from the name of the open link, so the page knows which branch's commits
// to read and the branch pane's title. A link's name, or no name, names no branch.
//
export function linkBranch(link: string | undefined): string | undefined {
    if (link === undefined) {
        return undefined;
    }
    if (!link.startsWith(BRANCH_LINK_PREFIX)) {
        return undefined;
    }
    return link.slice(BRANCH_LINK_PREFIX.length);
}

//
// The text in front of a tag's name in the name of its link, so a tag's link can never have the
// name of the Commits or Commit link, whatever the tag is called.
//
const TAG_LINK_PREFIX = "tag:";

//
// Makes the name of the repo details pane's link for the tag, which opens the tag pane, so the
// state records an open tag as it records the other open links.
//
export function tagLink(tagName: string): string {
    return `${TAG_LINK_PREFIX}${tagName}`;
}

//
// Reads the name of the tag whose link this is, or undefined for the Commits and Commit links and
// for no link, so the page knows which tag pane to show.
//
export function tagNameOfLink(link: string | undefined): string | undefined {
    if (link === undefined) {
        return undefined;
    }
    if (!link.startsWith(TAG_LINK_PREFIX)) {
        return undefined;
    }
    return link.slice(TAG_LINK_PREFIX.length);
}

//
// Makes the key that names one row of the changes pane: the list it is in and the file's path. A
// file with staged and unstaged changes has a row in each list, so the path alone cannot name the
// row.
//
export function changeKey(isStaged: boolean, path: string): string {
    if (isStaged) {
        return `${STAGED_CHANGE_PREFIX}${path}`;
    }
    return `${UNSTAGED_CHANGE_PREFIX}${path}`;
}

//
// The text in front of a staged file's path in the key of its row in the changes pane, and of an
// unstaged file's, so the path can be read back from the key.
//
export const STAGED_CHANGE_PREFIX = "staged:";

//
// The text in front of an unstaged file's path in the key of its row in the changes pane.
//
export const UNSTAGED_CHANGE_PREFIX = "unstaged:";

//
// Returns the file's path from the key of a row in the changes pane, when the key names a row of
// the list `isStaged` is in, or undefined for no key and for a key of the other list, so the
// changes pane's tree can mark the selected and open files, which it names by their paths.
//
export function changeKeyPath(key: string | undefined, isStaged: boolean): string | undefined {
    if (key === undefined) {
        return undefined;
    }
    const prefix = isStaged ? STAGED_CHANGE_PREFIX : UNSTAGED_CHANGE_PREFIX;
    if (!key.startsWith(prefix)) {
        return undefined;
    }
    return key.slice(prefix.length);
}

//
// The repo explorer as its page first shows it: the repo details pane alone, active, with nothing
// selected, so the user sees the repo before choosing what to look at in it.
//
export const initialRepoExplorerState: IRepoExplorerState = {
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
};

//
// The key that maximises the active pane and restores the panes, as the maximise button's tooltip
// names it. KeyboardEvent.key gives it in lower case, or in upper case with Caps Lock on, so both
// are taken.
//
export const MAXIMISE_KEY = "M";

//
// Returns true when the key, as KeyboardEvent.key names it, is the maximise key, M, in either case,
// so the page can tell it from the other keys that Shift does not change.
//
export function isMaximiseKey(key: string): boolean {
    return key.toUpperCase() === MAXIMISE_KEY;
}

//
// The key a keyboard event carries and the modifier keys held with it, as KeyboardEvent gives them.
//
export interface IKeyPress {
    // The key, as KeyboardEvent.key names it.
    key: string;

    // Whether Shift is held.
    shiftKey: boolean;

    // Whether Ctrl is held.
    ctrlKey: boolean;

    // Whether Alt is held.
    altKey: boolean;

    // Whether Cmd is held.
    metaKey: boolean;
}

//
// Returns true when a modifier key is held with the key, so the repo explorer leaves the press to
// the shortcut it makes. Ctrl, Alt and Cmd make a shortcut with any key, which Ziggy runs. Shift
// counts only with M and C, because Shift+M and Shift+C are different keys from M and C, while Shift with an arrow key or
// Enter leaves the explorer's keys working as they always have.
//
export function hasKeyModifier(press: IKeyPress): boolean {
    if (press.ctrlKey) {
        return true;
    }
    if (press.altKey) {
        return true;
    }
    if (press.metaKey) {
        return true;
    }
    if (isMaximiseKey(press.key)) {
        return press.shiftKey;
    }
    if (isCollapseKey(press.key)) {
        return press.shiftKey;
    }
    return false;
}

//
// Returns true when the key, as KeyboardEvent.key names it, is one the repo explorer acts on, so
// the repo explorer page handles it and keeps it from the rest of the page, which would otherwise
// scroll on an arrow key. The keys are those PANE_KEYS lists for any pane but the directory
// browser pane, whose tree handles its own keys, so the keys the page handles and the keys the
// shortcuts overlay lists come from one table.
//
export function isExplorerKey(key: string): boolean {
    if (isMaximiseKey(key)) {
        return true;
    }
    if (isCollapseKey(key)) {
        return true;
    }
    return Object.entries(PANE_KEYS).some(([pane, paneKeys]) => {
        if (pane === DIRECTORY_BROWSER_PANE) {
            return false;
        }
        return paneKeys.some(paneKey => paneKey.eventKey === key);
    });
}

//
// Returns true when the key, as KeyboardEvent.key names it, is C, which collapses the active pane
// or restores it. Caps Lock makes it "C" with Shift up, so both cases count.
//
export function isCollapseKey(key: string): boolean {
    return key === "c" || key === "C";
}

//
// Returns true when the pane at the position among the open panes is folded into a narrow strip, so
// the repo explorer page draws its strip in its place.
//
export function isPaneCollapsed(state: IRepoExplorerState, paneIndex: number): boolean {
    return state.collapsedPanes.includes(paneIndex);
}

//
// Folds the pane at the position among the open panes into a narrow strip, or restores it when it
// is folded, as its collapse button, its strip's restore button and C do. The pane keeps its place
// among the panes and the active pane stays as it is.
//
export function toggleCollapsedPane(state: IRepoExplorerState, paneIndex: number): IRepoExplorerState {
    if (isPaneCollapsed(state, paneIndex)) {
        return {
            ...state,
            collapsedPanes: state.collapsedPanes.filter(index => index !== paneIndex),
        };
    }
    return {
        ...state,
        collapsedPanes: [...state.collapsedPanes, paneIndex],
    };
}

//
// Takes the positions of the panes that have closed out of the collapsed panes, so a pane that
// opens again where a collapsed one closed opens in full. Each function that closes a pane passes
// its new state through it.
//
export function keepOpenPanesCollapsed(state: IRepoExplorerState): IRepoExplorerState {
    const paneCount = openPaneCount(state);
    return {
        ...state,
        collapsedPanes: state.collapsedPanes.filter(index => index < paneCount),
    };
}

//
// Works out the position among the open panes of the open link's own pane, such as the commit pane,
// which is also the number of panes to its left: 1 after the repo details pane, or 2 after the repo
// details pane and a list pane. The panes opened from it follow at the next positions, so the rest
// of the state and the page count on from here.
//
export function linkPaneIndex(state: IRepoExplorerState): number {
    if (state.openList === undefined) {
        return 1;
    }
    return 2;
}

//
// Returns true when the active pane is the list pane, so the keys move through and open its items.
//
export function isListPaneActive(state: IRepoExplorerState): boolean {
    if (state.openList === undefined) {
        return false;
    }
    return state.activePaneIndex === 1;
}

//
// Picks the name of the repo details pane's link whose pane is open to its right: the list pane's
// link while a list pane is open and otherwise the open link, so the repo details pane marks that
// row as open whichever item is open from the list.
//
export function openedRepoLink(state: IRepoExplorerState): string | undefined {
    if (state.openList !== undefined) {
        return state.openList;
    }
    return state.openLink;
}

//
// Counts the open panes, so Right knows whether there is a pane to the right of the active one.
//
export function openPaneCount(state: IRepoExplorerState): number {
    const paneIndex = linkPaneIndex(state);
    if (state.openLink === undefined) {
        return paneIndex;
    }
    if (state.openLink === CHANGES_LINK) {
        if (state.openChange === undefined) {
            return paneIndex + 1;
        }
        return paneIndex + 2;
    }
    if (state.openHash === undefined) {
        return paneIndex + 1;
    }
    if (state.openPath === undefined) {
        return paneIndex + 2;
    }
    return paneIndex + 3;
}

//
// Returns true when the active pane lists files whose view T changes: the commit details pane while
// a commit's details are open, and the changes pane while the Changes link is open. Any other pane
// leaves T to the page.
//
export function activePaneHasFileList(state: IRepoExplorerState): boolean {
    if (state.openLink === CHANGES_LINK) {
        return state.activePaneIndex === 1;
    }
    return state.openHash !== undefined && state.activePaneIndex === linkPaneIndex(state) + 1;
}

//
// Picks the item one step up (step -1) or down (step 1) from the selected one, staying on the
// first or last item at the ends, so a step of -Infinity picks the first item and Infinity the
// last, as Home and End do. With nothing selected, or a selection no longer in the list, the move
// starts from just above the first item, so Up, Down and Home pick the first item and End the last.
// With no items it picks nothing.
//
export function itemAfterMove(items: string[], selected: string | undefined, step: number): string | undefined {
    if (items.length === 0) {
        return undefined;
    }
    let index = -1;
    if (selected !== undefined) {
        index = items.indexOf(selected);
    }
    const nextIndex = Math.min(Math.max(index + step, 0), items.length - 1);
    return items[nextIndex];
}

//
// Selects the link and opens its pane, with the repo details pane active. A list link opens its
// list pane alone, with none of its items selected. The pane opens afresh, with no commit or file
// open and no pane collapsed, so a click and Enter both show it from the start.
//
export function selectLink(link: string): IRepoExplorerState {
    let openList: string | undefined = undefined;
    let openLink: string | undefined = undefined;
    if (isListLink(link)) {
        openList = link;
    }
    else {
        openLink = link;
    }
    return {
        activePaneIndex: 0,
        selectedLink: link,
        openList,
        selectedListItem: undefined,
        openLink,
        selectedHash: undefined,
        openHash: undefined,
        selectedPath: undefined,
        openPath: undefined,
        selectedChange: undefined,
        openChange: undefined,
        maximisedPaneIndex: undefined,
        collapsedPanes: [],
    };
}

//
// Works out the explorer after a click on the link in the repo details pane. The link's pane opens
// afresh. A list link's pane becomes active, so Up and Down move through its items at once and
// every other link leaves the repo details pane active.
//
export function clickLink(link: string): IRepoExplorerState {
    console.assert(link !== "", "A link with no name was clicked in the repo details pane.");
    const opened = selectLink(link);
    if (isListLink(link)) {
        return {
            ...opened,
            activePaneIndex: 1,
        };
    }
    return opened;
}

//
// Selects the item in the list pane and opens its own pane to the list pane's right, with that pane
// active, as a click on the item and Enter do. The pane opens afresh, with no commit open. The
// panes the item before had open close. The repo details pane and the list pane stay collapsed when
// they were.
//
export function selectListItem(state: IRepoExplorerState, item: string): IRepoExplorerState {
    console.assert(state.openList !== undefined, `The item ${item} was selected in a list pane while none is open.`);
    const paneIndex = linkPaneIndex(state);
    return {
        ...state,
        activePaneIndex: paneIndex,
        selectedListItem: item,
        openLink: item,
        selectedHash: undefined,
        openHash: undefined,
        selectedPath: undefined,
        openPath: undefined,
        collapsedPanes: state.collapsedPanes.filter(index => index < paneIndex),
    };
}

//
// Selects the changed file and opens its file pane, with the changes pane active, as a click on
// the file's row does.
//
export function selectChange(state: IRepoExplorerState, key: string): IRepoExplorerState {
    return {
        ...state,
        activePaneIndex: 1,
        selectedChange: key,
        openChange: key,
    };
}

//
// Closes the file pane of a changed file, as its close button and Escape do, and makes the changes
// pane active when the file pane was.
//
export function closeChangeFilePane(state: IRepoExplorerState): IRepoExplorerState {
    return keepOpenPanesCollapsed({
        ...state,
        activePaneIndex: Math.min(state.activePaneIndex, 1),
        openChange: undefined,
    });
}

//
// Moves the changes pane's selection and open file from the row of a file that was staged or
// unstaged to its row in the other list, so the user keeps looking at the file they moved. Any
// other selection stays as it is.
//
export function followMovedChange(state: IRepoExplorerState, fromKey: string, toKey: string): IRepoExplorerState {
    let selectedChange = state.selectedChange;
    if (selectedChange === fromKey) {
        selectedChange = toKey;
    }
    let openChange = state.openChange;
    if (openChange === fromKey) {
        openChange = toKey;
    }
    return {
        ...state,
        selectedChange,
        openChange,
    };
}

//
// Drops the changes pane's selection and open file when their rows are no longer listed after the
// changes are read again, closing the file pane, so the panes never show a row that has gone.
//
export function keepListedChanges(state: IRepoExplorerState, changeKeys: string[]): IRepoExplorerState {
    let next = state;
    if (next.openChange !== undefined) {
        if (!changeKeys.includes(next.openChange)) {
            next = closeChangeFilePane(next);
        }
    }
    if (next.selectedChange !== undefined) {
        if (!changeKeys.includes(next.selectedChange)) {
            next = {
                ...next,
                selectedChange: undefined,
            };
        }
    }
    return next;
}

//
// Selects the commit and opens its details pane, with the commit pane active, as a click on the
// commit does. The commit opens with its file pane closed and its files unselected, so a click and
// Enter both show the commit afresh.
//
export function selectCommit(state: IRepoExplorerState, hash: string): IRepoExplorerState {
    return keepOpenPanesCollapsed({
        ...state,
        activePaneIndex: linkPaneIndex(state),
        selectedHash: hash,
        openHash: hash,
        selectedPath: undefined,
        openPath: undefined,
    });
}

//
// Selects the first of the open commit's changed files once the commit details pane has read
// them, so the file list opens with a file highlighted for Up, Down and Enter to start from. A file
// already selected, by a click or a key pressed while the files were read, stays selected. With no
// files selectedPath stays undefined.
//
export function selectFirstFile(state: IRepoExplorerState, filePaths: string[]): IRepoExplorerState {
    if (state.selectedPath !== undefined) {
        return state;
    }
    return {
        ...state,
        selectedPath: filePaths[0],
    };
}

//
// Selects the changed file and opens its file pane, with the commit details pane active, as a
// click on the file does. For COMMIT_DETAILS_PATH it selects the "Commit details" row and opens
// the "Commit details" pane in the file pane's place, as a click on the row does.
//
export function selectFile(state: IRepoExplorerState, path: string): IRepoExplorerState {
    return {
        ...state,
        activePaneIndex: linkPaneIndex(state) + 1,
        selectedPath: path,
        openPath: path,
    };
}

//
// Closes the file pane, as its close button and Escape do, and makes the commit details pane
// active when the file pane was.
//
export function closeFilePane(state: IRepoExplorerState): IRepoExplorerState {
    return keepOpenPanesCollapsed({
        ...state,
        activePaneIndex: Math.min(state.activePaneIndex, linkPaneIndex(state) + 1),
        openPath: undefined,
    });
}

//
// Closes the commit details pane and the file pane with it, as the details pane's close button and
// Escape do, and makes the commit pane active when one of them was. The commit stays selected.
//
export function closeCommitDetailsPane(state: IRepoExplorerState): IRepoExplorerState {
    return keepOpenPanesCollapsed({
        ...state,
        activePaneIndex: Math.min(state.activePaneIndex, linkPaneIndex(state)),
        openHash: undefined,
        selectedPath: undefined,
        openPath: undefined,
    });
}

//
// Closes the pane the open link or branch opened, the commit pane, the branch pane, the changes
// pane or the tag pane, and every pane to its right, as Escape and the close buttons of the commit
// pane and the changes pane do, and makes the pane to its left active when one of them was: the
// list pane while one is open and otherwise the repo details pane. The link or the list pane's
// item stays selected, and its pane opens afresh when it opens again. Only the panes left open stay
// collapsed, when they were.
//
export function closeLinkPane(state: IRepoExplorerState): IRepoExplorerState {
    return keepOpenPanesCollapsed({
        ...state,
        activePaneIndex: Math.min(state.activePaneIndex, linkPaneIndex(state) - 1),
        openLink: undefined,
        selectedHash: undefined,
        openHash: undefined,
        selectedPath: undefined,
        openPath: undefined,
        selectedChange: undefined,
        openChange: undefined,
    });
}

//
// Closes the list pane and every pane to its right and makes the repo details pane active, as its
// close button and Escape do. The list's link stays selected and its pane opens afresh, with
// none of its items selected, when it opens again.
//
export function closeListPane(state: IRepoExplorerState): IRepoExplorerState {
    console.assert(state.openList !== undefined, "A list pane was closed while none is open.");
    return keepOpenPanesCollapsed({
        ...closeLinkPane(state),
        activePaneIndex: 0,
        openList: undefined,
        selectedListItem: undefined,
    });
}

//
// Moves the selected commit in the commit pane one step, up for step -1 and down for step 1, or to
// the first commit for step -Infinity and the last commit read for step Infinity, and opens it, so
// the commit details pane shows the newly selected commit at once, with the commit pane still
// active and any file pane closed. A commit whose details are already open stays as it is, so at
// the first or last commit the open details and their selected file stay as they are.
//
export function moveCommitSelection(state: IRepoExplorerState, commitHashes: string[], step: number): IRepoExplorerState {
    const selectedHash = itemAfterMove(commitHashes, state.selectedHash, step);
    if (selectedHash === undefined) {
        return state;
    }
    if (selectedHash === state.openHash) {
        return state;
    }
    return selectCommit(state, selectedHash);
}

//
// Makes the pane at the index among the open panes active, as a click anywhere in the pane does,
// so the keys act on the pane the user clicked. An index beyond the open panes makes the rightmost
// open pane active, so the active pane is never one that has closed.
//
export function activatePane(state: IRepoExplorerState, paneIndex: number): IRepoExplorerState {
    return {
        ...state,
        activePaneIndex: Math.min(paneIndex, openPaneCount(state) - 1),
    };
}

//
// Finds the position among the columns' panes of the pane that holds the click's target, so the
// repo explorer page can make the clicked pane active. A click between the panes, outside every
// pane, finds none, and so does a click on a resize handle, which sits in the gap beside its pane.
//
export function targetPaneIndex(columns: Element, target: EventTarget): number | undefined {
    if (!(target instanceof Node)) {
        return undefined;
    }
    if (target instanceof Element) {
        if (target.closest("[role=separator]")) {
            return undefined;
        }
    }
    const paneIndex = Array.from(columns.children).findIndex(pane => pane.contains(target));
    if (paneIndex < 0) {
        return undefined;
    }
    return paneIndex;
}

//
// Moves the selection in the active pane one step, up for step -1 and down for step 1, or to the
// first item for step -Infinity and the last for step Infinity. Up and Down, Home and End move only
// through the active pane's own items, never through another pane's. The file pane and the tag pane
// list no items, so the selection stays as it is there.
//
// The newly selected item opens at once in the pane to the right, without Enter, so the user sees
// each link's pane, commit's details, file's diff or the "Commit details" pane as the selection
// passes over it. The pane the keys act on stays active, so the next Up or Down moves on through
// the same list. Opening a new item closes the panes further right that belonged to the item
// before, as a click on it does. An item that is already open stays as it is.
//
export function moveSelection(state: IRepoExplorerState, items: IRepoExplorerItems, step: number): IRepoExplorerState {
    if (state.activePaneIndex === 0) {
        return moveLinkSelection(state, items.links, step);
    }
    if (isListPaneActive(state)) {
        return moveListSelection(state, items.listItems, step);
    }
    if (tagNameOfLink(state.openLink) !== undefined) {
        return state;
    }
    if (state.openLink === CHANGES_LINK) {
        if (state.activePaneIndex === 1) {
            const selectedChange = itemAfterMove(items.changeKeys, state.selectedChange, step);
            if (selectedChange === undefined) {
                return state;
            }
            return {
                ...state,
                selectedChange,
                openChange: selectedChange,
            };
        }
        return state;
    }
    const paneIndex = linkPaneIndex(state);
    if (state.activePaneIndex === paneIndex) {
        return moveCommitSelection(state, items.commitHashes, step);
    }
    if (state.activePaneIndex === paneIndex + 1) {
        const selectedPath = itemAfterMove(items.filePaths, state.selectedPath, step);
        if (selectedPath === undefined) {
            return state;
        }
        return {
            ...state,
            selectedPath,
            openPath: selectedPath,
        };
    }
    return state;
}

//
// Moves the selected row of the repo details pane one step, as moveSelection does, and opens its
// pane at once, the commit pane for the Commits link, the changes pane for the Changes link, the
// Branches pane for the Branches link or the tag pane, with the repo details pane still active. The
// pane opens afresh, as Enter opens it, so the panes the link before had open to its right close.
// The link whose pane is open already, as at the first or last link, stays as it is. A collapsed
// repo details pane stays collapsed and a maximised one stays maximised, because it is still the
// pane the keys act on.
//
export function moveLinkSelection(state: IRepoExplorerState, links: string[], step: number): IRepoExplorerState {
    console.assert(state.activePaneIndex === 0, `The links are the repo details pane's, so moving through them with pane ${state.activePaneIndex} active is a bug.`);
    const selectedLink = itemAfterMove(links, state.selectedLink, step);
    if (selectedLink === undefined) {
        return state;
    }
    console.assert(links.includes(selectedLink), `The link ${selectedLink} the selection moved to is not one of the repo details pane's links.`);
    if (selectedLink === openedRepoLink(state)) {
        return {
            ...state,
            selectedLink,
        };
    }
    return {
        ...selectLink(selectedLink),
        maximisedPaneIndex: state.maximisedPaneIndex,
        collapsedPanes: state.collapsedPanes.filter(index => index === 0),
    };
}

//
// Moves the selected item of the list pane one step, as moveSelection does. It opens the item's own
// pane at once, a branch its branch pane, with the list pane still active. The pane opens afresh,
// so the panes the item before had open to its right close. The item whose pane is open already, as
// at the first or last item, stays as it is.
//
export function moveListSelection(state: IRepoExplorerState, listItems: string[], step: number): IRepoExplorerState {
    console.assert(isListPaneActive(state), `The items are the list pane's, so moving through them with pane ${state.activePaneIndex} active is a bug.`);
    const selectedListItem = itemAfterMove(listItems, state.selectedListItem, step);
    if (selectedListItem === undefined) {
        return state;
    }
    if (selectedListItem === state.openLink) {
        return state;
    }
    return {
        ...selectListItem(state, selectedListItem),
        activePaneIndex: state.activePaneIndex,
    };
}

//
// Moves the selection in the active pane a page at a time, up for direction -1 and down for
// direction 1, as Page Up and Page Down do. In the repo details pane a page is every link, so the
// selection goes to the first or last link. In every other pane a page is items.pageRowCount rows,
// and the move does what Up and Down do there, so it stops at the ends, selects the first item when
// none is selected and opens the newly selected commit or file where Up and Down open it.
//
export function moveSelectionByPage(state: IRepoExplorerState, items: IRepoExplorerItems, direction: number): IRepoExplorerState {
    if (state.activePaneIndex === 0) {
        return moveSelection(state, items, direction * items.links.length);
    }
    if (activeSelection(state) === undefined) {
        return moveSelection(state, items, direction);
    }
    return moveSelection(state, items, direction * items.pageRowCount);
}

//
// Returns the selected item of the list Up and Down move through in the active pane, which is
// undefined when nothing is selected there.
//
function activeSelection(state: IRepoExplorerState): string | undefined {
    if (isListPaneActive(state)) {
        return state.selectedListItem;
    }
    if (state.openLink === CHANGES_LINK) {
        return state.selectedChange;
    }
    if (state.activePaneIndex === linkPaneIndex(state) + 1) {
        return state.selectedPath;
    }
    return state.selectedHash;
}

//
// The selectors of a scrolling area and one of the rows of the list in it, which
// measurePageRowCount measures.
//
export interface IPageListSelectors {
    // Selects the list's scrolling area within the repo explorer page.
    areaSelector: string;

    // Selects a row of the list within the scrolling area.
    rowSelector: string;
}

//
// The selectors of the commit pane's commit list, which the commit pane moves through. The commit
// list draws each commit as an li in its scrolling area, whose data-id is commit-list-scroll.
//
export const COMMIT_LIST_SELECTORS: IPageListSelectors = {
    areaSelector: `[data-id="commit-list-scroll"]`,
    rowSelector: "li",
};

//
// The data-id of a list pane's scrolling area, which every list pane draws its rows in, so the keys
// measure a page of it and its selected row scrolls inside it.
//
export const LIST_PANE_SCROLL_DATA_ID = "list-pane-scroll";

//
// Picks the selectors of the scrolling area and its rows that make up the list Up and Down move
// through in the active pane, so measurePageRowCount can measure how many rows fit in it: the list
// pane's list, the commit list, the commit details pane's changed files, or the list in the changes
// pane that holds the selected row, the Unstaged list before a row is selected. A list of files is
// measured by a file's row, because a directory's row in the tree is shorter. For the repo details
// pane and the file pane it returns undefined.
//
export function pageListSelectors(state: IRepoExplorerState): IPageListSelectors | undefined {
    if (state.activePaneIndex === 0) {
        return undefined;
    }
    if (isListPaneActive(state)) {
        return {
            areaSelector: `[data-id="${LIST_PANE_SCROLL_DATA_ID}"]`,
            rowSelector: "li",
        };
    }
    if (state.openLink === CHANGES_LINK) {
        if (state.activePaneIndex === 1) {
            let listName = "unstaged";
            if (state.selectedChange?.startsWith("staged:")) {
                listName = "staged";
            }
            return {
                areaSelector: `[data-id="changes-${listName}-scroll"]`,
                rowSelector: `li[data-id^="change-"]`,
            };
        }
        return undefined;
    }
    const paneIndex = linkPaneIndex(state);
    if (state.activePaneIndex === paneIndex) {
        return COMMIT_LIST_SELECTORS;
    }
    if (state.activePaneIndex === paneIndex + 1) {
        return {
            areaSelector: `[data-id="commit-details-scroll"]`,
            rowSelector: `li[data-id^="changed-file-"]`,
        };
    }
    return undefined;
}

//
// Measures how many whole rows fit in the scrolling area of the list the keys move through in the
// active pane, when Page Up or Page Down is pressed, so a page follows the pane's size as the
// window is resized or zoomed. The lists are virtual lists that draw the rows in view, so a
// drawn row gives the height of every row the selection moves through. It counts one row when the pane has no list, its list
// has no rows drawn or the page is not drawn yet, so a key still moves the selection.
//
export function measurePageRowCount(page: Element | null, state: IRepoExplorerState): number {
    if (!page) {
        return 1;
    }
    const selectors = pageListSelectors(state);
    if (!selectors) {
        return 1;
    }
    const area = page.querySelector(selectors.areaSelector);
    if (!area) {
        return 1;
    }
    const row = area.querySelector(selectors.rowSelector);
    if (!row) {
        return 1;
    }
    return pageRowCount(area.clientHeight, row.getBoundingClientRect().height);
}

//
// Works out how many whole rows of the height fit in a scrolling area of the height, at least one,
// so Page Up and Page Down always move the selection even when a row is taller than the area or is
// not laid out.
//
export function pageRowCount(areaHeightPx: number, rowHeightPx: number): number {
    if (rowHeightPx <= 0) {
        return 1;
    }
    return Math.max(Math.floor(areaHeightPx / rowHeightPx), 1);
}

//
// Opens the selected item of the active pane, as Enter does: the selected link opens its pane, the
// selected item of a list pane opens its own pane, the selected commit opens its details pane and
// the selected file, in a commit or in the changes pane, opens its file pane, and the new pane
// becomes active. An item whose pane Up or Down has opened already keeps its pane as it is, with
// what is selected in it, and only that pane becomes active. Enter on a link of the collapsed repo
// details pane leaves it collapsed. With no item selected, or in the file pane, the state stays as
// it is.
//
export function openSelection(state: IRepoExplorerState): IRepoExplorerState {
    if (isSelectionOpen(state)) {
        return {
            ...state,
            activePaneIndex: state.activePaneIndex + 1,
        };
    }
    if (state.activePaneIndex === 0) {
        if (state.selectedLink === undefined) {
            return state;
        }
        return {
            ...selectLink(state.selectedLink),
            activePaneIndex: 1,
            collapsedPanes: state.collapsedPanes.filter(index => index === 0),
        };
    }
    if (isListPaneActive(state)) {
        if (state.selectedListItem === undefined) {
            return state;
        }
        return selectListItem(state, state.selectedListItem);
    }
    if (state.openLink === CHANGES_LINK) {
        if (state.activePaneIndex === 1) {
            if (state.selectedChange === undefined) {
                return state;
            }
            return {
                ...selectChange(state, state.selectedChange),
                activePaneIndex: 2,
            };
        }
        return state;
    }
    const paneIndex = linkPaneIndex(state);
    if (state.activePaneIndex === paneIndex) {
        if (state.selectedHash === undefined) {
            return state;
        }
        return {
            ...selectCommit(state, state.selectedHash),
            activePaneIndex: paneIndex + 1,
        };
    }
    if (state.activePaneIndex === paneIndex + 1) {
        if (state.selectedPath === undefined) {
            return state;
        }
        return {
            ...selectFile(state, state.selectedPath),
            activePaneIndex: paneIndex + 2,
        };
    }
    return state;
}

//
// Returns true when the selected item of the active pane is the one whose pane is open to its
// right, as after Up or Down opened it, so Enter only makes that pane active. With nothing
// selected, or in a pane with no items, it returns false.
//
export function isSelectionOpen(state: IRepoExplorerState): boolean {
    console.assert(state.activePaneIndex >= 0, `The active pane index ${state.activePaneIndex} is below the first pane.`);
    if (state.activePaneIndex === 0) {
        if (state.selectedLink === undefined) {
            return false;
        }
        return state.selectedLink === openedRepoLink(state);
    }
    if (isListPaneActive(state)) {
        if (state.selectedListItem === undefined) {
            return false;
        }
        return state.selectedListItem === state.openLink;
    }
    if (state.openLink === CHANGES_LINK) {
        if (state.activePaneIndex === 1) {
            if (state.selectedChange === undefined) {
                return false;
            }
            return state.selectedChange === state.openChange;
        }
        return false;
    }
    const paneIndex = linkPaneIndex(state);
    if (state.activePaneIndex === paneIndex) {
        if (state.selectedHash === undefined) {
            return false;
        }
        return state.selectedHash === state.openHash;
    }
    if (state.activePaneIndex === paneIndex + 1) {
        if (state.selectedPath === undefined) {
            return false;
        }
        return state.selectedPath === state.openPath;
    }
    return false;
}

//
// Closes the rightmost pane and makes the pane to its left active, as Escape does. With only the
// repo details pane open nothing changes.
//
export function closeRightmostPane(state: IRepoExplorerState): IRepoExplorerState {
    if (state.openLink === undefined) {
        if (state.openList === undefined) {
            return state;
        }
        return closeListPane(state);
    }
    const paneIndex = linkPaneIndex(state);
    if (state.openChange !== undefined) {
        return {
            ...closeChangeFilePane(state),
            activePaneIndex: paneIndex,
        };
    }
    if (state.openPath !== undefined) {
        return {
            ...closeFilePane(state),
            activePaneIndex: paneIndex + 1,
        };
    }
    if (state.openHash !== undefined) {
        return {
            ...closeCommitDetailsPane(state),
            activePaneIndex: paneIndex,
        };
    }
    return {
        ...closeLinkPane(state),
        activePaneIndex: paneIndex - 1,
    };
}

//
// Works out the repo explorer after the key, as KeyboardEvent.key names it: Up and Down move the
// selection in the active pane one step, Page Up and Page Down move it a page, Home and End move
// it to the first and last item, Left and Right make the pane to the left or right active when
// there is one, Enter opens the selected item, Escape closes the rightmost pane, M maximises the
// active pane or restores the panes and C collapses the active pane or restores it. While a pane
// is maximised, Left and Right leave the state as it is, because the maximised pane stays the
// active pane, Escape closes the maximised pane and C leaves the state as it is. The keys act on
// a collapsed pane as on any other, so Up and Down move its selection and Enter opens its selected
// item. Any other key changes nothing.
//
export function explorerStateAfterKey(state: IRepoExplorerState, key: string, items: IRepoExplorerItems): IRepoExplorerState {
    if (isMaximiseKey(key)) {
        return toggleMaximise(state, state.activePaneIndex);
    }
    if (state.maximisedPaneIndex !== undefined) {
        if (key === "ArrowLeft") {
            return state;
        }
        if (key === "ArrowRight") {
            return state;
        }
        if (key === "Escape") {
            return closeMaximisedPane(state);
        }
        if (isCollapseKey(key)) {
            return state;
        }
    }
    if (key === "ArrowUp") {
        return moveSelection(state, items, -1);
    }
    if (key === "ArrowDown") {
        return moveSelection(state, items, 1);
    }
    if (key === "PageUp") {
        return moveSelectionByPage(state, items, -1);
    }
    if (key === "PageDown") {
        return moveSelectionByPage(state, items, 1);
    }
    if (key === "Home") {
        return moveSelection(state, items, -Infinity);
    }
    if (key === "End") {
        return moveSelection(state, items, Infinity);
    }
    if (key === "ArrowLeft") {
        return {
            ...state,
            activePaneIndex: Math.max(state.activePaneIndex - 1, 0),
        };
    }
    if (key === "ArrowRight") {
        return {
            ...state,
            activePaneIndex: Math.min(state.activePaneIndex + 1, openPaneCount(state) - 1),
        };
    }
    if (key === "Enter") {
        return openSelection(state);
    }
    if (key === "Escape") {
        return closeRightmostPane(state);
    }
    if (isCollapseKey(key)) {
        return toggleCollapsedPane(state, state.activePaneIndex);
    }
    return state;
}

//
// Maximises the pane at the index among the open panes and makes it active, as its maximise button
// and M do, or restores every pane when that pane is the maximised one, so the same button or key
// both maximises and restores. A collapsed pane that is maximised opens in full.
//
export function toggleMaximise(state: IRepoExplorerState, paneIndex: number): IRepoExplorerState {
    if (state.maximisedPaneIndex === paneIndex) {
        return {
            ...state,
            maximisedPaneIndex: undefined,
        };
    }
    return {
        ...state,
        activePaneIndex: paneIndex,
        maximisedPaneIndex: paneIndex,
        collapsedPanes: state.collapsedPanes.filter(index => index !== paneIndex),
    };
}

//
// Closes the maximised pane and every pane to its right, as Escape does while a pane is maximised,
// and puts the other panes back, so the user sees the pane to its left, which becomes active. The
// repo details pane always stays open, so Escape with it maximised puts the other panes back.
//
export function closeMaximisedPane(state: IRepoExplorerState): IRepoExplorerState {
    const paneIndex = state.maximisedPaneIndex;
    let next: IRepoExplorerState = {
        ...state,
        maximisedPaneIndex: undefined,
    };
    if (paneIndex === undefined) {
        return next;
    }
    if (paneIndex === 0) {
        return next;
    }

    //
    // Each pass closes one pane. The limit is the most panes openPaneCount returns, so the loop
    // ends once every pane to the right of the maximised pane has closed.
    //
    for (let pass = 0; pass < 5; pass++) {
        if (openPaneCount(next) <= paneIndex) {
            break;
        }
        next = closeRightmostPane(next);
    }
    return next;
}

//
// Puts every pane back when the maximised pane is no longer the active pane or has closed, as
// after its close button, Enter opening the next pane or the file it showed going from the changes.
// The repo explorer page runs every change to the state through it, so the active pane is always
// one the user sees and a pane opened later opens at its usual size.
//
export function keepMaximisedPaneShown(state: IRepoExplorerState): IRepoExplorerState {
    if (state.maximisedPaneIndex === undefined) {
        return state;
    }
    if (state.maximisedPaneIndex === state.activePaneIndex) {
        if (state.maximisedPaneIndex < openPaneCount(state)) {
            return state;
        }
    }
    return {
        ...state,
        maximisedPaneIndex: undefined,
    };
}

//
// Returns true when a key pressed with the focus on the target is the repo explorer's to handle:
// the focus is on the page's body, or on the repo explorer page outside a text box, link or
// button, which handle the key themselves. A key held with a modifier, as hasKeyModifier works it
// out, is a shortcut, which Ziggy runs, and a key pressed in a menu or dialog belongs to that menu
// or dialog, which sits outside the repo explorer page.
//
export function isExplorerKeyTarget(target: EventTarget | null, page: Element | null, hasModifier: boolean): boolean {
    if (hasModifier) {
        return false;
    }
    if (!(target instanceof HTMLElement)) {
        return false;
    }
    if (target === target.ownerDocument.body) {
        return true;
    }
    if (!page || !page.contains(target)) {
        return false;
    }
    if (target.isContentEditable) {
        return false;
    }
    return target.closest("input, textarea, select, button, a") === null;
}

//
// A key press as isCopyKey reads it: the key and the modifiers held with it. A KeyboardEvent has
// these fields, so the repo explorer page passes its key events straight in.
//
export interface IKeyPress {
    // The key, as KeyboardEvent.key names it, such as "c".
    key: string;

    // Whether Ctrl is held.
    ctrlKey: boolean;

    // Whether Cmd is held on macOS, or the Windows key elsewhere.
    metaKey: boolean;

    // Whether Alt, or Option on macOS, is held.
    altKey: boolean;

    // Whether Shift is held.
    shiftKey: boolean;
}

//
// Returns true when the key press is Ctrl+C, or Cmd+C on macOS, the copy key, so the repo explorer
// page copies the selected item. The key is matched in either case, so it works with Caps Lock on,
// as Ziggy's own shortcuts do. A press that also holds Alt or Shift is another shortcut.
//
export function isCopyKey(press: IKeyPress): boolean {
    if (press.key.toLowerCase() !== "c") {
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
// Returns true when the key press is T with no modifier held, so the repo explorer changes the view
// its file lists show. The key is matched in either case, so it works with Caps Lock on, as the
// maximise and collapse keys do. A press that also holds Shift, Ctrl, Alt or Cmd is another
// shortcut, which Ziggy runs or the page leaves alone.
//
export function isFileViewKey(press: IKeyPress): boolean {
    if (press.key !== "t" && press.key !== "T") {
        return false;
    }
    if (press.shiftKey) {
        return false;
    }
    if (press.altKey) {
        return false;
    }
    if (press.ctrlKey) {
        return false;
    }
    return !press.metaKey;
}

//
// Picks the text the copy key copies from the active pane: the full hash of the selected commit in
// the commit pane, and the path from the root of the repo of the selected file in the commit
// details pane or the changes pane, because those are what a user pastes into a terminal or a
// message. It returns undefined for the repo details pane's links, the Branches pane's branches,
// the "Commit details" row, the file pane and a pane with no item selected, so the copy key leaves
// the clipboard as it is.
//
export function selectedItemText(state: IRepoExplorerState, changes: IWorkingChanges | undefined): string | undefined {
    if (state.openLink === COMMITS_LINK) {
        if (state.activePaneIndex === 1) {
            return state.selectedHash;
        }
        if (state.activePaneIndex === 2 && state.selectedPath !== COMMIT_DETAILS_PATH) {
            return state.selectedPath;
        }
        return undefined;
    }
    if (state.openLink === CHANGES_LINK) {
        if (state.activePaneIndex === 1) {
            return findChange(changes, state.selectedChange)?.file.path;
        }
        return undefined;
    }
    return undefined;
}

//
// Returns true when the user has selected text on the page, as with a drag of the mouse over a
// commit's description, so the copy key copies that text as usual instead of the selected item.
//
export function hasSelectedText(selection: Selection | null): boolean {
    if (!selection) {
        return false;
    }
    return selection.toString() !== "";
}

//
// Returns true when the key is Left or Right pressed with the focus on a pane's resize handle,
// which moves the pane's edge with them, so the repo explorer leaves those keys to the handle. The
// handle is a separator for assistive technology, which is how it is found.
//
export function isResizeHandleKey(target: EventTarget | null, key: string): boolean {
    if (key !== "ArrowLeft") {
        if (key !== "ArrowRight") {
            return false;
        }
    }
    if (!(target instanceof Element)) {
        return false;
    }
    return target.closest("[role=separator]") !== null;
}

//
// Makes the keys of the changes pane's rows, the unstaged files then the staged files, in the order
// `view` lists them, as the pane lists them, or none before the changes are read, for the keys to
// move through and to drop a row that has gone.
//
export function changeKeysOf(changes: IWorkingChanges | undefined, view: FileListView): string[] {
    if (!changes) {
        return [];
    }
    return [
        ...filesInViewOrder(changes.unstaged, view).map(file => changeKey(false, file.path)),
        ...filesInViewOrder(changes.staged, view).map(file => changeKey(true, file.path)),
    ];
}

//
// A changed file and the list it is in, as the changes pane's row with a key names it.
//
export interface IChangeRow {
    // The changed file.
    file: IWorkingFile;

    // Whether the file is in the staged list.
    isStaged: boolean;
}

//
// Searches the changes for the row with the key, so the file pane knows which file to show and
// from which list. It finds no row for no key, before the changes are read or when the row has
// gone.
//
export function findChange(changes: IWorkingChanges | undefined, key: string | undefined): IChangeRow | undefined {
    if (!changes) {
        return undefined;
    }
    if (key === undefined) {
        return undefined;
    }
    const unstaged = changes.unstaged.find(file => changeKey(false, file.path) === key);
    if (unstaged) {
        return {
            file: unstaged,
            isStaged: false,
        };
    }
    const staged = changes.staged.find(file => changeKey(true, file.path) === key);
    if (staged) {
        return {
            file: staged,
            isStaged: true,
        };
    }
    return undefined;
}
