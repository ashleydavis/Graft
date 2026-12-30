//
// The changes pane: the column the repo details pane's Changes link opens, headed "Changes", with
// the working tree's unstaged files and staged files in two lists, as the style guide's Commit
// page lays them out, a button on each row that stages or unstages the whole file and the commit
// section under the lists, with the Summary and Description boxes and the Commit button, which
// becomes the Cancel Commit button while a commit runs, a search of the files in both lists, and an
// options button whose drop-down shows or hides each column of the lists and puts them back to the
// columns they start as.
//

import { faAnglesLeft, faAnglesRight, faCheck } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Button, CircularProgress, IconButton, List, ListItemButton, TextField } from "@mui/material";
import { JSX, memo, useEffect, useRef } from "react";
import { ISearchMode, SearchBox, SearchButton } from "../../../components/search-box";
import { DetailTooltip, FullTextTooltip } from "../../../components/tooltip";
import { TreeGuides } from "../../../components/tree-guides";
import { canCommit, commitButtonText, commitTip } from "../../../lib/commit";
import { FileListView } from "../../../lib/file-list-view";
import { paneWidthStyle } from "../../../lib/pane-widths";
import { recordPerfMark } from "../../../lib/perf-marks";
import { changeKey, changeKeyPath } from "../../../lib/repo-explorer";
import { isSearchApplied, matchingFiles } from "../../../lib/search";
import { TreeGuide } from "../../../lib/tree-rows";
import { changedFileCount, IWorkingChanges, IWorkingFile } from "../../../lib/working-changes";
import { changesTableColumns, columnById, columnStyle, isColumnShown, TableColumnChoices, shownColumns } from "../../../lib/table-columns";
import { activePaneClass } from "./active-pane-style";
import { ChangesPaneOptions } from "./changes-pane-options";
import { DataTable } from "./data-table";
import { scrollRowIntoView } from "./commit-details-pane";
import { CollapsedStrip } from "./collapse";
import { openRowClass } from "./commit-list";
import { FileIcon } from "./file-icon";
import { FileName, FilePath, FilePathColumns } from "./file-path";
import { FilePathMenu, filePathMenuRowStyle } from "./file-path-menu";
import { FileTree } from "./file-tree";
import { FileViewControl } from "./file-view-control";
import { CloseButton, collapseHandler, MaximiseButton, PaneHeader } from "./pane-header";
import { paneWidthClass } from "./pane-width";

//
// What the changes pane shows and what it reports.
//
export interface IChangesPaneProps {
    // The path of the repo the changes are in, for the file path menus of its files.
    repoPath: string;

    // The working tree's changes, or undefined until they are read.
    changes: IWorkingChanges | undefined;

    // Why the changes could not be read, or undefined.
    error: string | undefined;

    // The key of the selected row, as changeKey makes it, or undefined.
    selectedKey: string | undefined;

    // The key of the row whose file pane is open, as changeKey makes it, or undefined.
    openKey: string | undefined;

    // Whether the pane is the repo explorer's active pane, which its border shows.
    isActive: boolean;

    // Whether the pane is maximised, filling the repo explorer, which its maximise button shows.
    isMaximised: boolean;

    // Called when the user clicks the pane's maximise button.
    onToggleMaximise(): void;

    // Whether the pane is collapsed into a narrow strip, which the pane draws in its place.
    isCollapsed: boolean;

    // Called when the user clicks the collapse button or the strip's restore button.
    onToggleCollapse(): void;

    // Called with the key of the row the user clicks.
    onSelectChange(key: string): void;

    // Called with the file whose stage or unstage button the user clicks and whether it is in the
    // staged list.
    onToggleStaged(file: IWorkingFile, isStaged: boolean): void;

    // The commit's summary as the user has written it so far.
    commitSummary: string;

    // The commit's description as the user has written it so far.
    commitDescription: string;

    // Whether a commit is being made, so the Commit button becomes the Cancel Commit button.
    isCommitting: boolean;

    // Called with the summary each time the user changes it.
    onCommitSummaryChange(summary: string): void;

    // Called with the description each time the user changes it.
    onCommitDescriptionChange(description: string): void;

    // Called when the user clicks the Commit button.
    onCommit(): void;

    // Called when the user clicks the pane's close button.
    onClose(): void;

    // Called when the user clicks the Cancel Commit button while a commit runs.
    onCancelCommit(): void;

    // The width its resize handle set, in pixels, or undefined for its usual width.
    width: number | undefined;

    // The search mode of the files in both lists, which the search button and Ctrl+F start.
    search: ISearchMode;

    // The view the pane's file lists show: full paths, columns of file name and directory, or a
    // tree.
    view: FileListView;

    // Called with the view the user picks in the pane's view control.
    onChangeView(view: FileListView): void;

    // What the file lists' columns are set to: which show and how wide each was dragged.
    choices: TableColumnChoices;

    // Called when a column's switch in the config drop-down is flipped, with the column's id and
    // whether it shows.
    onChangeColumn(columnId: string, shown: boolean): void;

    // Called with a column's id and its new width after a drag or a key press on the column's
    // resize handle in a list's header row.
    onResizeColumn(columnId: string, widthPx: number): void;

    // Called when the user clicks "Reset columns" in the config drop-down.
    onResetColumns(): void;
}

//
// Shows the changes in a rounded card headed "Changes", with how many files changed and how many
// are staged beside it in muted text, as the style guide's Changes pane is headed. The card is as
// tall as the page's columns and never shrinks, as the other panes, and fills the repo explorer
// while the pane is maximised. It is 420 pixels wide, or the width its resize handle set. The
// header's buttons start search mode, with the search box under the header, maximise the pane and
// restore it, and close it. Its border is in the style guide's active pane colour while the pane is
// active. The page's AnimatedPane column animates it as it opens and closes. The commit section sits at the bottom of the card, under the lists, as
// the style guide's Commit pane sits under its Changes pane. While it is collapsed it draws the
// strip with "Changes" down it in its place. In test mode it records the performance marks the
// performance tests time: changes-pane:lists-shown once the lists are drawn with the changes they
// first read, changes-pane:lists-updated each time the lists are drawn again with changes read
// afresh, and changes-pane:stage-clicked when a row's stage or unstage button is clicked.
//
export function ChangesPane({ repoPath, changes, error, selectedKey, openKey, isActive, isMaximised, onToggleMaximise, isCollapsed, onToggleCollapse, onSelectChange, onToggleStaged, commitSummary, commitDescription, isCommitting, onCommitSummaryChange, onCommitDescriptionChange, onCommit, onCancelCommit, onClose, width, search, view, onChangeView, choices, onChangeColumn, onResizeColumn, onResetColumns }: IChangesPaneProps): JSX.Element {
    //
    // Records the performance marks the performance tests time: changes-pane:lists-shown once the
    // lists are drawn with the changes they first read, and changes-pane:lists-updated each time
    // the lists are drawn again with changes read afresh, as after a stage or an unstage. The
    // two moments have their own marks, because a results line holds one summary per timing. The
    // record starts again when the changes go away, as closing the pane does, so the lists show
    // for the first time again when the pane opens on them afresh.
    //
    const listsWereShownRef = useRef(false);
    useEffect(() => {
        if (changes === undefined) {
            listsWereShownRef.current = false;
            return;
        }
        if (listsWereShownRef.current) {
            recordPerfMark("changes-pane:lists-updated");
        }
        else {
            listsWereShownRef.current = true;
            recordPerfMark("changes-pane:lists-shown");
        }
    }, [changes]);

    if (isCollapsed) {
        return <CollapsedStrip paneLabel="Changes" title="Changes" paneDataId="changes-pane" isActive={isActive} onRestore={onToggleCollapse} />;
    }
    let stagedCount = 0;
    if (changes) {
        stagedCount = changes.staged.length;
    }
    const title = (
        <span className="flex items-baseline gap-2">
            Changes
            <span data-id="changes-summary" className="truncate text-[length:var(--text-sm)] font-[var(--weight-normal)] text-[var(--color-text-muted)]">{changesSummary(changes)}</span>
        </span>
    );
    return (
        <section data-id="changes-pane" aria-label="Changes" style={paneWidthStyle(width)} className={`flex ${paneWidthClass("w-[420px]", isMaximised)} flex-col overflow-hidden rounded-[var(--radius-lg)] border bg-[var(--color-panel)] transition-[border-color,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-standard)] ${activePaneClass(isActive)}`}>
            <PaneHeader title={title} titleDataId="changes-heading" collapseDataId="changes-pane-collapse" onCollapse={collapseHandler(isMaximised, onToggleCollapse)} action={(
                <>
                    <SearchButton search={search} what="the changed files" dataId="changes-search" />
                    <FileViewControl dataId="changes" view={view} onChangeView={onChangeView}>
                        {view !== "tree" && <ChangesPaneOptions columns={changesTableColumns} choices={choices} onChangeColumn={onChangeColumn} onResetColumns={onResetColumns} />}
                    </FileViewControl>
                    <MaximiseButton isMaximised={isMaximised} dataId="changes-maximise" onToggleMaximise={onToggleMaximise} />
                    <CloseButton paneLabel="Changes" dataId="changes-close" onClose={onClose} />
                </>
            )} />
            <SearchBox search={search} what="the changed files" dataId="changes-search-box" matchCount={changeRowCount(matchingChanges(changes, search.query))} totalCount={changeRowCount(matchingChanges(changes, ""))} />
            <div className="flex min-h-0 flex-1 flex-col">
                <ContentToDraw repoPath={repoPath} changes={changes} error={error} selectedKey={selectedKey} openKey={openKey} onSelectChange={onSelectChange} onToggleStaged={onToggleStaged} query={search.query} view={view} choices={choices} onResizeColumn={onResizeColumn} />
            </div>
            <CommitSection summary={commitSummary} description={commitDescription} stagedCount={stagedCount} isCommitting={isCommitting} onSummaryChange={onCommitSummaryChange} onDescriptionChange={onCommitDescriptionChange} onCommit={onCommit} onCancel={onCancelCommit} />
        </section>
    );
}

//
// Writes the header's summary of the changes: "9 files, 3 staged", "1 file, 0 staged", "none"
// for a working tree with no changes and an empty string while they are read.
//
export function changesSummary(changes: IWorkingChanges | undefined): string {
    if (!changes) {
        return "";
    }
    const fileCount = changedFileCount(changes);
    if (fileCount === 0) {
        return "none";
    }
    let files = "files";
    if (fileCount === 1) {
        files = "file";
    }
    return `${fileCount} ${files}, ${changes.staged.length} staged`;
}

//
// Picks the working tree's changes a search for `query` keeps: the files of each list whose path
// holds the query, so the page moves the selection through the files the lists show and the search
// box counts them. With the changes still being read there are none to keep.
//
export function matchingChanges(changes: IWorkingChanges | undefined, query: string): IWorkingChanges {
    if (!changes) {
        return {
            unstaged: [],
            staged: [],
        };
    }
    return {
        unstaged: matchingFiles(changes.unstaged, query),
        staged: matchingFiles(changes.staged, query),
    };
}

//
// Counts the rows of both lists, so the search box counts a file with staged and unstaged changes
// once in each list, as the lists show it.
//
export function changeRowCount(changes: IWorkingChanges): number {
    return changes.unstaged.length + changes.staged.length;
}

//
// What the content of the changes pane shows and what it reports.
//
export interface IChangesContentProps {
    // The path of the repo the changes are in, for the file path menus of its files.
    repoPath: string;

    // The working tree's changes, or undefined until they are read.
    changes: IWorkingChanges | undefined;

    // Why the changes could not be read, or undefined.
    error: string | undefined;

    // The key of the selected row, or undefined.
    selectedKey: string | undefined;

    // The key of the row whose file pane is open, or undefined.
    openKey: string | undefined;

    // Called with the key of the row the user clicks.
    onSelectChange(key: string): void;

    // Called with the file whose button the user clicks and whether it is in the staged list.
    onToggleStaged(file: IWorkingFile, isStaged: boolean): void;

    // The search the files of both lists are filtered by, or "" for every file.
    query: string;

    // The view the file lists show: full paths, columns of file name and directory, or a tree.
    view: FileListView;

    // What the file lists' columns are set to: which show and how wide each was dragged.
    choices: TableColumnChoices;

    // Called with a column's id and its new width after a drag or a key press on the column's
    // resize handle in a list's header row.
    onResizeColumn(columnId: string, widthPx: number): void;
}

//
// Shows the Unstaged list above the Staged list, each filling half the pane, or shows that the
// changes are loading, why they could not be read or that the working tree has no changes, as the
// style guide's Commit page does. While a search is applied each list shows only the files whose
// path holds it, and a list with none shows that no file matches.
//
export function ChangesContent({ repoPath, changes, error, selectedKey, openKey, onSelectChange, onToggleStaged, query, view, choices, onResizeColumn }: IChangesContentProps): JSX.Element {
    if (error !== undefined) {
        return <p data-id="changes-error" className="m-3 rounded-[var(--radius-md)] bg-[var(--color-danger-subtle)] px-3 py-2 text-[var(--color-text)]">{error}</p>;
    }
    if (changes === undefined) {
        return <p data-id="changes-loading" className="px-4 py-2 text-[length:var(--text-sm)] text-[var(--color-text-muted)]">Loading the changes.</p>;
    }
    if (changedFileCount(changes) === 0) {
        return (
            <p data-id="changes-none" className="flex items-center justify-center gap-2 px-4 py-8 text-[var(--color-text-muted)]">
                <FontAwesomeIcon icon={faCheck} className="text-[var(--color-success)]" />
                No changes. The working tree matches the last commit.
            </p>
        );
    }
    let unstagedEmptyText = "Everything is staged.";
    let stagedEmptyText = "Nothing staged yet.";
    if (isSearchApplied(query)) {
        unstagedEmptyText = "No unstaged file matches the search.";
        stagedEmptyText = "No staged file matches the search.";
    }
    return (
        <div className="flex min-h-0 flex-1 flex-col gap-2 p-2">
            <ChangeList repoPath={repoPath} title="Unstaged" files={matchingFiles(changes.unstaged, query)} isStaged={false} emptyText={unstagedEmptyText} selectedKey={selectedKey} openKey={openKey} onSelectChange={onSelectChange} onToggleStaged={onToggleStaged} view={view} choices={choices} onResizeColumn={onResizeColumn} />
            <ChangeList repoPath={repoPath} title="Staged" files={matchingFiles(changes.staged, query)} isStaged={true} emptyText={stagedEmptyText} selectedKey={selectedKey} openKey={openKey} onSelectChange={onSelectChange} onToggleStaged={onToggleStaged} view={view} choices={choices} onResizeColumn={onResizeColumn} />
        </div>
    );
}

//
// EXPERIMENT: with VITE_EXPERIMENT_FEWER_REDRAWS=1 in the build's environment the lists are drawn again only when something
// they show has changed. Otherwise they are drawn again each time the page is, as in the real app.
//
const FewerRedrawsContent = memo(ChangesContent, (previous, next) =>
    previous.repoPath === next.repoPath && previous.changes === next.changes && previous.error === next.error &&
    previous.selectedKey === next.selectedKey && previous.openKey === next.openKey && previous.query === next.query &&
    previous.view === next.view && previous.choices === next.choices);
const ContentToDraw = import.meta.env.VITE_EXPERIMENT_FEWER_REDRAWS === "1" ? FewerRedrawsContent : ChangesContent;

//
// What one of the two lists shows and what it reports.
//
export interface IChangeListProps {
    // The path of the repo the files are in, for their file path menus.
    repoPath: string;

    // The list's heading, "Unstaged" or "Staged".
    title: string;

    // The files in the list.
    files: IWorkingFile[];

    // Whether this is the staged list.
    isStaged: boolean;

    // What the list shows when it has no files.
    emptyText: string;

    // The key of the selected row, or undefined.
    selectedKey: string | undefined;

    // The key of the row whose file pane is open, or undefined.
    openKey: string | undefined;

    // Called with the key of the row the user clicks.
    onSelectChange(key: string): void;

    // Called with the file whose button the user clicks and whether it is in the staged list.
    onToggleStaged(file: IWorkingFile, isStaged: boolean): void;

    // The view the list's files show: full paths, columns of file name and directory, or a tree.
    view: FileListView;

    // What the file lists' columns are set to: which show and how wide each was dragged.
    choices: TableColumnChoices;

    // Called with a column's id and its new width after a drag or a key press on the column's
    // resize handle in the list's header row.
    onResizeColumn(columnId: string, widthPx: number): void;
}

//
// The Tailwind classes of the room a file row leaves beside its columns. At the left that is the
// row's own inset, --space-3, the stage button's width and the gap after it. At the right it is the
// gap, the file path menu's --space-8 and the row's inset. The table's header and borders leave the
// same room, so they line up with the rows' cells.
//
export const changeColumnsInsetClasses = "pl-[calc(var(--space-3)*2+var(--icon-md)*0.85+var(--space-2))] pr-[calc(var(--space-3)*2+var(--space-8))]";

//
// Shows one list in a bordered box with a raised heading bar naming it and counting its files, then
// a header row naming the columns that show, with a border after each column that runs the height
// of the list and resizes the column, then its rows, scrolling on its own when they do not fit, or
// what it shows when it is empty, as the style guide's Staged and Unstaged panels are drawn. Both
// lists draw their columns through the same common table component, and take their widths from the
// same choices, so a column dragged in one list is the same width in the other. The tree has no
// columns, so its rows scroll under the heading bar with no header row and no borders.
//
export function ChangeList({ repoPath, title, files, isStaged, emptyText, selectedKey, openKey, onSelectChange, onToggleStaged, view, choices, onResizeColumn }: IChangeListProps): JSX.Element {
    const scrollRef = useRef<HTMLDivElement>(null);
    const listId = title.toLowerCase();
    const selectedPath = changeKeyPath(selectedKey, isStaged);
    const openPath = changeKeyPath(openKey, isStaged);
    const rows = (
        <>
            {files.length === 0 && (
                <p data-id={`changes-${listId}-empty`} className="p-3 text-center text-[length:var(--text-sm)] text-[var(--color-text-muted)]">{emptyText}</p>
            )}
            {files.length > 0 && (
                <List data-id={`changes-${listId}-list`} aria-label={`${title} files`} disablePadding={true} className="p-1">
                    {view === "tree" ? (
                        <FileTree
                            dataId={`changes-${listId}-files`}
                            files={files}
                            selectedPath={selectedPath}
                            openPath={openPath}
                            onSelectFile={path => onSelectChange(changeKey(isStaged, path))}
                            renderFileRow={row => (
                                <ChangeRow
                                    key={row.file.path}
                                    repoPath={repoPath}
                                    file={row.file}
                                    isStaged={isStaged}
                                    isSelected={row.isSelected}
                                    isOpen={row.isOpen}
                                    onSelect={row.onSelect}
                                    onToggleStaged={onToggleStaged}
                                    view={view}
                                    guides={row.guides}
                                    choices={choices}
                                />
                            )}
                        />
                    ) : (
                        files.map(file => {
                            const key = changeKey(isStaged, file.path);
                            return <ChangeRow key={key} repoPath={repoPath} file={file} isStaged={isStaged} isSelected={key === selectedKey} isOpen={key === openKey} onSelect={() => onSelectChange(key)} onToggleStaged={onToggleStaged} view={view} guides={undefined} choices={choices} />;
                        })
                    )}
                </List>
            )}
        </>
    );
    return (
        <section data-id={`changes-${listId}`} aria-label={`${title} files`} className="flex min-h-[120px] flex-1 flex-col overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)]">
            <div className="flex min-h-[calc(var(--space-6)+var(--space-2))] flex-none items-center border-b border-[var(--color-border)] bg-[var(--color-raised)] px-3 py-1">
                <h3 data-id={`changes-${listId}-heading`} className="min-w-0 flex-1 truncate text-[length:var(--text-sm)] font-[var(--weight-bold)] text-[var(--color-text-muted)]">
                    {title} ({files.length})
                </h3>
            </div>
            {view === "tree" && (
                <div data-id={`changes-${listId}-scroll`} className="min-h-0 flex-1 overflow-auto">
                    {rows}
                </div>
            )}
            {view !== "tree" && (
                <DataTable dataId={`changes-${listId}`} columns={shownColumns(changesTableColumns, choices)} choices={choices} insetClass={changeColumnsInsetClasses} scrollRef={scrollRef} onResizeColumn={onResizeColumn}>
                    {rows}
                </DataTable>
            )}
        </section>
    );
}

//
// What one row of a list shows and what it reports.
//
export interface IChangeRowProps {
    // The path of the repo the file is in, for its file path menu.
    repoPath: string;

    // The changed file.
    file: IWorkingFile;

    // Whether the row is in the staged list.
    isStaged: boolean;

    // Whether the row is selected, which it shows on the selected background.
    isSelected: boolean;

    // Whether the row's file pane is open, which it shows with a bar at its left edge.
    isOpen: boolean;

    // Called when the user clicks the row.
    onSelect(): void;

    // Called with the file and whether it is in the staged list when the user clicks its button.
    onToggleStaged(file: IWorkingFile, isStaged: boolean): void;

    // The view the file's row shows: full paths, columns of file name and directory, or a tree.
    view: FileListView;

    // The pieces of tree line the row's indent columns draw, for the row in a tree, or undefined
    // for the row in the full paths and columns views.
    guides: TreeGuide[] | undefined;

    // What the file lists' columns are set to, which the row's cells take their widths from, so
    // they line up with the names in the header row above them.
    choices: TableColumnChoices;
}

//
// The Tailwind classes of the file's git status in the row's status column: the monospace font at
// the size the rest of the row is, so the letter reads as the code it is.
//
export const fileStatusClasses = "font-[family-name:var(--font-mono)] text-[length:var(--text-sm)]";

//
// Shows one changed file as the style guide's file rows do: the stage or unstage button at its
// left, then, while the status column shows, the file's git status, then the file's icon and its
// path in the file column, with the full path in a tooltip because a long path is cut short, and
// its file path menu, which keeps one width so every row's columns end at the same place. Each cell
// takes its width from the column it is in, so the row lines up with the header row above it
// whatever width the resize handles set. The row is a MaterialUI ListItemButton, so a selected file
// shows the selected background. Its data-id holds the list and the path, because a file with
// staged and unstaged changes has a row in each list. When the row becomes selected it scrolls its
// list by the least amount that shows it, so the highlighted file stays visible as the keys move
// through a list longer than its box. In the tree the row has its tree lines before the icon and the
// file's name alone, with no status, because the tree has no columns.
//
export function ChangeRow({ repoPath, file, isStaged, isSelected, isOpen, onSelect, onToggleStaged, view, guides, choices }: IChangeRowProps): JSX.Element {
    const rowRef = useRef<HTMLLIElement>(null);
    let listName = "unstaged";
    if (isStaged) {
        listName = "staged";
    }

    useEffect(() => {
        if (isSelected) {
            scrollRowIntoView(rowRef.current, `changes-${listName}-scroll`);
        }
    }, [isSelected]);

    let current: "true" | undefined = undefined;
    if (isOpen) {
        current = "true";
    }

    // A table's cells sit as far apart as the header's names do. A tree's row has no columns to
    // line up with.
    let gapClass = "gap-3";
    if (view === "tree") {
        gapClass = "gap-2";
    }
    const pathCell = (
        <>
            <FileIcon path={file.path} />
            <FullTextTooltip text={file.path} dataId={`change-${listName}-${file.path}-tip`}>
                <span data-id={`change-${listName}-${file.path}-path`} className="min-w-0 flex-1 truncate">
                    {view === "tree" && <FileName path={file.path} />}
                    {view === "columns" && <FilePathColumns path={file.path} />}
                    {view === "paths" && <FilePath path={file.path} />}
                </span>
            </FullTextTooltip>
        </>
    );
    return (
        <ListItemButton
            ref={rowRef}
            component="li"
            data-id={`change-${listName}-${file.path}`}
            aria-label={file.path}
            selected={isSelected}
            aria-current={current}
            onClick={onSelect}
            className={`flex items-center ${gapClass} px-2 text-[length:var(--text-sm)] ${openRowClass(isOpen)}`}
            sx={filePathMenuRowStyle}
        >
            <StageButton path={file.path} isStaged={isStaged} onClick={() => onToggleStaged(file, isStaged)} />
            {guides && <TreeGuides guides={guides} directory={undefined} />}
            {view === "tree" && pathCell}
            {view !== "tree" && isColumnShown(choices, "status") && (
                <span data-id={`change-${listName}-${file.path}-status`} style={columnStyle(columnById(changesTableColumns, "status"), choices)} className={`min-w-0 truncate ${fileStatusClasses}`}>
                    {file.status}
                </span>
            )}
            {view !== "tree" && isColumnShown(choices, "file") && (
                <span style={columnStyle(columnById(changesTableColumns, "file"), choices)} className="flex min-w-0 items-center gap-2">
                    {pathCell}
                </span>
            )}
            <span className="flex w-[var(--space-8)] flex-none justify-center">
                <FilePathMenu repoPath={repoPath} path={file.path} dataId={`change-${listName}-menu-${file.path}`} />
            </span>
        </ListItemButton>
    );
}

//
// What the stage button shows and what it reports.
//
export interface IStageButtonProps {
    // The path of the file the button stages or unstages, which names its data-id.
    path: string;

    // Whether the file is in the staged list, so the button unstages it.
    isStaged: boolean;

    // Called when the user clicks the button.
    onClick(): void;
}

//
// The Tailwind classes of the stage button in the unstaged list: the style guide's stage button
// colours, a pale grey square in light and a black one in dark with the control border, a little
// darker under the pointer.
//
export const stageButtonClasses = "bg-[var(--color-stage-button)] text-[var(--color-on-stage-button)] shadow-[inset_0_0_0_1px_var(--color-border-control)] hover:bg-[color-mix(in_srgb,var(--color-stage-button)_85%,var(--color-on-stage-button))]";

//
// The Tailwind classes of the unstage button in the staged list: a slight green tinge, a little
// stronger under the pointer, as the style guide marks a staged file's button.
//
export const unstageButtonClasses = "bg-[color-mix(in_srgb,var(--color-success)_12%,transparent)] hover:bg-[color-mix(in_srgb,var(--color-success)_22%,transparent)]";

//
// Shows the square button at a row's left that moves the whole file to the other list: a double
// chevron right that stages a file in the unstaged list and a double chevron left that unstages a
// file in the staged list, with a tooltip naming what it does, as the style guide's stage button
// is drawn. The button stops the click there, so the row's selection stays as it was.
//
export function StageButton({ path, isStaged, onClick }: IStageButtonProps): JSX.Element {
    let label = "Stage this file";
    let detail = "Adds the file's changes to the next commit.";
    let icon = faAnglesRight;
    let classes = stageButtonClasses;
    let dataId = `stage-${path}`;
    if (isStaged) {
        label = "Unstage this file";
        detail = "Takes the file's changes out of the next commit. They stay in the working tree.";
        icon = faAnglesLeft;
        classes = unstageButtonClasses;
        dataId = `unstage-${path}`;
    }
    return (
        <DetailTooltip title={label} detail={detail}>
            <IconButton
                data-id={dataId}
                aria-label={label}
                size="small"
                onClick={event => {
                    event.stopPropagation();
                    recordPerfMark("changes-pane:stage-clicked");
                    onClick();
                }}
                className={`h-[calc(var(--icon-md)*0.85+var(--space-2))] w-[calc(var(--icon-md)*0.85+var(--space-2))] flex-none rounded-[var(--radius-sm)] p-0 text-[length:calc(var(--icon-md)*0.85)] ${classes}`}
            >
                <FontAwesomeIcon icon={icon} />
            </IconButton>
        </DetailTooltip>
    );
}

//
// What the commit section shows and what it reports.
//
export interface ICommitSectionProps {
    // The commit's summary as the user has written it so far.
    summary: string;

    // The commit's description as the user has written it so far.
    description: string;

    // How many files are staged, which the Commit button counts.
    stagedCount: number;

    // Whether a commit is being made, so the Commit button becomes the Cancel Commit button.
    isCommitting: boolean;

    // Called with the summary each time the user changes it.
    onSummaryChange(summary: string): void;

    // Called with the description each time the user changes it.
    onDescriptionChange(description: string): void;

    // Called when the user clicks the Commit button.
    onCommit(): void;

    // Called when the user clicks the Cancel Commit button while a commit runs.
    onCancel(): void;
}

//
// Shows a one-line Summary box above a multi-line Description box, then the Commit button, across
// the bottom of the changes pane, as the style guide's commit box lays them out. Git writes the
// summary as the commit message's first line and the description as its body. The description is
// optional. While a commit runs, the Commit button becomes the Cancel Commit button.
//
export function CommitSection({ summary, description, stagedCount, isCommitting, onSummaryChange, onDescriptionChange, onCommit, onCancel }: ICommitSectionProps): JSX.Element {
    return (
        <section data-id="commit-section" aria-label="Commit the staged files" className="flex flex-none flex-col gap-[var(--space-4)] border-t border-[var(--color-border)] px-[var(--space-3)] pb-[var(--space-3)] pt-[var(--space-4)]">
            <TextField
                size="small"
                fullWidth={true}
                label="Summary"
                value={summary}
                onChange={event => onSummaryChange(event.target.value)}
                slotProps={{
                    htmlInput: {
                        "data-id": "commit-summary",
                    },
                }}
            />
            <TextField
                size="small"
                fullWidth={true}
                multiline={true}
                minRows={4}
                maxRows={10}
                label="Description"
                value={description}
                onChange={event => onDescriptionChange(event.target.value)}
                slotProps={{
                    htmlInput: {
                        "data-id": "commit-description",
                    },
                }}
            />
            <CommitButton summary={summary} stagedCount={stagedCount} isCommitting={isCommitting} onCommit={onCommit} onCancel={onCancel} />
        </section>
    );
}

//
// What the commit section's button shows and what it reports.
//
export interface ICommitButtonProps {
    // The commit's summary as the user has written it so far.
    summary: string;

    // How many files are staged, which the Commit button counts.
    stagedCount: number;

    // Whether a commit is being made, so the button cancels it.
    isCommitting: boolean;

    // Called when the user clicks the Commit button.
    onCommit(): void;

    // Called when the user clicks the Cancel Commit button while a commit runs.
    onCancel(): void;
}

//
// Shows the full width button at the bottom of the commit section. It is the Commit button, which
// counts the staged files and is disabled while the summary is empty or no file is staged, with a
// tooltip that names what is missing. While a commit runs it becomes the Cancel Commit button in
// the style guide's danger button style, so a commit held up by a slow hook can be stopped. It
// shows a 14 pixel spinner before its text, as the style guide's Spinner section draws short work
// inside a button, so the user sees the commit is under way while a pre-commit hook runs. The
// button keeps its size as it changes, because both fill the width of the section.
//
export function CommitButton({ summary, stagedCount, isCommitting, onCommit, onCancel }: ICommitButtonProps): JSX.Element {
    if (isCommitting) {
        return (
            <DetailTooltip title="Cancel the commit" detail="Stops the commit and the hooks it runs, such as a slow pre-commit hook. No commit is made and the staged files stay staged.">
                <span className="block">
                    <Button
                        data-id="commit-cancel"
                        variant="outlined"
                        color="error"
                        fullWidth={true}
                        startIcon={<CircularProgress data-id="commit-cancel-spinner" size={14} color="inherit" aria-label="Committing" />}
                        onClick={onCancel}
                    >
                        Cancel Commit
                    </Button>
                </span>
            </DetailTooltip>
        );
    }
    const tip = commitTip(summary, stagedCount);
    return (
        <DetailTooltip title={tip.title} detail={tip.detail}>
            <span className="block">
                <Button data-id="commit-button" variant="contained" fullWidth={true} disabled={!canCommit(summary, stagedCount)} onClick={onCommit}>
                    {commitButtonText(stagedCount)}
                </Button>
            </span>
        </DetailTooltip>
    );
}
