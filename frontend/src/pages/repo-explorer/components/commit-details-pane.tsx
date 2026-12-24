//
// The commit details pane: the column that opens to the right of the commit pane when a commit is
// clicked, with a "Commit details" row that opens the commit's message and facts in a pane of their
// own and the files it changed, each with its change type and line counts in its tooltip, and a
// search of the files.
//

import { faMessage } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { List, ListItemButton } from "@mui/material";
import { JSX, ReactNode, useEffect, useRef, useState } from "react";
import { ISearchMode, SearchBox, SearchButton } from "../../../components/search-box";
import { TreeGuides } from "../../../components/tree-guides";
import { useToasts } from "../../../components/toasts";
import { codeField, CopyTip, PinnableTooltip } from "../../../components/tooltip";
import { IChangedFile, ICommitDetails, readCommitDetails } from "../../../lib/commit-details";
import { FileListView } from "../../../lib/file-list-view";
import { paneWidthStyle } from "../../../lib/pane-widths";
import { recordPerfMark } from "../../../lib/perf-marks";
import { COMMIT_DETAILS_PATH } from "../../../lib/repo-explorer";
import { isSearchApplied, matchingFiles } from "../../../lib/search";
import { TreeGuide } from "../../../lib/tree-rows";
import { activePaneClass } from "./active-pane-style";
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
// The data-id of the pane's scrolling area, which a selected file's row finds and scrolls and the
// smoke tests check a row is in view of.
//
const SCROLL_AREA_DATA_ID = "commit-details-scroll";

//
// What the commit details pane is given and what it reports.
//
export interface ICommitDetailsPaneProps {
    // The repo to read.
    repoPath: string;

    // The hash of the commit to show.
    hash: string;

    // The path of the selected changed file, which the pane shows as selected,
    // COMMIT_DETAILS_PATH for the "Commit details" row, or undefined.
    selectedPath: string | undefined;

    // The path of the changed file whose diff is open, or COMMIT_DETAILS_PATH while the "Commit
    // details" pane is open, which the pane marks with a bar at the row's left edge, or undefined.
    openPath: string | undefined;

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

    // Called when the user clicks the pane's maximise button.
    onToggleMaximise(): void;

    // Called with the path of the changed file the user clicks, or COMMIT_DETAILS_PATH for the
    // "Commit details" row.
    onSelectFile(path: string): void;

    // Called with the commit and its changed files once the task has read them, so the repo
    // explorer page can move the selection through the files and show the commit in the "Commit
    // details" pane without reading it again.
    onReadCommit(details: ICommitDetails): void;

    // Called when the user closes the pane.
    onClose(): void;

    // The width its resize handle set, in pixels, or undefined for its usual width.
    width: number | undefined;

    // The search mode of the changed files, which the search button and Ctrl+F start.
    search: ISearchMode;

    // The view the pane's changed files show: full paths, columns of file name and directory, or
    // a tree.
    view: FileListView;

    // Called with the view the user picks in the pane's view control.
    onChangeView(view: FileListView): void;
}

//
// Reads the commit's details and changed files with the commit details task and shows them in a
// rounded card headed "Commit" and the commit's short hash, with a button that maximises the pane
// and restores it and a button that closes the pane, after the search button, which starts search
// mode with the search box under the header. It shows that it is loading until the task ends and
// what went wrong when the commit could not be read, with the error in a toast as well.
// When another commit is given it stays drawn and reads that commit in the same way, and drops the
// result of the read it started for the commit before, so only the commit it shows now lands. It
// is 450 pixels wide, or the width its resize handle set, and fills the repo explorer while the
// pane is maximised. The card's border is in the style guide's active pane colour while the pane
// is active. The page's AnimatedPane column animates it as it opens and closes. While it is
// collapsed it draws the strip with "Commit" and the short hash down it in its place, and still
// reads the commit, so the keys move through its files and it shows them at once when it is
// restored.
//
export function CommitDetailsPane({ repoPath, hash, selectedPath, openPath, isActive, isMaximised, onToggleMaximise, isCollapsed, onToggleCollapse, onSelectFile, onReadCommit, onClose, width, search, view, onChangeView }: ICommitDetailsPaneProps): JSX.Element {
    const [details, setDetails] = useState<ICommitDetails | undefined>(undefined);
    const [error, setError] = useState<string | undefined>(undefined);
    const { showError } = useToasts();

    useEffect(() => {
        let isCurrent = true;
        setDetails(undefined);
        setError(undefined);
        readCommitDetails({
            taskId: `commit-details-${Date.now()}-${Math.random()}`,
            repoPath,
            hash,
        }, result => {
            if (!isCurrent) {
                return;
            }
            if (result.ok) {
                setDetails(result.value);
                onReadCommit(result.value);
            }
            else {
                setError(result.error.message);
                showError(result.error.message);
            }
        });
        return () => {
            isCurrent = false;
        };
    }, [repoPath, hash]);

    //
    // Records the performance mark commit-details:files-shown each time the commit's details are
    // read and drawn, so the performance tests can time how long selecting a commit takes to list
    // its files.
    //
    useEffect(() => {
        if (details !== undefined) {
            recordPerfMark("commit-details:files-shown");
        }
    }, [details]);

    if (isCollapsed) {
        return <CollapsedStrip paneLabel="Commit details" title={`Commit ${hash.slice(0, 7)}`} paneDataId="commit-details-pane" isActive={isActive} onRestore={onToggleCollapse} />;
    }
    const title = (
        <span className="flex items-baseline gap-2">
            Commit
            <code className="font-[family-name:var(--font-mono)] text-[length:var(--text-sm)] font-[var(--weight-normal)] text-[var(--color-text-muted)]">{hash.slice(0, 7)}</code>
        </span>
    );
    return (
        <section data-id="commit-details-pane" aria-label="Commit details" style={paneWidthStyle(width)} className={`flex ${paneWidthClass("w-[450px]", isMaximised)} flex-col overflow-hidden rounded-[var(--radius-lg)] border bg-[var(--color-panel)] transition-[border-color,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-standard)] ${activePaneClass(isActive)}`}>
            <PaneHeader title={title} titleDataId="commit-details-heading" collapseDataId="commit-details-pane-collapse" onCollapse={collapseHandler(isMaximised, onToggleCollapse)} action={(
                <>
                    <SearchButton search={search} what="the changed files" dataId="commit-details-search" />
                    <FileViewControl dataId="commit-details" view={view} onChangeView={onChangeView} />
                    <MaximiseButton isMaximised={isMaximised} dataId="commit-details-maximise" onToggleMaximise={onToggleMaximise} />
                    <CloseButton paneLabel="Commit details" dataId="commit-details-close" onClose={onClose} />
                </>
            )} />
            <SearchBox search={search} what="the changed files" dataId="changed-files-search" matchCount={matchingFiles(commitChangedFiles(details), search.query).length} totalCount={commitChangedFiles(details).length} />
            <div data-id={SCROLL_AREA_DATA_ID} className="min-h-0 flex-1 overflow-auto">
                <CommitDetailsContent repoPath={repoPath} details={details} error={error} selectedPath={selectedPath} openPath={openPath} onSelectFile={onSelectFile} query={search.query} view={view} />
            </div>
        </section>
    );
}

//
// What the content of the commit details pane shows.
//
export interface ICommitDetailsContentProps {
    // The path of the repo the commit is in, for the file path menus of its changed files.
    repoPath: string;

    // The commit and its changed files, or undefined until they are read.
    details: ICommitDetails | undefined;

    // Why the commit could not be read, or undefined.
    error: string | undefined;

    // The path of the selected changed file, which the content shows as selected,
    // COMMIT_DETAILS_PATH for the "Commit details" row, or undefined.
    selectedPath: string | undefined;

    // The path of the changed file whose diff is open, or COMMIT_DETAILS_PATH while the "Commit
    // details" pane is open, which the content marks as open, or undefined.
    openPath: string | undefined;

    // Called with the path of the changed file the user clicks, or COMMIT_DETAILS_PATH for the
    // "Commit details" row.
    onSelectFile(path: string): void;

    // The search the changed files are filtered by, or "" for every file.
    query: string;

    // The view the changed files show: full paths, columns of file name and directory, or a tree.
    view: FileListView;
}

//
// Shows the "Commit details" row, which opens the commit's message and facts, then lists the files
// the commit changed under a "Files changed" heading, as the style guide's commit details pane
// does, or shows that the commit is loading or why it could not be read. While a search is applied
// it lists only the files whose path holds it and hides the "Commit details" row, because the
// search looks through files, and it shows a message when no file matches.
//
export function CommitDetailsContent({ repoPath, details, error, selectedPath, openPath, onSelectFile, query, view }: ICommitDetailsContentProps): JSX.Element {
    if (error !== undefined) {
        return <p data-id="commit-details-error" className="m-3 rounded-[var(--radius-md)] bg-[var(--color-danger-subtle)] px-3 py-2 text-[var(--color-text)]">{error}</p>;
    }
    if (details === undefined) {
        return <p data-id="commit-details-loading" className="px-4 py-2 text-[length:var(--text-sm)] text-[var(--color-text-muted)]">Loading the commit.</p>;
    }
    const files = matchingFiles(details.changedFiles, query);
    return (
        <div data-id="commit-details">
            {!isSearchApplied(query) && (
                <List disablePadding={true} className="px-1 pt-1">
                    <CommitDetailsRow isSelected={selectedPath === COMMIT_DETAILS_PATH} isOpen={openPath === COMMIT_DETAILS_PATH} onSelectFile={onSelectFile} />
                </List>
            )}
            <p data-id="changed-files-heading" className="px-4 pt-3 pb-2 text-[length:var(--text-sm)] font-[var(--weight-bold)] leading-[var(--leading-normal)] text-[var(--color-text-muted)]">
                Files changed ({details.changedFiles.length})
            </p>
            {details.changedFiles.length === 0 && (
                <p data-id="changed-files-none" className="px-4 py-1 text-[length:var(--text-sm)] text-[var(--color-text-muted)]">No files changed in this commit.</p>
            )}
            {details.changedFiles.length > 0 && files.length === 0 && (
                <p data-id="changed-files-no-matches" className="px-4 py-1 text-[length:var(--text-sm)] text-[var(--color-text-muted)]">No changed file matches the search.</p>
            )}
            <List data-id="changed-files" disablePadding={true} className="px-1 pb-2">
                {view === "tree" ? (
                    <FileTree
                        dataId="commit-details-files"
                        files={files}
                        selectedPath={selectedPath}
                        openPath={openPath}
                        onSelectFile={onSelectFile}
                        renderFileRow={row => (
                            <ChangedFileRow
                                key={row.file.path}
                                repoPath={repoPath}
                                file={row.file}
                                isSelected={row.isSelected}
                                isOpen={row.isOpen}
                                onSelectFile={onSelectFile}
                                view={view}
                                guides={row.guides}
                            />
                        )}
                    />
                ) : (
                    files.map(file => (
                        <ChangedFileRow
                            key={file.path}
                            repoPath={repoPath}
                            file={file}
                            isSelected={file.path === selectedPath}
                            isOpen={file.path === openPath}
                            onSelectFile={onSelectFile}
                            view={view}
                            guides={undefined}
                        />
                    ))
                )}
            </List>
        </div>
    );
}

//
// What the "Commit details" row shows and what it reports.
//
export interface ICommitDetailsRowProps {
    // Whether the row is selected, which it shows on the selected background.
    isSelected: boolean;

    // Whether the "Commit details" pane is open, which the row shows with a bar at its left edge.
    isOpen: boolean;

    // Called with COMMIT_DETAILS_PATH when the user clicks the row.
    onSelectFile(path: string): void;
}

//
// Shows the "Commit details" row as the style guide's commit details pane does: the message icon
// and "Commit details" in medium weight. The row is a MaterialUI ListItemButton like the file rows,
// so it has their hover and selected colours and their open bar. When it becomes selected it
// scrolls itself into view, as a file row does.
//
export function CommitDetailsRow({ isSelected, isOpen, onSelectFile }: ICommitDetailsRowProps): JSX.Element {
    const rowRef = useRef<HTMLLIElement>(null);

    useEffect(() => {
        if (isSelected) {
            scrollRowIntoView(rowRef.current, SCROLL_AREA_DATA_ID);
        }
    }, [isSelected]);

    let current: "true" | undefined = undefined;
    if (isOpen) {
        current = "true";
    }
    return (
        <ListItemButton
            ref={rowRef}
            component="li"
            data-id="commit-details-row"
            aria-label="Commit details"
            selected={isSelected}
            aria-current={current}
            onClick={() => onSelectFile(COMMIT_DETAILS_PATH)}
            className={`flex items-center gap-2 px-2 text-[length:var(--text-sm)] ${openRowClass(isOpen)}`}
        >
            <FontAwesomeIcon icon={faMessage} aria-hidden="true" className="flex-none text-[length:var(--icon-sm)] text-[var(--color-text-muted)]" />
            <span className="min-w-0 flex-1 truncate font-[var(--weight-medium)]">Commit details</span>
        </ListItemButton>
    );
}

//
// Picks the Tailwind classes that colour a change type's letter with the style guide's status
// colours: success for added, danger for deleted and warning for modified or any other change.
//
export function statusColorClass(status: string): string {
    if (status === "A") {
        return "text-[var(--color-success)]";
    }
    if (status === "D") {
        return "text-[var(--color-danger)]";
    }
    return "text-[var(--color-warning)]";
}

//
// The name of a change type and what it means, as the style guide's file tooltip shows them.
//
export interface IStatusTip {
    // The change type's name, as in "Modified".
    title: string;

    // What the change type means.
    detail: string;
}

//
// Names git's one letter change type and says what it means, for a changed file's tooltip. Any
// letter other than A, D and T is a modification, as the change type's colour treats it.
//
export function statusTip(status: string): IStatusTip {
    if (status === "A") {
        return {
            title: "Added",
            detail: "The file is new.",
        };
    }
    if (status === "D") {
        return {
            title: "Deleted",
            detail: "The file was removed.",
        };
    }
    if (status === "T") {
        return {
            title: "Type changed",
            detail: "The file changed kind, such as to a symbolic link.",
        };
    }
    return {
        title: "Modified",
        detail: "The file's lines changed.",
    };
}

//
// Writes a changed file's line counts for its tooltip: "+9 −2" for the lines the commit added and
// deleted, or "Binary file" for a file git counts no lines of.
//
export function lineCountsText(file: IChangedFile): string {
    if (file.isBinary) {
        return "Binary file";
    }
    return `+${file.linesAdded} −${file.linesDeleted}`;
}

//
// What a changed file's tooltip shows.
//
export interface IFileTipProps {
    // The changed file.
    file: IChangedFile;

    // The pinnable tooltip's pin button, which shows at the end of the first line.
    pinButton: ReactNode;
}

//
// Shows a changed file's tooltip as the style guide's file tooltip lays it out: its change type
// letter in its colour, the change type's name, its line counts and the pin button on the first
// line, what the change type means under it, then its path with a button that copies it.
//
export function FileTip({ file, pinButton }: IFileTipProps): JSX.Element {
    const tip = statusTip(file.status);
    return (
        <span className="flex flex-col gap-1">
            <span className="flex items-center gap-2">
                <span className={`font-[family-name:var(--font-mono)] font-[var(--weight-bold)] ${statusColorClass(file.status)}`}>{file.status}</span>
                <span className="font-[var(--weight-bold)]">{tip.title}</span>
                <span className="flex-1 font-[family-name:var(--font-mono)]">{lineCountsText(file)}</span>
                {pinButton}
            </span>
            <span className="text-[length:var(--text-xs)] font-[var(--weight-normal)] opacity-80">{tip.detail}</span>
            <CopyTip fields={[codeField("Path", file.path)]} action={undefined} />
        </span>
    );
}

//
// What one row of the changed files shows and what it reports.
//
export interface IChangedFileRowProps {
    // The path of the repo the file is in, for the file path menu.
    repoPath: string;

    // The changed file.
    file: IChangedFile;

    // Whether the file is selected, which the row shows on the selected background.
    isSelected: boolean;

    // Whether the file's diff is open, which the row shows with a bar at its left edge.
    isOpen: boolean;

    // Called with the file's path when the user clicks the row.
    onSelectFile(path: string): void;

    // The view the file's row shows: full paths, columns of file name and directory, or a tree.
    view: FileListView;

    // The pieces of tree line the row's indent columns draw, for the row in a tree, or undefined
    // for the row in the full paths and columns views.
    guides: TreeGuide[] | undefined;
}

//
// Shows one changed file as the style guide's file rows do: its icon, its path and its file path
// menu, with its change type and line counts in the pinnable file tooltip on the path. The row is a
// MaterialUI ListItemButton, so a selected file shows the selected background. When the row becomes selected
// it scrolls itself into view, so the highlighted file stays visible as Up and Down move through a
// list longer than the pane.
//
export function ChangedFileRow({ repoPath, file, isSelected, isOpen, onSelectFile, view, guides }: IChangedFileRowProps): JSX.Element {
    const rowRef = useRef<HTMLLIElement>(null);

    useEffect(() => {
        if (isSelected) {
            scrollRowIntoView(rowRef.current, SCROLL_AREA_DATA_ID);
        }
    }, [isSelected]);

    return (
        <ListItemButton
            ref={rowRef}
            component="li"
            data-id={`changed-file-${file.path}`}
            aria-label={file.path}
            selected={isSelected}
            aria-current={isOpen ? "true" : undefined}
            onClick={() => {
                recordPerfMark("commit-details:file-clicked");
                onSelectFile(file.path);
            }}
            className={`flex items-center gap-2 px-2 text-[length:var(--text-sm)] ${openRowClass(isOpen)}`}
            sx={filePathMenuRowStyle}
        >
            {guides && <TreeGuides guides={guides} directory={undefined} />}
            <FileIcon path={file.path} />
            <PinnableTooltip dataId={`changed-file-${file.path}-tip`} enterDelayMs={500} maxWidth="calc(var(--space-8) * 12)" tip={pinButton => <FileTip file={file} pinButton={pinButton} />}>
                <span data-id={`changed-file-${file.path}-path`} className="min-w-0 flex-1 truncate">
                    {view === "tree" && <FileName path={file.path} />}
                    {view === "columns" && <FilePathColumns path={file.path} />}
                    {view === "paths" && <FilePath path={file.path} />}
                </span>
            </PinnableTooltip>
            <FilePathMenu repoPath={repoPath} path={file.path} dataId={`changed-file-menu-${file.path}`} />
        </ListItemButton>
    );
}

//
// Scrolls the scrolling area with the data-id that holds the row up or down by the least amount
// that shows the whole row, so the highlighted file stays inside the pane's visible part, in the
// commit details pane and in the changes pane's lists. It sets the area's scrollTop, which moves
// only that area, so the page's own smooth sideways scroll that brings a newly opened pane into
// view runs to its end. It scrolls at once, so the list keeps up with each press of Up, Down, Page
// Up or Page Down. It returns at once when React has yet to draw the row or the row is drawn
// outside the scrolling area, because then there is no area for it to move.
//
export function scrollRowIntoView(row: HTMLElement | null, areaDataId: string): void {
    if (!row) {
        return;
    }
    const area = row.closest<HTMLElement>(`[data-id="${areaDataId}"]`);
    if (!area) {
        return;
    }
    area.scrollTop = scrollTopShowingRow(area.scrollTop, row.getBoundingClientRect(), area.getBoundingClientRect());
}

//
// Where an element's top and bottom edges are, in pixels from the top of the window.
//
export interface IVerticalEdges {
    // The distance of the element's top edge from the window's top.
    top: number;

    // The distance of the element's bottom edge from the window's top.
    bottom: number;
}

//
// Works out the scrollTop that shows the whole row in the scrolling area, moving it from the
// current scrollTop by the least amount: up by as much as the row sits above the area, or down by
// as much as it sits below. A row already in view leaves scrollTop as it is.
//
export function scrollTopShowingRow(scrollTop: number, row: IVerticalEdges, area: IVerticalEdges): number {
    if (row.top < area.top) {
        return scrollTop - (area.top - row.top);
    }
    if (area.bottom < row.bottom) {
        return scrollTop + (row.bottom - area.bottom);
    }
    return scrollTop;
}

//
// Returns the commit's changed files, or none while the commit is read or after it could not be
// read, so the search box counts the files the pane lists.
//
export function commitChangedFiles(details: ICommitDetails | undefined): IChangedFile[] {
    if (!details) {
        return [];
    }
    return details.changedFiles;
}
