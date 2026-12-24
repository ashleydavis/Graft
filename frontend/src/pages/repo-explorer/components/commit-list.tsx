//
// The commit list: the commit pane's scrolling list of commits, one row each, under a header row
// naming the columns, with grey placeholder rows under them while the next page loads, an error row
// when it could not be read, a row once every commit has been read and a row when a search matches
// no commit, and the match function the commit pane's search uses.
//

import { List, ListItemButton, Skeleton } from "@mui/material";
import { Rect, useVirtualizer, VirtualItem } from "@tanstack/react-virtual";
import { JSX, useEffect, useRef } from "react";
import { codeField, CopyTip, ICopyField, multilineField, PinnableTooltip, textField } from "../../../components/tooltip";
import { isNearEnd } from "../../../lib/commit-pages";
import { ICommitColumns } from "../../../lib/commit-columns";
import { recordPerfMark } from "../../../lib/perf-marks";
import { ICommit } from "../../../lib/commits";
import { formatDate, formatDateTime, formatIsoDate, IDateFormatOptions } from "../../../lib/date-format";
import { matchesSearch } from "../../../lib/search";
import { refBadge, RefBadges } from "./ref-badges";

//
// What the commit list shows: the commits read so far, whether the next page is being read and
// why the last page could not be read, and what it reports.
//
export interface ICommitListProps {
    // The commits read so far, newest first, and while a search is applied only those it matches.
    commits: ICommit[];

    // Whether a search is applied, so the list shows the no matches row in place of the end of list
    // row.
    isSearching: boolean;

    // Whether a page of commits is being read, which the placeholder rows under the commits show.
    isLoading: boolean;

    // Why the last page of commits could not be read, which the error row under the commits
    // shows, or undefined.
    error: string | undefined;

    // Whether the last page of commits has been read, so the list holds every commit and the end
    // of list row under them shows.
    hasReadLastPage: boolean;

    // The hash of the selected commit, which the list shows as selected and scrolls into view, or
    // undefined.
    selectedHash: string | undefined;

    // The hash of the commit whose details are open, whose row the list marks with a bar at its
    // left edge and a bold title, or undefined.
    openHash: string | undefined;

    // The locale and time zone each commit's date is shown in.
    dateFormat: IDateFormatOptions;

    // Which columns of the commit list show, as the options drop-down's column switches set them.
    // The title always shows and takes the room a hidden column leaves.
    columns: ICommitColumns;

    // Called with the hash of the commit the user clicks.
    onSelectCommit(hash: string): void;

    // Called when the last row drawn is near the last commit read, so the next page is read.
    onNearEnd(): void;
}

//
// The height of a commit row in pixels: --space-8 (32px) plus --space-1 (4px), the height the row's
// own classes give it, so the virtual list places each row where the one above it ends.
//
export const COMMIT_ROW_HEIGHT_PX = 36;

//
// The room above the first row and below the last, in pixels: --space-2, the padding the style
// guide's lists have.
//
export const COMMIT_LIST_PADDING_PX = 8;

//
// How many rows the virtual list draws beyond each edge of the visible ones, so a quick scroll or a
// key press shows rows that are already drawn.
//
export const COMMIT_ROW_OVERSCAN_COUNT = 5;

//
// How many placeholder rows show under the commits while a later page is read: enough to show that
// more commits are on the way, as the style guide's loading placeholder does with its rows.
//
export const LATER_PAGE_PLACEHOLDER_ROW_COUNT = 3;

//
// The widths of the title's placeholder in successive placeholder rows, in percent of the title's
// room, taken from the style guide's loading placeholder so the rows look like titles of different
// lengths.
//
export const PLACEHOLDER_TITLE_WIDTHS_PERCENT = [80, 65, 72];

//
// Works out how many placeholder rows to show while a page is read: enough to fill the visible
// part of the list, which is viewHeightPx tall, before the first page arrives, and
// LATER_PAGE_PLACEHOLDER_ROW_COUNT under the commits while a later page is read. Before the list's
// height is measured it shows LATER_PAGE_PLACEHOLDER_ROW_COUNT rows, so a placeholder shows from the
// first paint.
//
export function placeholderRowCount(commitCount: number, viewHeightPx: number): number {
    if (commitCount > 0) {
        return LATER_PAGE_PLACEHOLDER_ROW_COUNT;
    }
    return Math.max(LATER_PAGE_PLACEHOLDER_ROW_COUNT, Math.ceil(viewHeightPx / COMMIT_ROW_HEIGHT_PX));
}

//
// Reads the height in pixels of the list's scrolling area from the size the virtual list measured,
// so placeholderRowCount can fill it, or 0 while the virtual list has measured no size.
//
export function scrollAreaHeightPx(scrollRect: Rect | null): number {
    if (!scrollRect) {
        return 0;
    }
    return scrollRect.height;
}

//
// Picks the width of the title's placeholder in the placeholder row at the index, cycling through
// PLACEHOLDER_TITLE_WIDTHS_PERCENT.
//
export function placeholderTitleWidth(rowIndex: number): string {
    return `${PLACEHOLDER_TITLE_WIDTHS_PERCENT[rowIndex % PLACEHOLDER_TITLE_WIDTHS_PERCENT.length]}%`;
}

//
// The Tailwind classes of the bar a row draws at its left edge while what it stands for is open in
// the pane to its right, in the colour of a selection, as the style guide marks an open row.
//
export const openRowClasses = "shadow-[inset_2px_0_0_var(--color-select-item)]";

//
// Picks the Tailwind classes of a row's left edge: the open bar for an open row and no shadow for
// any other, so the commit list and the changed files mark the open row the same way.
//
export function openRowClass(isOpen: boolean): string {
    if (isOpen) {
        return openRowClasses;
    }
    return "shadow-none";
}

//
// The Tailwind classes of the hash column, which the header row's "Hash" and each row's short hash
// share: seven characters of the monospace font wide, so the header's name starts where the hashes
// do.
//
export const hashColumnClasses = "w-[7ch] flex-none font-[family-name:var(--font-mono)] text-[length:var(--text-sm)]";

//
// Picks the Tailwind class of the commit title's weight: bold for the open commit, normal for the
// rest.
//
export function titleWeightClass(isOpen: boolean): string {
    if (isOpen) {
        return "font-[var(--weight-bold)]";
    }
    return "font-[var(--weight-normal)]";
}

//
// The end of list row: its data-id and its text.
//
export interface IListEndRow {
    // The row's data-id.
    dataId: string;

    // The row's text.
    text: string;
}

//
// Picks the row the commit list shows under the commits once every commit has been read: "There
// are no commits." for a repo with none and "That is every commit." for any other, as the style
// guide's commit pane shows them. It is undefined while a page is being read, after a read failed
// and before the last page has been read, so the row never shows while more commits may come.
// While a search is applied it is "No commits read so far match the search." when no commit
// matches, as the style guide's commit pane shows it, and undefined otherwise, because the end of
// list row is for the whole list of commits.
//
export function listEndRow(commitCount: number, isSearching: boolean, isLoading: boolean, error: string | undefined, hasReadLastPage: boolean): IListEndRow | undefined {
    if (isSearching) {
        if (commitCount === 0) {
            return {
                dataId: "commits-no-matches",
                text: "No commits read so far match the search.",
            };
        }
        return undefined;
    }
    if (isLoading) {
        return undefined;
    }
    if (error !== undefined) {
        return undefined;
    }
    if (!hasReadLastPage) {
        return undefined;
    }
    if (commitCount === 0) {
        return {
            dataId: "commits-none",
            text: "There are no commits.",
        };
    }
    return {
        dataId: "commits-end",
        text: "That is every commit.",
    };
}

//
// Lists the commits in a virtual list built with TanStack Virtual, which draws only the rows in
// view and a few either side, so a repo with any number of commits scrolls smoothly. Each row shows
// the commit's title and, as the columns prop shows them, its refs, author, date and short hash.
// The title always shows and takes the room a hidden column leaves. Each row is a MaterialUI
// ListItemButton,
// so the selected commit shows the selected background, and the open commit's row has a bar at its
// left edge and a bold title, as in the style guide's commit list. The refs keep a narrow column of
// their own after the title, which shows only the badges that fit, so the title always keeps its
// room and the author, date and hash line up from row to row. As in the style guide's commit list,
// the title, author, date and short hash each show a pinnable tooltip of fields to copy. The
// title's holds the title and description. The author's holds the name and email. The date's holds
// the long date and the ISO 8601 date. The short hash's holds the full and short hash. Clicking a
// commit calls onSelectCommit with its hash. While a page is read it shows grey placeholder rows
// under the commits, built from MaterialUI's Skeleton as the style guide's loading placeholder is,
// each the height of a commit row with grey blocks where the title and the columns that show,
// author, date and hash, go.
// Before the first page they fill the visible part of the list. The list is marked busy for
// assistive technology while a page is read, and the placeholder rows are hidden from it. It shows
// an error row when a page could not be read, and once the last page has been read it shows the end
// of list row that listEndRow picks, in muted text as in the style guide. When the last row drawn
// comes near the last commit read it calls onNearEnd, so the next page is read as the user scrolls.
// When the selected commit changes, it scrolls the least amount that brings the commit's row into
// view, so the selected row stays in sight as the arrow keys move it. Above the scrolling area a
// header row names the columns that show, Message always and Author, Date and Hash while their
// columns do, each lined up with its column in
// the rows and styled as the style guide's table header, so it stays in view as the list scrolls.
// Over the badges' column, while it shows, it leaves a blank space of the same width. In test mode
// it records the performance marks the performance tests time: commit-list:rows-shown when its
// first rows are on the page, commit-list:page-loaded each time a page of commits is added,
// commit-list:all-loaded once the last page has been read and drawn, and
// commit-list:selection-shown once the selected commit's row is drawn. Clicking a row records
// commit-list:commit-clicked.
//
export function CommitList({ commits, isSearching, isLoading, error, hasReadLastPage, selectedHash, openHash, dateFormat, columns, onSelectCommit, onNearEnd }: ICommitListProps): JSX.Element {
    const scrollRef = useRef<HTMLDivElement>(null);
    const virtualizer = useVirtualizer({
        count: commits.length,
        getScrollElement: () => scrollRef.current,
        estimateSize: () => COMMIT_ROW_HEIGHT_PX,
        getItemKey: index => commits[index].hash,
        overscan: COMMIT_ROW_OVERSCAN_COUNT,
        paddingStart: COMMIT_LIST_PADDING_PX,
        paddingEnd: COMMIT_LIST_PADDING_PX,
        useFlushSync: false,
    });
    const rows = virtualizer.getVirtualItems();
    const lastDrawnIndex = lastRowIndex(rows);
    const endRow = listEndRow(commits.length, isSearching, isLoading, error, hasReadLastPage);
    const hasRows = 0 < rows.length;

    useEffect(() => {
        if (hasRows) {
            recordPerfMark("commit-list:rows-shown");
        }
    }, [hasRows]);

    //
    // Records the performance mark commit-list:page-loaded each time a page of commits is added to
    // the list, so the performance tests can time how long a set number of pages take to load on
    // the large repo, whose 100,000 commits take far too many pages to load all of them.
    //
    useEffect(() => {
        if (commits.length > 0) {
            recordPerfMark("commit-list:page-loaded");
        }
    }, [commits.length]);

    //
    // Records the performance mark commit-list:all-loaded once the last page of commits has been
    // read and drawn, so the performance tests can time how long the whole list takes to load.
    //
    useEffect(() => {
        if (hasReadLastPage && !isLoading && error === undefined && commits.length > 0) {
            recordPerfMark("commit-list:all-loaded");
        }
    }, [hasReadLastPage, isLoading, error, commits.length]);

    useEffect(() => {
        if (lastDrawnIndex === undefined) {
            return;
        }
        if (isNearEnd(lastDrawnIndex, commits.length)) {
            onNearEnd();
        }
    }, [lastDrawnIndex, commits.length, isLoading, error]);

    //
    // Scrolls the selected commit's row into view, and records the performance mark
    // commit-list:selection-shown once the selected row is drawn, so the performance tests can
    // time how long a key press takes to show on the screen.
    //
    useEffect(() => {
        const selectedIndex = commits.findIndex(commit => commit.hash === selectedHash);
        if (selectedIndex < 0) {
            return;
        }
        virtualizer.scrollToIndex(selectedIndex, {
            align: "auto",
            behavior: "auto",
        });
        recordPerfMark("commit-list:selection-shown");
    }, [selectedHash]);

    return (
        <>
            <div data-id="commit-list-header" className="flex flex-none items-center gap-3 border-b border-[var(--color-border)] px-3 py-[var(--space-1)] text-[length:var(--text-sm)] leading-[var(--leading-normal)] font-[var(--weight-medium)] text-[var(--color-text-muted)] [scrollbar-gutter:stable] overflow-y-hidden">
                <span data-id="commit-list-header-message" className="min-w-0 flex-1 truncate">Message</span>
                {columns.badges && <span className="w-[calc(var(--space-8)*5)] flex-none" />}
                {columns.author && <span data-id="commit-list-header-author" className="w-[80px] flex-none truncate">Author</span>}
                {columns.date && <span data-id="commit-list-header-date" className="w-[52px] flex-none text-right">Date</span>}
                {columns.hash && <span data-id="commit-list-header-hash" className={hashColumnClasses}>
                    <span className="font-[family-name:var(--font-sans)]">Hash</span>
                </span>}
            </div>
            <div ref={scrollRef} data-id="commit-list-scroll" className="min-h-0 flex-1 overflow-auto [scrollbar-gutter:stable]">
                <List data-id="commit-list" aria-busy={isLoading} disablePadding={true} className="relative w-full" style={{
                    height: `${virtualizer.getTotalSize()}px`,
                }}>
                    {rows.map(row => {
                        const commit = commits[row.index];
                        const isOpen = commit.hash === openHash;
                        return (
                            <ListItemButton
                                key={row.key}
                                component="li"
                                data-id={`commit-${commit.hash}`}
                                selected={commit.hash === selectedHash}
                                aria-current={isOpen ? "true" : undefined}
                                onClick={() => {
                                    recordPerfMark("commit-list:commit-clicked");
                                    onSelectCommit(commit.hash);
                                }}
                                className={`absolute left-0 top-0 flex h-[calc(var(--space-8)+var(--space-1))] w-full items-center gap-3 rounded-none px-3 py-0 ${openRowClass(isOpen)}`}
                                style={{
                                    transform: `translateY(${row.start}px)`,
                                }}
                            >
                                <PinnableTooltip dataId={`commit-title-${commit.hash}-tip`} enterDelayMs={500} maxWidth="calc(var(--space-8) * 16)" tip={pinButton => <CopyTip fields={titleFields(commit)} action={pinButton} />}>
                                    <span data-id={`commit-title-${commit.hash}`} className={`min-w-0 flex-1 truncate text-[var(--color-text)] ${titleWeightClass(isOpen)}`}>{commit.title}</span>
                                </PinnableTooltip>
                                {columns.badges && <RefBadges hash={commit.hash} refs={commit.refs} />}
                                {columns.author && <PinnableTooltip dataId={`commit-author-${commit.hash}-tip`} enterDelayMs={400} maxWidth="calc(var(--space-8) * 12)" tip={pinButton => <CopyTip fields={[textField("Author", commit.authorName), codeField("Email", commit.authorEmail)]} action={pinButton} />}>
                                    <span className="w-[80px] flex-none truncate text-[length:var(--text-sm)] text-[var(--color-text-muted)]">{commit.authorName}</span>
                                </PinnableTooltip>}
                                {columns.date && <PinnableTooltip dataId={`commit-date-${commit.hash}-tip`} enterDelayMs={400} maxWidth="calc(var(--space-8) * 12)" tip={pinButton => <CopyTip fields={[textField("Written", formatDateTime(commit.authorDate, dateFormat)), codeField("ISO 8601", formatIsoDate(commit.authorDate, dateFormat))]} action={pinButton} />}>
                                    <span className="w-[52px] flex-none text-right text-[length:var(--text-sm)] text-[var(--color-text-muted)]">{formatDate(commit.authorDate, dateFormat)}</span>
                                </PinnableTooltip>}
                                {columns.hash && <PinnableTooltip dataId={`commit-hash-${commit.hash}-tip`} enterDelayMs={400} maxWidth="calc(var(--space-8) * 16)" tip={pinButton => <CopyTip fields={[codeField("Commit hash", commit.hash), codeField("Short hash", commit.hash.slice(0, 7))]} action={pinButton} />}>
                                    <code data-id={`commit-hash-${commit.hash}`} className={`${hashColumnClasses} text-[var(--color-text-muted)]`}>{commit.hash.slice(0, 7)}</code>
                                </PinnableTooltip>}
                            </ListItemButton>
                        );
                    })}
                </List>
                {isLoading && (
                    <div data-id="commits-placeholder" aria-hidden="true">
                        {Array.from({
                            length: placeholderRowCount(commits.length, scrollAreaHeightPx(virtualizer.scrollRect)),
                        }, (unusedValue, rowIndex) => (
                            <div key={rowIndex} data-id="commits-placeholder-row" className="flex h-[calc(var(--space-8)+var(--space-1))] w-full items-center gap-3 px-3">
                                <span className="min-w-0 flex-1">
                                    <Skeleton variant="text" width={placeholderTitleWidth(rowIndex)} />
                                </span>
                                {columns.badges && <span className="w-[calc(var(--space-8)*5)] flex-none" />}
                                {columns.author && <Skeleton variant="text" className="w-[80px] flex-none text-[length:var(--text-sm)]" />}
                                {columns.date && <Skeleton variant="text" className="w-[52px] flex-none text-[length:var(--text-sm)]" />}
                                {columns.hash && <Skeleton variant="text" className="w-[7ch] flex-none font-[family-name:var(--font-mono)] text-[length:var(--text-sm)]" />}
                            </div>
                        ))}
                    </div>
                )}
                {error !== undefined && (
                    <p data-id="commits-error" className="m-3 rounded-[var(--radius-md)] bg-[var(--color-danger-subtle)] px-3 py-2 text-[var(--color-text)]">{error}</p>
                )}
                {endRow !== undefined && (
                    <p data-id={endRow.dataId} aria-live="polite" className="m-0 min-h-[var(--space-8)] px-[var(--space-4)] py-[var(--space-2)] text-[length:var(--text-sm)] text-[var(--color-text-muted)]">{endRow.text}</p>
                )}
            </div>
        </>
    );
}

//
// Lists the fields of a commit title's tooltip: the title and then, when the message has more than
// a title, the description with its line breaks kept.
//
export function titleFields(commit: ICommit): ICopyField[] {
    if (commit.description === "") {
        return [textField("Title", commit.title)];
    }
    return [textField("Title", commit.title), multilineField("Description", commit.description)];
}

//
// Picks the index of the last row the virtual list draws, or undefined when it draws none, so the
// commit list can tell when the user has scrolled near the last commit read.
//
export function lastRowIndex(rows: VirtualItem[]): number | undefined {
    if (rows.length === 0) {
        return undefined;
    }
    return rows[rows.length - 1].index;
}

//
// Picks the commits a search for `query` keeps, in their order: those whose title, ref names as
// their badges show them, author's name, date as the list shows it in `dateFormat` or short hash
// holds the query, ignoring case. These are the texts each row of the list shows, so a search finds
// what the user sees. An empty query keeps every commit.
//
export function matchingCommits(commits: ICommit[], query: string, dateFormat: IDateFormatOptions): ICommit[] {
    return commits.filter(commit => {
        const texts = [commit.title, ...commit.refs.map(gitRef => refBadge(gitRef).name), commit.authorName, formatDate(commit.authorDate, dateFormat), commit.hash.slice(0, 7)];
        return texts.some(text => matchesSearch(text, query));
    });
}
