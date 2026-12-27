//
// The commit pane: the repo explorer's column to the right of the repo details pane, a card headed
// "Commits" and, when a branch opened it, "Commits <branch name>", that holds the commit list, with
// the search button, the options button that shows or hides branches and columns and a button that
// closes it.
// The branch pane is the same pane with the same header and controls. It never shrinks, so the
// panes that open to its right never hide or cut it off.
//

import { JSX } from "react";
import { ISearchMode, SearchBox, SearchButton } from "../../../components/search-box";
import { IBranchVisibility } from "../../../lib/branch-visibility";
import { ICommit } from "../../../lib/commits";
import { IDateFormatOptions } from "../../../lib/date-format";
import { paneWidthStyle } from "../../../lib/pane-widths";
import { isSearchApplied } from "../../../lib/search";
import { commitTableColumns, ITableColumnChoices } from "../../../lib/table-columns";
import { activePaneClass } from "./active-pane-style";
import { CollapsedStrip } from "./collapse";
import { CommitList } from "./commit-list";
import { CommitListOptions } from "./commit-list-options";
import { CloseButton, collapseHandler, MaximiseButton, PaneHeader } from "./pane-header";
import { paneWidthClass } from "./pane-width";

//
// What the commit pane shows and what it reports.
//
export interface ICommitPaneProps {
    // The branch whose commits the pane lists when a branch opened it, or undefined when the
    // Commits link did, which titles the pane "Commits" and, for a branch, "Commits <branch>".
    branch: string | undefined;

    // The commits read so far, newest first, and while a search is applied only those it matches.
    commits: ICommit[];

    // The search mode of the commits, which the search button and Ctrl+F start.
    search: ISearchMode;

    // How many commits have been read so far, which the search box counts the matches out of.
    readCount: number;

    // Whether a page of commits is being read.
    isLoading: boolean;

    // Why the last page of commits could not be read, or undefined.
    error: string | undefined;

    // Whether the last page of commits has been read.
    hasReadLastPage: boolean;

    // The hash of the selected commit, which the list shows as selected, or undefined.
    selectedHash: string | undefined;

    // The hash of the commit whose details are open, which the list marks as open, or undefined.
    openHash: string | undefined;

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

    // The locale and time zone each commit's date is shown in.
    dateFormat: IDateFormatOptions;

    // Called with the hash of the commit the user clicks.
    onSelectCommit(hash: string): void;

    // Called when the list has scrolled near the last commit read, so the next page is read.
    onNearEnd(): void;

    // Called when the user closes the pane.
    onClose(): void;

    // The width its resize handle set, in pixels, or undefined for its usual width.
    width: number | undefined;

    // The full ref names of the branches the options drop-down lists, or undefined while they are
    // read.
    branchRefNames: string[] | undefined;

    // Why the branches could not be read for the options drop-down, or undefined.
    branchRefsError: string | undefined;

    // Which branches the commit list shows and which row the options drop-down has selected.
    branchVisibility: IBranchVisibility;

    // Called when the options drop-down opens, so the branches are read afresh.
    onOpenOptions(): void;

    // Called with the visibility the options drop-down changed it to.
    onChangeBranchVisibility(visibility: IBranchVisibility): void;

    // What the commit list's columns are set to: which show and how wide each was dragged.
    choices: ITableColumnChoices;

    // Called when a column's switch in the options drop-down is flipped, with the column's id and
    // whether it shows.
    onChangeColumn(columnId: string, shown: boolean): void;

    // Called with a column's id and its new width after a drag or a key press on the column's
    // resize handle in the header row.
    onResizeColumn(columnId: string, widthPx: number): void;

    // Called when the user clicks "Reset columns" in the options drop-down.
    onResetColumns(): void;
}

//
// Names the pane for assistive technology and its collapsed strip: "Commits" when the Commits
// link opened it, or "Commits <branch>" when a branch did.
//
export function commitPaneLabel(branch: string | undefined): string {
    if (branch === undefined) {
        return "Commits";
    }
    return `Commits ${branch}`;
}

//
// Builds the pane's title: "Commits" when the Commits link opened it, or "Commits" and, when a
// branch did, the branch's name in the font, size, weight and colour the commit details pane shows
// a commit's hash in, so the two titles read alike.
//
export function commitPaneTitle(branch: string | undefined): JSX.Element {
    if (branch === undefined) {
        return <>Commits</>;
    }
    return (
        <span className="flex items-baseline gap-2">
            Commits <code className="font-[family-name:var(--font-mono)] text-[length:var(--text-sm)] font-[var(--weight-normal)] text-[var(--color-text-muted)]">{branch}</code>
        </span>
    );
}

//
// Shows the commit list in a rounded card 850 pixels wide, or the width of the page's visible area
// when that is narrower, so the card is never cut off, as tall as the page leaves room for, as the
// style guide's commit explorer shows it. Once its resize handle sets a width, the card takes that
// width. The list scrolls inside the card below its header when it is taller than the card. While
// the pane is maximised the card fills the repo explorer instead. The card's border is in the style
// guide's active pane colour while the pane is active. The header's buttons start search mode, open
// the options, which show or hide branches, maximise the pane and restore it, and close it, in the
// commit pane and the branch pane alike. While search mode is on the search box shows under the
// header. While it is collapsed it draws the strip with its title down it in its place.
//
export function CommitPane({ branch, commits, search, readCount, isLoading, error, hasReadLastPage, selectedHash, openHash, isActive, isMaximised, onToggleMaximise, isCollapsed, onToggleCollapse, dateFormat, onSelectCommit, onNearEnd, onClose, width, branchRefNames, branchRefsError, branchVisibility, onOpenOptions, onChangeBranchVisibility, choices, onChangeColumn, onResizeColumn, onResetColumns }: ICommitPaneProps): JSX.Element {
    const label = commitPaneLabel(branch);
    if (isCollapsed) {
        return <CollapsedStrip paneLabel={label} title={label} paneDataId="commit-pane" isActive={isActive} onRestore={onToggleCollapse} />;
    }
    return (
        <section data-id="commit-pane" aria-label={label} style={paneWidthStyle(width)} className={`flex ${paneWidthClass("w-[min(850px,calc(100cqw-var(--space-6)*2))]", isMaximised)} flex-col overflow-hidden rounded-[var(--radius-lg)] border bg-[var(--color-panel)] transition-[border-color,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-standard)] ${activePaneClass(isActive)}`}>
            <PaneHeader title={commitPaneTitle(branch)} titleDataId="commit-pane-heading" collapseDataId="commit-pane-collapse" onCollapse={collapseHandler(isMaximised, onToggleCollapse)} action={(
                <>
                    <SearchButton search={search} what="the commits" dataId="commit-pane-search" />
                    <CommitListOptions refNames={branchRefNames} error={branchRefsError} visibility={branchVisibility} columns={commitTableColumns} choices={choices} onOpen={onOpenOptions} onChangeVisibility={onChangeBranchVisibility} onChangeColumn={onChangeColumn} onResetColumns={onResetColumns} />
                    <MaximiseButton isMaximised={isMaximised} dataId="commit-pane-maximise" onToggleMaximise={onToggleMaximise} />
                    <CloseButton paneLabel={label} dataId="commit-pane-close" onClose={onClose} />
                </>
            )} />
            <SearchBox search={search} what="the commits" dataId="commit-search" matchCount={commits.length} totalCount={readCount} />
            <CommitList commits={commits} isSearching={isSearchApplied(search.query)} isLoading={isLoading} error={error} hasReadLastPage={hasReadLastPage} selectedHash={selectedHash} openHash={openHash} dateFormat={dateFormat} choices={choices} onResizeColumn={onResizeColumn} onSelectCommit={onSelectCommit} onNearEnd={onNearEnd} />
        </section>
    );
}
