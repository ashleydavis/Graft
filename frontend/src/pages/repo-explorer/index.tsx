//
// The repo explorer page: its first pane is the directory browser pane, which browses the
// directories on the computer and opens the repo the user picks. It shows the open repo in the repo
// details pane to the right of the directory browser pane. Clicking its Commits link
// opens the commit pane to its right with the repo's commits, read a page at a time as the list
// scrolls, clicking a commit opens the commit details pane to its right and clicking a changed file
// there opens the file pane to its right, or its "Commit details" row the "Commit details" pane in
// the file pane's place, like the column view of a file browser. Its Changes link opens the changes
// pane in place of the commit pane, with the working tree's unstaged and staged files, and clicking
// a file there opens its file pane. Its Branches link opens the Branches pane, which lists the
// repo's branches. Clicking a branch there opens the branch pane to the right of the Branches
// pane: the same pane as the commit pane, with the same options, showing only that branch's
// commits. Clicking a tag under its Tags heading opens the tag pane in place of the other panes.
// The arrow keys, Page Up, Page Down, Enter and Escape move through the panes as in the column view
// of macOS Finder. Clicking anywhere in a pane makes it the active pane, and the page scrolls
// sideways to bring the active pane into view. Each pane's maximise button, or M, makes the pane
// fill the page with the other panes hidden, and restores them. Each pane's collapse button, or C,
// folds it into a narrow strip with its title down it.
//

import { faCodeBranch } from "@fortawesome/free-solid-svg-icons";
import { JSX, MouseEvent, RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useActivePane } from "../../components/active-pane";
import { copyText } from "../../lib/clipboard";
import { usePaneTrail } from "../../components/pane-trail";
import { useRepo } from "../../components/repo-context";
import { ISearchMode, useSearchMode } from "../../components/search-box";
import { useToasts } from "../../components/toasts";
import { repoExplorerActivePane } from "../../lib/active-pane";
import { explorerPaneSteps } from "../../lib/breadcrumb-trail";
import { cancelCommit, commitStagedFiles } from "../../lib/commit";
import { IChangedFile } from "../../lib/commit-details";
import { canReadNextPage, COMMIT_PAGE_SIZE, commitPagesAfterRead, commitPagesReading, ICommitPages, nextPageStart, noCommitPages } from "../../lib/commit-pages";
import { IBranch, readBranches } from "../../lib/branches";
import { readBranchRefs } from "../../lib/branch-refs";
import { allBranchesVisible, branchVisibilityOfLink, IBranchVisibility, ILinkBranchVisibility, initialBranchVisibility } from "../../lib/branch-visibility";
import { ICommit, ICommitPageStart, readCommitPage } from "../../lib/commits";
import { filesInViewOrder } from "../../lib/file-list-view";
import { FILE_PANE_ID, openPaneIds } from "../../lib/pane-animation";
import { IHorizontalEdges, panesShown, PanesShown, paneScrollTarget } from "../../lib/pane-scroll";
import { PANE_LIMITS } from "../../lib/pane-widths";
import { recordPerfMark } from "../../lib/perf-marks";
import { browserKeyAction, explorerKeyAction } from "../../lib/browser-pane";
import { openNewWindowOnRepo } from "../../lib/new-window";
import { activePaneHasFileList, activatePane, branchLink, BRANCHES_LINK, changeKey, changeKeysOf, clickLink, closeChangeFilePane, closeCommitDetailsPane, closeFilePane, closeLinkPane, closeListPane, COMMIT_DETAILS_PATH, CHANGES_LINK, COMMITS_LINK, explorerStateAfterKey, findChange, followMovedChange, hasKeyModifier, hasSelectedText, initialRepoExplorerState, IRepoExplorerState, isCopyKey, isExplorerKey, isExplorerKeyTarget, isFileViewKey, isPaneCollapsed, isResizeHandleKey, keepListedChanges, keepMaximisedPaneShown, linkBranch, linkPaneIndex, measurePageRowCount, openedRepoLink, openPaneCount, selectChange, selectedItemText, selectFirstFile, selectCommit, selectFile, selectLink, selectListItem, tagLink, tagNameOfLink, targetPaneIndex, toggleCollapsedPane, toggleMaximise } from "../../lib/repo-explorer";
import { isSearchApplied, isSearchKey, matchingFiles, selectionInMatches } from "../../lib/search";
import { toggleFileStaged } from "../../lib/stage-file";
import { readTags } from "../../lib/tags";
import { IWorkingChanges, IWorkingFile, readWorkingChanges } from "../../lib/working-changes";
import { AnimatedPane, openColumnClass } from "./components/animated-pane";
import { ChangesPane, matchingChanges } from "./components/changes-pane";
import { CommitDetailsPane } from "./components/commit-details-pane";
import { CommitInfoPane } from "./components/commit-info-pane";
import { matchingCommits } from "./components/commit-list";
import { CommitPane } from "./components/commit-pane";
import { commitTableColumns, changesTableColumns } from "../../lib/table-columns";
import { useSavedTableColumns } from "./components/table-columns-state";
import { DirectoryBrowserPane } from "./components/directory-browser-pane";
import { useDirectoryBrowser } from "./components/directory-browser-state";
import { useFileListView } from "./components/file-list-view-state";
import { FilePane } from "./components/file-pane";
import { IListPaneItem, ListPane } from "./components/list-pane";
import { usePaneWidth } from "./components/pane-width-state";
import { RepoDetailsPane } from "./components/repo-details-pane";
import { ResizeHandle } from "./components/resize-handle";
import { TagPane } from "./components/tag-pane";
import { WorkingFilePane } from "./components/working-file-pane";

//
// What the repo explorer is given: the repo to show, how it opened and the page it is drawn in,
// which the directory browser pane shares.
//
export interface IRepoExplorerProps {
    // The repo to show.
    repoPath: string;

    // Whether the repo opened with its commits showing, so the explorer opens with the Commits link
    // selected, the commit pane open and the commit pane active.
    showsCommitsAtStart: boolean;

    // The repo explorer page, which takes the focus and the keys.
    pageRef: RefObject<HTMLElement | null>;

    // Whether the directory browser pane is the active pane, so no pane of the explorer is.
    isBrowserActive: boolean;

    // Called with true to make the directory browser pane active, as Left in the repo details pane
    // does, or false when a pane of the explorer becomes active.
    onBrowserActive(isActive: boolean): void;

    // Called with whether a pane is maximised each time that changes, so the page hides the
    // directory browser pane and fills the window.
    onMaximisedChange(isMaximised: boolean): void;

    // Called when Escape closes the repo details pane, which closes the repo.
    onCloseRepo(): void;

    // Counts the pulls and pushes the toolbar has run, so the explorer reads the commits again
    // each time one ends.
    syncCount: number;
}

//
// Shows the repo explorer page: the directory browser pane, then the open repo's panes to its
// right. With no repo open it shows only the directory browser pane, which is then the active pane.
// The page owns the directory browser's state, so the browser stays as it was while repos open and
// close. Opening another repo, or the same one again, shows its explorer afresh, because the
// explorer is keyed by the repo's path and the number of repos opened. A repo the directory browser
// opens with a click or Enter shows its commits and a repo that Up or Down selects in the browser
// shows its repo details pane alone with the browser still active. A click on the browser makes
// it the active pane, while a click on one of the repo's panes makes that pane active.
// "Open in new window" starts a new window of Graft on the repo and leaves this one as it was.
// While no repo is open the page sets the layout's active pane to the directory browser pane. It
// takes the focus as it opens, before the browser paints, so the keys work at once: React sets the
// page's ref only after a repo explorer drawn with it has run its own layout effects, so the
// explorer cannot take the focus on the page's first draw.
//
export function RepoExplorerPage(): JSX.Element {
    const { repoPath, openCount, showsCommitsAtStart, openRepo, openRepoWithCommits, closeRepo, syncCount } = useRepo();
    const { setActivePane } = useActivePane();
    const { showError } = useToasts();
    const browser = useDirectoryBrowser();
    const pageRef = useRef<HTMLElement>(null);
    const [isBrowserActive, setBrowserActive] = useState(repoPath === undefined);
    const [isMaximised, setMaximised] = useState(false);

    //
    // Whether the repo being opened was selected by Up or Down in the directory browser pane, so
    // the browser stays the active pane as the repo opens and the next Up or Down moves on through
    // it.
    //
    const keepsBrowserActiveRef = useRef(false);

    useLayoutEffect(() => {
        pageRef.current?.focus({
            preventScroll: true,
        });
    }, []);

    useEffect(() => {
        setBrowserActive(repoPath === undefined || keepsBrowserActiveRef.current);
        keepsBrowserActiveRef.current = false;
        if (repoPath !== undefined) {
            return undefined;
        }
        setMaximised(false);
        setActivePane("directory-browser-pane");
        return () => setActivePane(undefined);
    }, [repoPath, openCount]);

    //
    // Opens the repo Up or Down selected in the directory browser pane, showing its repo details
    // pane alone with the browser still active, so the user sees each repo as the selection passes
    // over it without the commits being read for each. The repo already open stays as it is.
    //
    function showSelectedRepo(path: string): void {
        console.assert(path !== "", "The directory browser passed an empty path as the repo Up or Down selected.");
        if (path === repoPath) {
            return;
        }
        keepsBrowserActiveRef.current = true;
        openRepo(path);
    }

    //
    // Opens the repo a click, Enter or "Open in this window" chose in the directory browser pane,
    // with its commits showing. The browser stops being active as the repo opens, so the repo's
    // explorer takes the focus as it is drawn and its commit pane gets the keys.
    //
    function openChosenRepo(path: string): void {
        console.assert(path !== "", "The directory browser passed an empty path as the repo to open.");
        setBrowserActive(false);
        openRepoWithCommits(path);
    }

    //
    // Starts a new window of Graft on the repo, or shows why it could not be started.
    //
    function openInNewWindow(path: string): void {
        openNewWindowOnRepo(path).catch(error => {
            showError(`Graft could not open a new window on the repo ${path}: ${String(error)}. Try again, or open the repo in this window.`);
        });
    }

    return (
        <main ref={pageRef} tabIndex={-1} data-id="repo-explorer-page" className={`graft-page-in outline-none flex h-full ${pageWidthClass(isMaximised)} flex-col gap-4 bg-[var(--color-bg)] p-6`}>
            <div className="flex min-h-0 flex-1 items-stretch gap-3">
                <div className={`${browserColumnClass(isMaximised)} flex-none scroll-mx-6`} onMouseDownCapture={() => setBrowserActive(true)}>
                    <DirectoryBrowserPane browser={browser} isActive={isBrowserActive} onOpenRepo={openChosenRepo} onSelectRepo={showSelectedRepo} onOpenRepoInNewWindow={openInNewWindow} />
                </div>
                {repoPath !== undefined && (
                    <RepoExplorer
                        key={`${repoPath} ${openCount}`}
                        repoPath={repoPath}
                        showsCommitsAtStart={showsCommitsAtStart}
                        pageRef={pageRef}
                        isBrowserActive={isBrowserActive}
                        onBrowserActive={setBrowserActive}
                        onMaximisedChange={setMaximised}
                        onCloseRepo={closeRepo}
                        syncCount={syncCount}
                    />
                )}
            </div>
        </main>
    );
}

//
// Picks the Tailwind class that shows the directory browser pane's column, or hides it while a
// pane of the repo is maximised and fills the page.
//
export function browserColumnClass(isMaximised: boolean): string {
    if (isMaximised) {
        return "hidden";
    }
    return "flex";
}

//
// Works out the repo explorer's state as it opens: the repo details pane alone, or, when the repo
// opened with its commits showing, the Commits link selected and the commit pane open and active.
//
export function startingExplorerState(showsCommitsAtStart: boolean): IRepoExplorerState {
    if (!showsCommitsAtStart) {
        return initialRepoExplorerState;
    }
    return {
        ...selectLink(COMMITS_LINK),
        activePaneIndex: 1,
    };
}

//
// Makes the Branches pane's item for the branch: its row's name in the explorer's state, the
// branch's name and, for the checked-out branch, the "HEAD" badge.
//
export function branchListItem(branch: IBranch): IListPaneItem {
    console.assert(branch.name !== "", "A branch with no name was read for the Branches pane.");
    let badge: string | undefined = undefined;
    if (branch.isCheckedOut) {
        badge = "HEAD";
    }
    return {
        link: branchLink(branch.name),
        name: branch.name,
        badge,
    };
}

//
// Shows the repo details pane, then the panes the user opens from it, starting at the top of the
// page because the breadcrumb trail already names the repo. It reads the first page of the repo's
// commits, newest first, when the Commits link opens the commit pane, and reads them afresh each
// time the pane opens. It reads the next page when the commit list scrolls near the last commit
// read, one page at a time, until the page that ends at the repo's first commit. The commit list
// is marked busy while a page is read and shows what went wrong when one could not be read. The page
// owns the repo explorer's state (lib/repo-explorer.ts): which pane is active, which link, commit
// and file are selected, which are open and which panes are collapsed into a strip, because each
// pane opens the next: a newly clicked commit
// closes the file pane and closing a pane closes the panes to its right. Dates are shown in the
// browser's own locale and time zone. When a pane opens, the page scrolls sideways to bring it into
// view, because the newest pane is the one the user wants to read and it can open beyond the right
// edge of the window. It scrolls only when a pane opens or closes, which is when a pane's name in
// openPaneIds changes. Opening another commit or another of its files keeps that pane's name, so
// its column stays open, the pane inside it stays drawn and reads the new commit or diff itself,
// and the page stays where it is. While the page is shown it handles the arrow keys, Page Up, Page Down, Enter, Escape, M and C itself,
// on the document in the capture phase, so the key reaches it before a focused row's own Enter
// handling and the page does not also scroll. It leaves the keys to a text box, link, button, menu
// or dialog that has the focus. Ctrl+C (Cmd+C on macOS) copies the active pane's selected item in
// the same listener. It takes the focus when it opens, so the keys work at once after
// the left sidebar's link or Ctrl+1 opened it, while the focus would otherwise stay on the link
// outside the page. It leaves the focus where it is when it opens with the directory browser pane
// active, as when Up or Down there selected the repo, so the browser's tree keeps the keys. It
// takes the focus and sets up the key listener with the items just drawn as React draws them (in
// layout effects), before the browser paints, so a key pressed as soon as the page or its items
// show acts on them. When Left, Escape, a click or any other change makes another
// pane active, the page scrolls sideways to bring the whole of that pane into view, because the
// keys act on the active pane and a pane the user moves back to can be off the left edge of the
// window. Each pane's column has a scroll margin as wide as the page's padding, so a pane scrolled
// into view keeps that space clear beside it, with its ring and shadow showing. When panes only
// close in the same change, the same scroll also moves towards the last open pane as far as it can
// while the whole active pane stays in view. When a pane opens in the same change, the scroll shows
// the whole new pane, the one the user wants to read next, and as much of the active pane as fits.
// It keeps the state it last scrolled for, so panesShown can tell these changes apart. It reads the
// working tree's changes when the Changes link opens the changes pane and
// again after each stage and unstage, so the lists show what git holds. The changed file's pane
// stays drawn and reads its diff afresh with the lists, so the page does not move. The Commit button
// commits the staged files with the summary and the description in the commit section, then clears
// both and reads the changes again, so the staged list empties. The commit pane shows the new
// commit because it reads the commits afresh each time it opens. It reads the commits afresh each
// time a pull or a push from the toolbar ends, too, so an open commit pane shows the commits pulled
// and the refs moved. The Commit button becomes the
// Cancel Commit button while a commit runs, which cancels the commit, keeps the summary and the
// description and reads the changes again. It puts a step for each open pane in the breadcrumb
// trail as panes open and close, and takes them out when the page closes, so the trail always ends
// with the rightmost pane. Every change to the explorer's state goes through
// keepMaximisedPaneShown, so a maximised pane that closes or stops being active puts the other
// panes back. While a pane is maximised the other panes stay drawn, hidden, so they come back as
// they were, and the page is as wide as the window, so the maximised pane fills it. Its maximise
// button gives the focus back to the page, so the keys work at once. Restoring the panes scrolls
// the active pane into view, because the page's sideways scroll is lost while it is as wide as the
// window. It sets the layout's active pane each time the active pane changes, and clears it when
// the page closes, so the command palette lists the active pane's commands first. Each pane with a
// pane open to its right has a resize handle in the gap between them, which sets the pane's width
// and saves it in Graft's state file, and the page leaves Left and Right to a focused handle. A
// pane that is collapsed or maximised has no handle. It reads the repo's local branches when it
// opens, for the count in the repo details pane and for the Branches pane. A branch opens the
// branch pane, which is the same commit pane titled "Commits" and the branch's name, with its
// options showing only that branch: every page is read from the visible branches, and it reads
// afresh each time another branch opens. It reads the repo's tag names once, when it opens, for the
// repo details pane's Tags list, and the tag pane reads the open tag's details. The commit pane,
// the commit details pane and the changes pane each have a search mode, which the pane's search
// button or Ctrl+F (Cmd+F on macOS) while the pane is active starts. Once a search is applied the
// pane lists only its matching rows, and Up, Down, Page Up, Page Down, Home, End and Enter move
// through and open those rows only: a selected row the search hides is unselected. While a commit
// search is applied no further page of commits is read, so the search covers the commits read so
// far. Ending a search gives the keys back to the page with the same pane active. Opening another
// link's pane ends the commit and changes searches, and closing the commit details pane ends the
// file search.
//
export function RepoExplorer({ repoPath, showsCommitsAtStart, pageRef, isBrowserActive, onBrowserActive, onMaximisedChange, onCloseRepo, syncCount }: IRepoExplorerProps): JSX.Element {
    const [commitPages, setCommitPages] = useState<ICommitPages>(noCommitPages);
    const [explorer, setExplorerState] = useState(() => startingExplorerState(showsCommitsAtStart));
    const [openCommit, setOpenCommit] = useState<ICommit | undefined>(undefined);
    const [changedFiles, setChangedFiles] = useState<IChangedFile[]>([]);
    const commitSearch = useSearchMode(focusPage);
    const fileSearch = useSearchMode(focusPage);
    const changesSearch = useSearchMode(focusPage);
    const fileList = useFileListView();
    const filePaths = useMemo(() => {
        if (!openCommit) {
            return [];
        }
        const matching = filesInViewOrder(matchingFiles(changedFiles, fileSearch.query), fileList.view);
        if (isSearchApplied(fileSearch.query)) {
            return matching.map(file => file.path);
        }
        return [COMMIT_DETAILS_PATH, ...matching.map(file => file.path)];
    }, [openCommit, changedFiles, fileSearch.query, fileList.view]);
    const [changes, setChanges] = useState<IWorkingChanges | undefined>(undefined);
    const [changesError, setChangesError] = useState<string | undefined>(undefined);
    const [commitSummary, setCommitSummary] = useState("");
    const [commitDescription, setCommitDescription] = useState("");
    const [isCommitting, setIsCommitting] = useState(false);
    const [branches, setBranches] = useState<IBranch[] | undefined>(undefined);
    const [branchesError, setBranchesError] = useState<string | undefined>(undefined);
    const [tagNames, setTagNames] = useState<string[] | undefined>(undefined);
    const [tagsError, setTagsError] = useState<string | undefined>(undefined);
    const [chosenBranchVisibility, setChosenBranchVisibility] = useState<ILinkBranchVisibility>({
        link: undefined,
        visibility: allBranchesVisible,
    });
    const [branchRefNames, setBranchRefNames] = useState<string[] | undefined>(undefined);
    const [branchRefsError, setBranchRefsError] = useState<string | undefined>(undefined);
    const columnsRef = useRef<HTMLDivElement>(null);
    const wasMaximisedRef = useRef(false);
    const dateFormat = Intl.DateTimeFormat().resolvedOptions();
    const shownCommits = matchingCommits(commitPages.commits, commitSearch.query, dateFormat);
    const shownChanges = matchingChanges(changes, changesSearch.query);
    const openBranch = linkBranch(explorer.openLink);
    const isCommitsOpen = explorer.openLink === COMMITS_LINK || openBranch !== undefined;
    const branchVisibility = branchVisibilityOfLink(chosenBranchVisibility, explorer.openLink, openBranch);
    const shownRefNames = branchVisibility.shownRefNames;
    const isChangesOpen = explorer.openLink === CHANGES_LINK;
    const openTagName = tagNameOfLink(explorer.openLink);
    const isBranchesOpen = explorer.openList === BRANCHES_LINK;

    //
    // The position of the open link's own pane, the commit pane, the changes pane or the tag pane,
    // which the positions of the panes opened from it count on from.
    //
    const linkIndex = linkPaneIndex(explorer);
    const branchItems = branches?.map(branchListItem);
    const { setPaneSteps } = usePaneTrail();
    const { setActivePane } = useActivePane();
    const { showError } = useToasts();
    const repoDetailsWidth = usePaneWidth("repoDetails");
    const branchesWidth = usePaneWidth("branches");
    const commitsWidth = usePaneWidth("commits");
    const commitDetailsWidth = usePaneWidth("commitDetails");
    const changesWidth = usePaneWidth("changes");
    const savedCommitColumns = useSavedTableColumns("commits", commitTableColumns);
    const savedChangesColumns = useSavedTableColumns("changes", changesTableColumns);

    //
    // Gives the keys back to the page, as ending a search does, so the keys act on the pane that
    // was active.
    //
    function focusPage(): void {
        pageRef.current?.focus({
            preventScroll: true,
        });
    }

    //
    // Picks the search mode of the active pane, which Ctrl+F starts: the commit pane's, the commit
    // details pane's or the changes pane's, or undefined for a pane with no search or a collapsed
    // pane, which shows no search box.
    //
    function activeSearch(): ISearchMode | undefined {
        if (isPaneCollapsed(explorer, explorer.activePaneIndex)) {
            return undefined;
        }
        const pane = repoExplorerActivePane(explorer);
        if (pane === "commit-pane") {
            return commitSearch;
        }
        if (pane === "commit-details-pane") {
            return fileSearch;
        }
        if (pane === "changes-pane") {
            return changesSearch;
        }
        return undefined;
    }

    //
    // Changes the explorer's state with the change, then puts the panes back when the maximised
    // pane has closed or is no longer active, so every change keeps the active pane in view.
    //
    function setExplorer(change: (state: IRepoExplorerState) => IRepoExplorerState): void {
        setExplorerState(state => keepMaximisedPaneShown(change(state)));
    }

    //
    // Maximises the pane at the index or restores the panes, as its maximise button does, and
    // gives the focus back to the page from the button, so the keys act on the pane at once.
    //
    function onToggleMaximise(paneIndex: number): void {
        setExplorer(state => toggleMaximise(state, paneIndex));
        pageRef.current?.focus({
            preventScroll: true,
        });
    }

    //
    // Returns true when the pane at the index is hidden because another pane is maximised.
    //
    function isPaneHidden(paneIndex: number): boolean {
        if (explorer.maximisedPaneIndex === undefined) {
            return false;
        }
        return explorer.maximisedPaneIndex !== paneIndex;
    }

    //
    // Returns true when the pane at the index shows its resize handle: while it is neither collapsed
    // into a strip nor maximised, because then its width is not the one the handle sets.
    //
    function hasResizeHandle(paneIndex: number): boolean {
        if (isPaneCollapsed(explorer, paneIndex)) {
            return false;
        }
        return explorer.maximisedPaneIndex !== paneIndex;
    }

    //
    // Picks the width the pane at the index is drawn at: the width its resize handle set, or none
    // while the pane is maximised, because a maximised pane fills the repo explorer.
    //
    function paneWidthOf(paneIndex: number, width: number | undefined): number | undefined {
        if (explorer.maximisedPaneIndex === paneIndex) {
            return undefined;
        }
        return width;
    }

    //
    // Reads the repo's local branches and shows them in the Branches pane and their number in the
    // repo details pane, or shows in the Branches pane why they could not be read.
    //
    function readBranchList(): void {
        readBranches({
            taskId: `branches-${Date.now()}-${Math.random()}`,
            repoPath,
        }, result => {
            if (!result.ok) {
                setBranchesError(result.error.message);
                return;
            }
            setBranchesError(undefined);
            setBranches(result.value);
        });
    }

    //
    // Reads the full ref names of the repo's branches for the commit pane's options drop-down, or
    // shows why they could not be read. The names read before stay listed until the new ones
    // arrive, so the pages being read from the visible branches keep their ref names.
    //
    function readBranchRefList(): void {
        setBranchRefsError(undefined);
        readBranchRefs({
            taskId: `branch-refs-${Date.now()}-${Math.random()}`,
            repoPath,
        }, result => {
            if (!result.ok) {
                setBranchRefsError(result.error.message);
                return;
            }
            setBranchRefNames(result.value);
        });
    }

    //
    // Reads the working tree's changes and shows them, then works out the explorer's state from
    // them with stateAfterRead, so a moved file's row is followed and a row that has gone is
    // dropped in the same step that draws the new lists.
    //
    function readChanges(stateAfterRead: (state: IRepoExplorerState) => IRepoExplorerState): void {
        readWorkingChanges({
            taskId: `working-changes-${Date.now()}-${Math.random()}`,
            repoPath,
        }, result => {
            if (!result.ok) {
                setChangesError(result.error.message);
                showError(result.error.message);
                return;
            }
            setChanges(result.value);
            setExplorer(state => keepListedChanges(stateAfterRead(state), changeKeysOf(result.value, fileList.view)));
        });
    }

    //
    // Stages a file in the unstaged list or unstages a file in the staged list, then reads the
    // changes again with the file's selection and open pane following it to the other list. When
    // git refuses, an error toast shows why.
    //
    function onToggleStaged(file: IWorkingFile, isStaged: boolean): void {
        toggleFileStaged({
            taskId: `stage-file-${Date.now()}-${Math.random()}`,
            repoPath,
            path: file.path,
            isStaged,
        }, result => {
            if (!result.ok) {
                showError(result.error.message);
                return;
            }
            readChanges(state => followMovedChange(state, changeKey(isStaged, file.path), changeKey(!isStaged, file.path)));
        });
    }

    //
    // Commits the staged files with the summary and the description, then clears both and reads
    // the changes again. When git refuses, an error toast shows git's reason and the summary and
    // the description stay in their boxes, so the user can fix the problem and commit again. When
    // the user cancels the commit, no error toast shows, the summary and the description stay in
    // their boxes and the changes are read again, so the lists show what git holds after the cancel.
    //
    function onCommit(): void {
        setIsCommitting(true);
        commitStagedFiles({
            taskId: `commit-${Date.now()}-${Math.random()}`,
            repoPath,
            summary: commitSummary,
            description: commitDescription,
        }, result => {
            setIsCommitting(false);
            if (!result.ok) {
                if (result.error.name === "Cancelled") {
                    readChanges(state => state);
                    return;
                }
                showError(result.error.message);
                return;
            }
            setCommitSummary("");
            setCommitDescription("");
            readChanges(state => state);
        });
    }

    //
    // Makes the pane the user clicked in active, wherever in the pane the click landed. It runs in
    // the capture phase, before the clicked row or button handles the click, so a row that sets the
    // active pane itself or a close button that moves it to the left has the last word.
    //
    function onColumnsClickCapture(event: MouseEvent<HTMLDivElement>): void {
        const paneIndex = targetPaneIndex(event.currentTarget, event.target);
        if (paneIndex === undefined) {
            return;
        }
        setExplorer(state => activatePane(state, paneIndex));
        onBrowserActive(false);
    }

    useEffect(() => {
        setChanges(undefined);
        setChangesError(undefined);
        if (!isChangesOpen) {
            return;
        }
        readChanges(state => state);
    }, [repoPath, isChangesOpen]);

    //
    // Reads the page of commits the start names, or the first page for undefined, from the branches
    // the commit pane's options leave visible, and adds it to the pages once the commits task ends.
    // The pages record the task's id, so a page read before the commit pane closed and opened
    // again is dropped. A page that could not be read shows its error in a toast as well as in the
    // commit pane's error row.
    //
    function readPage(start: ICommitPageStart | undefined): void {
        const taskId = `commits-${Date.now()}-${Math.random()}`;
        setCommitPages(pages => commitPagesReading(pages, taskId));
        readCommitPage({
            taskId,
            repoPath,
            pageSize: COMMIT_PAGE_SIZE,
            start,
            refNames: shownRefNames,
        }, result => {
            if (!result.ok) {
                showError(result.error.message);
            }
            setCommitPages(pages => commitPagesAfterRead(pages, taskId, result));
        });
    }

    //
    // Keeps the visibility the commit pane's options changed it to, for the link that opened the
    // pane.
    //
    function setBranchVisibility(visibility: IBranchVisibility): void {
        setChosenBranchVisibility({
            link: explorer.openLink,
            visibility,
        });
    }

    //
    // Reads the next page when the commit list has scrolled near the last commit read, unless a
    // page is being read, the last page has been read, the last read failed or a commit search is
    // applied, which searches the commits read so far.
    //
    function readNextPage(): void {
        if (isSearchApplied(commitSearch.query)) {
            return;
        }
        if (canReadNextPage(commitPages)) {
            readPage(nextPageStart(commitPages));
        }
    }

    useEffect(() => {
        setChosenBranchVisibility({
            link: explorer.openLink,
            visibility: initialBranchVisibility(openBranch),
        });
    }, [explorer.openLink]);

    useEffect(() => {
        setCommitPages(noCommitPages);
        if (!isCommitsOpen) {
            return;
        }
        readPage(undefined);
    }, [repoPath, explorer.openLink, JSON.stringify(shownRefNames), syncCount]);

    useEffect(() => {
        readBranchList();
    }, [repoPath]);

    useEffect(() => {
        commitSearch.reset();
        changesSearch.reset();
    }, [explorer.openLink]);

    useEffect(() => {
        if (explorer.openHash === undefined) {
            fileSearch.reset();
        }
    }, [explorer.openHash]);

    useEffect(() => {
        if (isSearchApplied(commitSearch.query)) {
            setExplorer(state => ({
                ...state,
                selectedHash: selectionInMatches(state.selectedHash, shownCommits.map(commit => commit.hash)),
            }));
        }
    }, [commitSearch.query]);

    useEffect(() => {
        if (isSearchApplied(fileSearch.query)) {
            setExplorer(state => ({
                ...state,
                selectedPath: selectionInMatches(state.selectedPath, filePaths),
            }));
        }
    }, [fileSearch.query]);

    useEffect(() => {
        if (isSearchApplied(changesSearch.query)) {
            setExplorer(state => ({
                ...state,
                selectedChange: selectionInMatches(state.selectedChange, changeKeysOf(shownChanges, fileList.view)),
            }));
        }
    }, [changesSearch.query, fileList.view]);

    useEffect(() => {
        readTags({
            taskId: `tags-${Date.now()}-${Math.random()}`,
            repoPath,
        }, result => {
            if (result.ok) {
                setTagNames(result.value);
            }
            else {
                setTagsError(result.error.message);
            }
        });
    }, [repoPath]);

    useLayoutEffect(() => {
        if (isBrowserActive) {
            return;
        }
        pageRef.current?.focus({
            preventScroll: true,
        });
    }, []);

    useEffect(() => {
        setOpenCommit(undefined);
        setChangedFiles([]);
    }, [explorer.openHash]);

    useEffect(() => {
        if (explorer.maximisedPaneIndex !== undefined) {
            wasMaximisedRef.current = true;
            return;
        }
        if (!wasMaximisedRef.current) {
            return;
        }
        wasMaximisedRef.current = false;
        scrollPaneIntoViewAtOnce(columnsRef.current, explorer.activePaneIndex);
    }, [explorer.maximisedPaneIndex]);

    useLayoutEffect(() => {
        let listItems: string[] = [];
        if (isBranchesOpen) {
            listItems = (branchItems ?? []).map(item => item.link);
        }
        const items = {
            links: [COMMITS_LINK, CHANGES_LINK, BRANCHES_LINK, ...(tagNames ?? []).map(tagLink)],
            listItems,
            commitHashes: shownCommits.map(commit => commit.hash),
            filePaths,
            changeKeys: changeKeysOf(shownChanges, fileList.view),
        };

        function onKeyDown(event: KeyboardEvent): void {
            if (isBrowserActive) {
                onBrowserKey(event);
                return;
            }
            if (isSearchKey(event)) {
                openActiveSearch(event);
                return;
            }
            if (isCopyKey(event)) {
                copySelectedItem(event);
                return;
            }
            if (isFileViewKey(event)) {
                onFileViewKey(event);
                return;
            }
            if (!isExplorerKey(event.key)) {
                return;
            }
            if (!isExplorerKeyTarget(event.target, pageRef.current, hasKeyModifier(event))) {
                return;
            }
            if (isResizeHandleKey(event.target, event.key)) {
                return;
            }
            event.preventDefault();
            event.stopPropagation();
            //
            // The performance tests time the page's keys from here: the mark records that the page
            // took the key, and the pane's own marks record what the key showed.
            //
            recordPerfMark("repo-explorer:key-pressed");
            const action = explorerKeyAction(explorer, event.key);
            if (action === "activate-browser") {
                onBrowserActive(true);
                return;
            }
            if (action === "close-repo") {
                onCloseRepo();
                return;
            }
            setExplorer(state => explorerStateAfterKey(state, event.key, {
                ...items,
                pageRowCount: measurePageRowCount(pageRef.current, state),
            }));
        }

        //
        // Handles a key while the directory browser pane is active: Right makes the repo details
        // pane active, and every other key is left to the browser's tree.
        //
        function onBrowserKey(event: KeyboardEvent): void {
            if (browserKeyAction(event.key, hasKeyModifier(event)) !== "activate-explorer") {
                return;
            }
            if (!isExplorerKeyTarget(event.target, pageRef.current, false)) {
                return;
            }
            event.preventDefault();
            event.stopPropagation();
            setExplorer(state => activatePane(state, 0));
            onBrowserActive(false);
            pageRef.current?.focus({
                preventScroll: true,
            });
        }

        //
        // Starts the active pane's search mode on Ctrl+F, or Cmd+F on macOS, when the key is
        // pressed on the page outside a text box, link, button, menu or dialog. In a pane with no
        // search the key is left alone.
        //
        function openActiveSearch(event: KeyboardEvent): void {
            if (!isExplorerKeyTarget(event.target, pageRef.current, false)) {
                return;
            }
            const search = activeSearch();
            if (!search) {
                return;
            }
            event.preventDefault();
            event.stopPropagation();
            search.open();
        }

        //
        // Copies the active pane's selected item, as selectedItemText picks it, when the copy key
        // is pressed on the page, and keeps the key from Ziggy's Copy shortcut, so the clipboard
        // holds the item, or keeps what it held when no item is selected. The key is left to a text
        // box, link, button, menu or dialog with the focus and to text the user has selected on the
        // page, so Ziggy's Copy copies that text as usual.
        //
        function copySelectedItem(event: KeyboardEvent): void {
            if (!isExplorerKeyTarget(event.target, pageRef.current, false)) {
                return;
            }
            if (hasSelectedText(document.getSelection())) {
                return;
            }
            event.preventDefault();
            event.stopPropagation();
            const text = selectedItemText(explorer, changes);
            if (text === undefined) {
                return;
            }
            copyText(text, () => undefined);
        }

        //
        // Changes the view the file lists show when T is pressed on the page, outside a text box,
        // link, button, menu or dialog, as the view controls' buttons do. It moves the view to the
        // next one while the commit details pane or the changes pane is active, and leaves the
        // lists as they are in any other pane.
        //
        function onFileViewKey(event: KeyboardEvent): void {
            if (!isExplorerKeyTarget(event.target, pageRef.current, false)) {
                return;
            }
            event.preventDefault();
            event.stopPropagation();
            if (!activePaneHasFileList(explorer)) {
                return;
            }
            fileList.cycleView();
        }

        document.addEventListener("keydown", onKeyDown, {
            capture: true,
        });
        return () => document.removeEventListener("keydown", onKeyDown, {
            capture: true,
        });
    }, [commitPages.commits, filePaths, changes, explorer, branches, tagNames, isBrowserActive, commitSearch.query, changesSearch.query, fileList.view]);

    const openChange = findChange(changes, explorer.openChange);
    const openChangedFile = changedFiles.find(file => file.path === explorer.openPath);
    const changedFilePath = openChange?.file.path;

    useEffect(() => {
        setPaneSteps(explorerPaneSteps(explorer, changedFilePath));
        return () => setPaneSteps([]);
    }, [explorer.openList, explorer.openLink, explorer.openHash, explorer.openPath, changedFilePath]);

    useEffect(() => {
        if (isBrowserActive) {
            setActivePane("directory-browser-pane");
        }
        else {
            setActivePane(repoExplorerActivePane(explorer));
        }
        return () => setActivePane(undefined);
    }, [explorer.activePaneIndex, explorer.openList, explorer.openLink, isBrowserActive]);

    useEffect(() => {
        onMaximisedChange(explorer.maximisedPaneIndex !== undefined);
    }, [explorer.maximisedPaneIndex]);

    useEffect(() => {
        return () => onMaximisedChange(false);
    }, []);
    const paneIds = openPaneIds(explorer, openChange !== undefined);

    //
    // Collapses the pane at the position among the open panes, or restores it, as its collapse
    // button and its strip's restore button do.
    //
    function onToggleCollapse(paneIndex: number): void {
        setExplorer(state => toggleCollapsedPane(state, paneIndex));
    }

    const scrolledExplorer = useRef(explorer);

    //
    // The changed file's pane counts only as open or closed, because its name changes when the file
    // is staged or unstaged, which must not scroll the page.
    //
    useEffect(() => {
        const previous = scrolledExplorer.current;
        scrolledExplorer.current = explorer;
        scrollPaneIntoView({
            scroller: pageRef.current?.parentElement,
            columns: columnsRef.current,
        }, explorer.activePaneIndex, panesShown(previous, explorer));
    }, [paneIds.listPane, paneIds.commitPane, paneIds.commitDetailsPane, paneIds.filePane, paneIds.changesPane, paneIds.workingFilePane !== undefined, paneIds.tagPane, explorer.activePaneIndex]);

    return (
        <div ref={columnsRef} data-id="repo-explorer-columns" onClickCapture={onColumnsClickCapture} className="flex min-h-0 flex-1 items-stretch gap-3 *:scroll-mx-6">
            <div className={`relative ${openColumnClass(isPaneHidden(0), explorer.maximisedPaneIndex === 0, false)}`}>
                <RepoDetailsPane repoPath={repoPath} branchCount={branches?.length} selectedLink={explorer.selectedLink} openLink={openedRepoLink(explorer)} isActive={!isBrowserActive && explorer.activePaneIndex === 0} isMaximised={explorer.maximisedPaneIndex === 0} onToggleMaximise={() => onToggleMaximise(0)} isHidden={isPaneHidden(0)} isCollapsed={isPaneCollapsed(explorer, 0)} onToggleCollapse={() => onToggleCollapse(0)} tagNames={tagNames} tagsError={tagsError} onSelectLink={link => setExplorer(() => clickLink(link))} width={paneWidthOf(0, repoDetailsWidth.width)} onClose={onCloseRepo} />
                {openPaneCount(explorer) > 1 && hasResizeHandle(0) && (
                    <ResizeHandle label="repo details pane" dataId="repo-details-pane-resize-handle" limits={PANE_LIMITS.repoDetails} onWidth={repoDetailsWidth.changeWidth} onReset={repoDetailsWidth.resetWidth} />
                )}
            </div>
            <AnimatedPane openId={paneIds.listPane} isHidden={isPaneHidden(1)} isMaximised={explorer.maximisedPaneIndex === 1} isGrowing={false}>
                {isBranchesOpen && (
                    <>
                        <ListPane
                            title="Branches"
                            paneDataId="branches-pane"
                            icon={faCodeBranch}
                            items={branchItems}
                            error={branchesError}
                            loadingText="Loading the branches."
                            emptyText="There are no branches."
                            selectedItem={explorer.selectedListItem}
                            openItem={explorer.openLink}
                            isActive={!isBrowserActive && explorer.activePaneIndex === 1}
                            isMaximised={explorer.maximisedPaneIndex === 1}
                            onToggleMaximise={() => onToggleMaximise(1)}
                            isCollapsed={isPaneCollapsed(explorer, 1)}
                            onToggleCollapse={() => onToggleCollapse(1)}
                            onSelectItem={item => setExplorer(state => selectListItem(state, item))}
                            onClose={() => setExplorer(closeListPane)}
                            width={paneWidthOf(1, branchesWidth.width)}
                        />
                        {explorer.openLink !== undefined && hasResizeHandle(1) && (
                            <ResizeHandle label="Branches pane" dataId="branches-pane-resize-handle" limits={PANE_LIMITS.branches} onWidth={branchesWidth.changeWidth} onReset={branchesWidth.resetWidth} />
                        )}
                    </>
                )}
            </AnimatedPane>
            <AnimatedPane openId={paneIds.commitPane} isHidden={isPaneHidden(linkIndex)} isMaximised={explorer.maximisedPaneIndex === linkIndex} isGrowing={false}>
                {isCommitsOpen && (
                    <>
                        <CommitPane
                            branch={openBranch}
                            commits={shownCommits}
                            search={commitSearch}
                            readCount={commitPages.commits.length}
                            isLoading={commitPages.readTaskId !== undefined}
                            error={commitPages.error}
                            hasReadLastPage={commitPages.hasReadLastPage}
                            selectedHash={explorer.selectedHash}
                            openHash={explorer.openHash}
                            isActive={!isBrowserActive && explorer.activePaneIndex === linkIndex}
                            isMaximised={explorer.maximisedPaneIndex === linkIndex}
                            onToggleMaximise={() => onToggleMaximise(linkIndex)}
                            isCollapsed={isPaneCollapsed(explorer, linkIndex)}
                            onToggleCollapse={() => onToggleCollapse(linkIndex)}
                            dateFormat={dateFormat}
                            onSelectCommit={hash => setExplorer(state => selectCommit(state, hash))}
                            onNearEnd={readNextPage}
                            onClose={() => setExplorer(closeLinkPane)}
                            width={paneWidthOf(linkIndex, commitsWidth.width)}
                            branchRefNames={branchRefNames}
                            branchRefsError={branchRefsError}
                            branchVisibility={branchVisibility}
                            onOpenOptions={readBranchRefList}
                            onChangeBranchVisibility={setBranchVisibility}
                            choices={savedCommitColumns.choices}
                            onChangeColumn={savedCommitColumns.changeShown}
                            onResizeColumn={savedCommitColumns.changeWidth}
                            onResetColumns={savedCommitColumns.resetColumns}
                        />
                        {explorer.openHash !== undefined && hasResizeHandle(linkIndex) && (
                            <ResizeHandle label="commit pane" dataId="commit-pane-resize-handle" limits={PANE_LIMITS.commits} onWidth={commitsWidth.changeWidth} onReset={commitsWidth.resetWidth} />
                        )}
                    </>
                )}
            </AnimatedPane>
            <AnimatedPane openId={paneIds.commitDetailsPane} isHidden={isPaneHidden(linkIndex + 1)} isMaximised={explorer.maximisedPaneIndex === linkIndex + 1} isGrowing={false}>
                {explorer.openHash !== undefined && (
                    <>
                        <CommitDetailsPane
                            repoPath={repoPath}
                            hash={explorer.openHash}
                            selectedPath={explorer.selectedPath}
                            openPath={explorer.openPath}
                            isActive={!isBrowserActive && explorer.activePaneIndex === linkIndex + 1}
                            isMaximised={explorer.maximisedPaneIndex === linkIndex + 1}
                            onToggleMaximise={() => onToggleMaximise(linkIndex + 1)}
                            isCollapsed={isPaneCollapsed(explorer, linkIndex + 1)}
                            onToggleCollapse={() => onToggleCollapse(linkIndex + 1)}
                            onSelectFile={path => setExplorer(state => selectFile(state, path))}
                            onReadCommit={details => {
                                setOpenCommit(details.commit);
                                setChangedFiles(details.changedFiles);
                                setExplorer(state => selectFirstFile(state, filesInViewOrder(matchingFiles(details.changedFiles, fileSearch.query), fileList.view).map(file => file.path)));
                            }}
                            onClose={() => setExplorer(closeCommitDetailsPane)}
                            width={paneWidthOf(linkIndex + 1, commitDetailsWidth.width)}
                            search={fileSearch}
                            view={fileList.view}
                            onChangeView={fileList.setView}
                        />
                        {explorer.openPath !== undefined && hasResizeHandle(linkIndex + 1) && (
                            <ResizeHandle label="commit details pane" dataId="commit-details-pane-resize-handle" limits={PANE_LIMITS.commitDetails} onWidth={commitDetailsWidth.changeWidth} onReset={commitDetailsWidth.resetWidth} />
                        )}
                    </>
                )}
            </AnimatedPane>
            <AnimatedPane openId={paneIds.filePane} isHidden={isPaneHidden(linkIndex + 2)} isMaximised={explorer.maximisedPaneIndex === linkIndex + 2} isGrowing={true}>
                {explorer.openPath === COMMIT_DETAILS_PATH && openCommit && (
                    <CommitInfoPane commit={openCommit} isActive={!isBrowserActive && explorer.activePaneIndex === linkIndex + 2} isMaximised={explorer.maximisedPaneIndex === linkIndex + 2} onToggleMaximise={() => onToggleMaximise(linkIndex + 2)} isCollapsed={isPaneCollapsed(explorer, linkIndex + 2)} onToggleCollapse={() => onToggleCollapse(linkIndex + 2)} dateFormat={dateFormat} onClose={() => setExplorer(closeFilePane)} />
                )}
                {explorer.openHash !== undefined && openChangedFile !== undefined && (
                    <FilePane repoPath={repoPath} hash={explorer.openHash} file={openChangedFile} isActive={!isBrowserActive && explorer.activePaneIndex === linkIndex + 2} isMaximised={explorer.maximisedPaneIndex === linkIndex + 2} onToggleMaximise={() => onToggleMaximise(linkIndex + 2)} isCollapsed={isPaneCollapsed(explorer, linkIndex + 2)} onToggleCollapse={() => onToggleCollapse(linkIndex + 2)} onClose={() => setExplorer(closeFilePane)} />
                )}
            </AnimatedPane>
            <AnimatedPane openId={paneIds.changesPane} isHidden={isPaneHidden(linkIndex)} isMaximised={explorer.maximisedPaneIndex === linkIndex} isGrowing={false}>
                {isChangesOpen && (
                    <>
                        <ChangesPane
                            repoPath={repoPath}
                            changes={changes}
                            error={changesError}
                            selectedKey={explorer.selectedChange}
                            openKey={explorer.openChange}
                            isActive={!isBrowserActive && explorer.activePaneIndex === linkIndex}
                            isMaximised={explorer.maximisedPaneIndex === linkIndex}
                            onToggleMaximise={() => onToggleMaximise(linkIndex)}
                            isCollapsed={isPaneCollapsed(explorer, linkIndex)}
                            onToggleCollapse={() => onToggleCollapse(linkIndex)}
                            onSelectChange={key => setExplorer(state => selectChange(state, key))}
                            onToggleStaged={onToggleStaged}
                            commitSummary={commitSummary}
                            commitDescription={commitDescription}
                            isCommitting={isCommitting}
                            onCommitSummaryChange={setCommitSummary}
                            onCommitDescriptionChange={setCommitDescription}
                            onCommit={onCommit}
                            onClose={() => setExplorer(closeLinkPane)}
                            onCancelCommit={cancelCommit}
                            width={paneWidthOf(linkIndex, changesWidth.width)}
                            search={changesSearch}
                            view={fileList.view}
                            onChangeView={fileList.setView}
                            choices={savedChangesColumns.choices}
                            onChangeColumn={savedChangesColumns.changeShown}
                            onResizeColumn={savedChangesColumns.changeWidth}
                            onResetColumns={savedChangesColumns.resetColumns}
                        />
                        {openChange !== undefined && hasResizeHandle(linkIndex) && (
                            <ResizeHandle label="changes pane" dataId="changes-pane-resize-handle" limits={PANE_LIMITS.changes} onWidth={changesWidth.changeWidth} onReset={changesWidth.resetWidth} />
                        )}
                    </>
                )}
            </AnimatedPane>
            <AnimatedPane openId={paneIds.workingFilePane && FILE_PANE_ID} isHidden={isPaneHidden(linkIndex + 1)} isMaximised={explorer.maximisedPaneIndex === linkIndex + 1} isGrowing={true}>
                {isChangesOpen && openChange && (
                    <WorkingFilePane repoPath={repoPath} file={openChange.file} isStaged={openChange.isStaged} isActive={!isBrowserActive && explorer.activePaneIndex === linkIndex + 1} isMaximised={explorer.maximisedPaneIndex === linkIndex + 1} onToggleMaximise={() => onToggleMaximise(linkIndex + 1)} isCollapsed={isPaneCollapsed(explorer, linkIndex + 1)} onToggleCollapse={() => onToggleCollapse(linkIndex + 1)} onClose={() => setExplorer(closeChangeFilePane)} />
                )}
            </AnimatedPane>
            <AnimatedPane openId={paneIds.tagPane} isHidden={isPaneHidden(linkIndex)} isMaximised={explorer.maximisedPaneIndex === linkIndex} isGrowing={false}>
                {openTagName !== undefined && (
                    <TagPane key={openTagName} repoPath={repoPath} tagName={openTagName} isActive={!isBrowserActive && explorer.activePaneIndex === linkIndex} isMaximised={explorer.maximisedPaneIndex === linkIndex} onToggleMaximise={() => onToggleMaximise(linkIndex)} isCollapsed={isPaneCollapsed(explorer, linkIndex)} onToggleCollapse={() => onToggleCollapse(linkIndex)} dateFormat={dateFormat} onClose={() => setExplorer(closeLinkPane)} />
                )}
            </AnimatedPane>
        </div>
    );
}

//
// Reads where the pane's column and the scroll margin it sets on each side, the page's own padding,
// sit across the window, so scrollPaneIntoView shows the pane with that space clear beside it and
// the pane's ring and shadow show on both sides.
//
export function paneEdgesWithMargin(pane: Element): IHorizontalEdges {
    const paneEdges = pane.getBoundingClientRect();
    const paneStyle = getComputedStyle(pane);
    return {
        left: paneEdges.left - parseFloat(paneStyle.scrollMarginLeft),
        right: paneEdges.right + parseFloat(paneStyle.scrollMarginRight),
    };
}

//
// Scrolls the page by the least amount that shows the pane at the index among the columns, so the
// pane the keys act on is in view after the panes are restored. The columns
// are null only before React has drawn them, when there is no pane to show.
//
export function scrollPaneIntoViewAtOnce(columns: HTMLElement | null, paneIndex: number): void {
    if (!columns) {
        return;
    }
    const pane = columns.children.item(paneIndex);
    if (!pane) {
        return;
    }
    pane.scrollIntoView({
        behavior: "instant",
        block: "nearest",
        inline: "nearest",
    });
}

//
// Picks the Tailwind classes of the page's width: as wide as its panes, and at least as wide as
// the window, so the panes sit side by side and the page scrolls sideways when they are wider than
// the window, or exactly as wide as the window while a pane is maximised, so the maximised pane
// fills it.
//
export function pageWidthClass(isMaximised: boolean): string {
    if (isMaximised) {
        return "w-full";
    }
    return "w-max min-w-full";
}

//
// Scrolls the open pane at the index (the active pane) and the last open pane smoothly into view
// inside the scroller, the app layout's area the page is drawn in, as shown says: the active pane
// alone, the whole active pane with as much of the last pane as fits, or the whole last pane with
// as much of the active pane as fits, as paneScrollTarget works out. It makes one scroll, because
// two smooth scrolls at once stop each other, with scrollIntoView, which keeps the scroll margin
// each column sets clear beside the pane and scrolls the right distance in a zoomed window. It
// measures the area inside the scroller's borders and scroll bar, the part the user can see. It
// counts the open panes, because the active pane's index counts the open panes. It leaves the page
// where it is when the panes are already in view. The scroller and the columns are missing only
// before React has drawn them, when there is no pane to show.
//
export function scrollPaneIntoView(elements: { scroller: HTMLElement | null | undefined; columns: HTMLElement | null }, paneIndex: number, shown: PanesShown): void {
    const { scroller, columns } = elements;
    if (!scroller) {
        return;
    }
    if (!columns) {
        return;
    }
    const openPanes = columns.querySelectorAll(":scope > *");
    const pane = openPanes.item(paneIndex);
    if (!pane) {
        return;
    }
    const lastPane = openPanes.item(openPanes.length - 1);
    let wholePane = pane;
    let nearPane = pane;
    if (shown === "active-then-last") {
        nearPane = lastPane;
    }
    if (shown === "last-then-active") {
        wholePane = lastPane;
    }
    const areaLeft = scroller.getBoundingClientRect().left + scroller.clientLeft;
    const target = paneScrollTarget(paneEdgesWithMargin(wholePane), paneEdgesWithMargin(nearPane), {
        left: areaLeft,
        right: areaLeft + scroller.clientWidth,
    });
    if (!target) {
        return;
    }
    let scrolledPane = wholePane;
    if (target.isNearPane) {
        scrolledPane = nearPane;
    }
    scrolledPane.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: target.inline,
    });
}
