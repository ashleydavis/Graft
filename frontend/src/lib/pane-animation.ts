//
// Works out the names of the repo explorer's open panes from its state, so the repo explorer page
// can give each pane's column its name. Panes open and close at once, with no animation: a pane's
// column is drawn while its name is there and stops being drawn at once when the name goes.
//

import { CHANGES_LINK, COMMIT_DETAILS_PATH, COMMITS_LINK, IRepoExplorerState, linkBranch, tagNameOfLink } from "./repo-explorer";

//
// The name of the commit details pane's column while a commit is open, whichever commit it is.
// The value is the pane's own name, because the column is drawn while its name is there, so any
// fixed text keeps it open.
//
export const COMMIT_DETAILS_PANE_ID = "commit-details";

//
// The name of the file pane's column while a commit's file is open, whichever file it is. The
// value is the pane's own name, because the column is drawn while its name is there, so any fixed
// text keeps it open.
//
export const FILE_PANE_ID = "file";

//
// The name of the file pane's column while the "Commit details" pane is open in it.
//
export const COMMIT_INFO_PANE_ID = "commit-info";

//
// The names of the repo explorer's open panes, one per pane after the repo details pane, each
// undefined while its pane is closed. Each pane's column is drawn from its name: it is drawn while
// the name appears, goes at once when the name goes and opens afresh when the name changes.
//
export interface IOpenPaneIds {
    // The open list pane's link while a list pane is open, as in "branches" for the Branches pane.
    // It stays the same when another of its items opens, so the list stays drawn and scrolled where
    // it was.
    listPane: string | undefined;

    // The commit pane's name while the Commits link is open, or the open branch's row name while
    // a branch is open, so another branch's pane opens afresh.
    commitPane: string | undefined;

    // The commit details pane's name while a commit is open. It stays the same when another commit
    // opens, so the column stays open and only its content changes.
    commitDetailsPane: string | undefined;

    // The file pane's name while a commit's file is open. It stays the same when another file
    // opens, so the column stays open and only the diff changes. The "Commit details" pane opens in
    // the same column, under COMMIT_DETAILS_PATH as its path, with a name of its own, so it opens
    // afresh in a file pane's place.
    filePane: string | undefined;

    // The changes pane's name while the Changes link is open.
    changesPane: string | undefined;

    // The open changed file's key, which stays the same as the changes are read again, so the pane
    // opens afresh only for another file.
    workingFilePane: string | undefined;

    // The open tag's link while a tag's link is open, so another tag's details open afresh.
    tagPane: string | undefined;
}

//
// Works out the names of the open panes from the repo explorer's state, so the repo explorer page
// can give each pane's column its name. A pane is open exactly when the page draws it:
// hasOpenChange is true when the changes pane lists the open changed file, because the page draws
// that file's pane only then.
//
export function openPaneIds(explorer: IRepoExplorerState, hasOpenChange: boolean): IOpenPaneIds {
    const ids: IOpenPaneIds = {
        listPane: explorer.openList,
        commitPane: undefined,
        commitDetailsPane: undefined,
        filePane: undefined,
        changesPane: undefined,
        workingFilePane: undefined,
        tagPane: undefined,
    };
    if (explorer.openLink === COMMITS_LINK) {
        ids.commitPane = COMMITS_LINK;
    }
    if (linkBranch(explorer.openLink) !== undefined) {
        ids.commitPane = explorer.openLink;
    }
    if (explorer.openHash !== undefined) {
        ids.commitDetailsPane = COMMIT_DETAILS_PANE_ID;
        if (explorer.openPath !== undefined) {
            ids.filePane = explorer.openPath === COMMIT_DETAILS_PATH ? COMMIT_INFO_PANE_ID : FILE_PANE_ID;
        }
    }
    if (explorer.openLink === CHANGES_LINK) {
        ids.changesPane = CHANGES_LINK;
        if (hasOpenChange) {
            ids.workingFilePane = explorer.openChange;
        }
    }
    if (tagNameOfLink(explorer.openLink) !== undefined) {
        ids.tagPane = explorer.openLink;
    }
    return ids;
}
