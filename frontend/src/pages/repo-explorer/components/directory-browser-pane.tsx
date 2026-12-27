//
// The directory browser pane: the repo explorer's first pane, which walks the directories on the
// computer as a tree, marks each Git repo with the Git icon and opens the repo the user picks, as
// the style guide's directory browser does.
//

import { faGitAlt } from "@fortawesome/free-brands-svg-icons";
import { faArrowUp, faChevronRight, faHouse } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Breadcrumbs, IconButton } from "@mui/material";
import { JSX, KeyboardEvent, useEffect, useRef } from "react";
import { LabelTooltip } from "../../../components/tooltip";
import { TreeView } from "../../../components/tree-view";
import { browserTree, crumbsOf, listedDirectoryAt } from "../../../lib/directory-browser";
import { recordPerfMark } from "../../../lib/perf-marks";
import { activePaneClass } from "./active-pane-style";
import { IDirectoryBrowser } from "./directory-browser-state";
import { PaneHeader } from "./pane-header";
import { RepoRowMenu } from "./repo-row-menu";

//
// The data-id of the directory browser's tree, which the pane gives the keyboard to and the smoke
// tests find its rows by.
//
export const DIRECTORY_TREE_DATA_ID = "directory-tree";

//
// What the directory browser pane shows and what it reports.
//
export interface IDirectoryBrowserPaneProps {
    // The browser's state and the calls that change it.
    browser: IDirectoryBrowser;

    // Whether the pane is the repo explorer's active pane, which its border shows and which gives
    // its tree the keyboard.
    isActive: boolean;

    // Called with the full path of the repo the user opens in this window.
    onOpenRepo(repoPath: string): void;

    // Called with the full path of the repo Up or Down selects, so the page shows it to the right
    // while the directory browser pane stays active.
    onSelectRepo(repoPath: string): void;

    // Called with the full path of the repo the user opens in a new window.
    onOpenRepoInNewWindow(repoPath: string): void;
}

//
// Shows the directory browser in a rounded card headed "Directories", laid out as the other panes
// of the repo explorer are: the Home directory and Up one directory buttons, the breadcrumbs of the
// directory being looked at, each step a button that goes to that directory, or "Reading…" while
// it is read, and under them its directories as a tree, closed at first, each read as it is
// opened. Each repo shows the Git icon in place of the folder and a menu with "Open in this window"
// and "Open in new window". A click on a repo, or Enter on it, opens it. Up or Down onto a repo
// passes it on to the page to show, while a directory that is not a repo leaves the page as it is.
// Enter on a directory that is not a repo goes into it and Backspace goes up a directory. Why a
// directory could not be read shows in the pane. While the pane is active its tree has the
// keyboard, so the tree keys work in it. It takes the keyboard back each time another
// directory has been read, because the tree is drawn afresh for each directory.
//
export function DirectoryBrowserPane({ browser, isActive, onOpenRepo, onSelectRepo, onOpenRepoInNewWindow }: IDirectoryBrowserPaneProps): JSX.Element {
    const paneRef = useRef<HTMLElement>(null);
    const { state } = browser;
    const listing = state.listing;
    const tree = browserTree(state);

    useEffect(() => {
        if (!isActive) {
            return;
        }
        paneRef.current?.querySelector<HTMLElement>(`[data-id="${DIRECTORY_TREE_DATA_ID}"]`)?.focus({
            preventScroll: true,
        });
    }, [isActive, listing]);

    //
    // The rows the tree draws: the directories inside the one being looked at, and the directories
    // inside each of those that has been opened and read.
    //
    const hasRows = 0 < tree.items.length;

    //
    // Records the performance marks the directory listing scenario times, which recordPerfMark
    // keeps in test mode only: the pane when it is on the page, its rows when the directory being
    // looked at has been read and drawn, a directory the user opened in the tree when it is
    // opened, and its rows when that directory has been read and drawn. The scenario times the
    // listing from the pane to its rows and from opening a directory to its rows, so the shell
    // times nothing.
    //
    useEffect(() => {
        recordPerfMark("directory-browser:pane-shown");
    }, []);

    useEffect(() => {
        if (hasRows) {
            recordPerfMark("directory-browser:rows-shown");
        }
    }, [hasRows]);

    useEffect(() => {
        if (hasRows && 0 < state.openedListings.size) {
            recordPerfMark("directory-browser:directory-rows-shown");
        }
    }, [hasRows, state.openedListings]);

    //
    // Opens the directory at the path in the tree, which the user opened, and reads it so the
    // directories inside it show under it. The mark gives the time it was opened, so the scenario
    // times the reading of it from the click.
    //
    function openDirectoryRow(treePath: string): void {
        recordPerfMark("directory-browser:directory-opened");
        browser.openDirectory(listedDirectoryAt(tree, treePath).path);
    }

    //
    // Opens the repo at the tree path, or, for a directory that is not a repo, goes into it when
    // Enter was pressed and only selects it when it was clicked.
    //
    function openRow(treePath: string, isEnter: boolean): void {
        const directory = listedDirectoryAt(tree, treePath);
        if (directory.isRepo) {
            onOpenRepo(directory.path);
            return;
        }
        if (isEnter) {
            browser.goTo(directory.path);
        }
    }

    //
    // Passes the repo at the tree path on to the page when Up or Down selects it. A directory that
    // is not a repo leaves the page as it is, so the repo open before stays open.
    //
    function selectRow(treePath: string): void {
        const directory = listedDirectoryAt(tree, treePath);
        if (directory.isRepo) {
            onSelectRepo(directory.path);
        }
    }

    //
    // Goes up a directory on Backspace, which the tree leaves to the pane.
    //
    function onKeyDown(event: KeyboardEvent): void {
        if (event.key !== "Backspace") {
            return;
        }
        if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) {
            return;
        }
        event.preventDefault();
        if (listing?.parentPath !== undefined) {
            browser.goTo(listing.parentPath);
        }
    }

    return (
        <section ref={paneRef} data-id="directory-browser-pane" aria-label="Directory browser" className={`flex w-[360px] flex-none flex-col overflow-hidden rounded-[var(--radius-lg)] border bg-[var(--color-panel)] transition-[border-color,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-standard)] ${activePaneClass(isActive)}`}>
            <PaneHeader title="Directories" titleDataId="directory-browser-heading" collapseDataId="directory-browser-pane-collapse" onCollapse={undefined} action={undefined} />
            <div className="flex flex-none items-center gap-1 border-b border-[var(--color-border)] px-2 py-1">
                <LabelTooltip label="Home directory" placement="bottom">
                    <IconButton data-id="directory-browser-home" size="small" aria-label="Home directory" onClick={() => browser.goTo(undefined)}>
                        <FontAwesomeIcon icon={faHouse} />
                    </IconButton>
                </LabelTooltip>
                <LabelTooltip label="Up one directory" placement="bottom">
                    <span>
                        <IconButton data-id="directory-browser-up" size="small" aria-label="Up one directory" disabled={listing?.parentPath === undefined} onClick={() => browser.goTo(listing?.parentPath)}>
                            <FontAwesomeIcon icon={faArrowUp} />
                        </IconButton>
                    </span>
                </LabelTooltip>
                <div className="min-w-0 flex-1 px-1">
                    {listing !== undefined && (
                        <Breadcrumbs
                            data-id="directory-browser-crumbs"
                            aria-label="Directory path"
                            separator={<FontAwesomeIcon icon={faChevronRight} className="text-[length:var(--icon-sm)] text-[var(--color-text-muted)]" />}
                            className="font-[family-name:var(--font-mono)] text-[length:var(--text-sm)] [&_.MuiBreadcrumbs-ol]:flex-wrap [&_.MuiBreadcrumbs-separator]:mx-[var(--space-1)]"
                        >
                            {crumbsOf(listing.path).map((crumb, index, crumbs) => {
                                if (index === crumbs.length - 1) {
                                    return (
                                        <span key={crumb.path} data-id="directory-browser-current" aria-current="page" className="font-[var(--weight-bold)] text-[var(--color-text)]">{crumb.name}</span>
                                    );
                                }
                                return (
                                    <button key={crumb.path} data-id={`directory-browser-crumb-${index}`} type="button" onClick={() => browser.goTo(crumb.path)} className="cursor-pointer border-none bg-transparent p-0 text-[var(--color-text-muted)] hover:underline">
                                        {crumb.name}
                                    </button>
                                );
                            })}
                        </Breadcrumbs>
                    )}
                    {listing === undefined && state.error === undefined && (
                        <span data-id="directory-browser-reading" className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">Reading…</span>
                    )}
                </div>
            </div>
            {state.error !== undefined && (
                <p data-id="directory-browser-error" role="alert" className="m-3 rounded-[var(--radius-md)] bg-[var(--color-danger-subtle)] px-3 py-2 text-[length:var(--text-sm)] text-[var(--color-text)] [overflow-wrap:anywhere]">{state.error}</p>
            )}
            {state.treeErrors.map((treeError, index) => (
                <p key={index} data-id="directory-browser-tree-error" role="alert" className="mx-3 mt-3 rounded-[var(--radius-md)] bg-[var(--color-danger-subtle)] px-3 py-2 text-[length:var(--text-sm)] text-[var(--color-text)] [overflow-wrap:anywhere]">{treeError}</p>
            ))}
            {listing !== undefined && listing.directories.length === 0 && (
                <p data-id="directory-browser-empty" className="m-3 text-[length:var(--text-sm)] text-[var(--color-text-muted)]">This directory has no directories inside it.</p>
            )}
            <div className="min-h-0 flex-1 overflow-auto" onKeyDown={onKeyDown}>
                {listing !== undefined && (
                    <TreeView
                        key={state.visit}
                        dataId={DIRECTORY_TREE_DATA_ID}
                        label="Directories"
                        items={tree.items}
                        isOpenAtStart={false}
                        onOpenDirectory={openDirectoryRow}
                        rowIcon={treePath => {
                            if (listedDirectoryAt(tree, treePath).isRepo) {
                                return faGitAlt;
                            }
                            return undefined;
                        }}
                        rowActions={treePath => {
                            const directory = listedDirectoryAt(tree, treePath);
                            if (!directory.isRepo) {
                                return undefined;
                            }
                            return <RepoRowMenu repoName={directory.name} dataId={`directory-tree-menu-${treePath}`} onOpenHere={() => onOpenRepo(directory.path)} onOpenInNewWindow={() => onOpenRepoInNewWindow(directory.path)} />;
                        }}
                        onClickRow={treePath => openRow(treePath, false)}
                        onMoveToRow={selectRow}
                        onEnterRow={treePath => openRow(treePath, true)}
                    />
                )}
            </div>
        </section>
    );
}
