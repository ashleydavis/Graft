//
// The "Commit details" pane: the column that opens to the right of the commit details pane, in the
// place a file's diff opens, when its "Commit details" row is opened, with the commit's full
// message, the branches and tags pointing at it, author, committer, dates, hash and parents.
//

import { Fragment, JSX, ReactNode } from "react";
import { CopyButton } from "../../../components/copy-button";
import { codeField, CopyTip, FullTextTooltip, PinnableTooltip } from "../../../components/tooltip";
import { ICommit } from "../../../lib/commits";
import { formatDateTime, IDateFormatOptions } from "../../../lib/date-format";
import { activePaneClass } from "./active-pane-style";
import { CollapsedStrip } from "./collapse";
import { fileCardWidthClass } from "./file-pane";
import { CloseButton, collapseHandler, MaximiseButton, PaneHeader } from "./pane-header";
import { RefBadge } from "./ref-badges";


//
// What the "Commit details" pane is given and what it reports.
//
export interface ICommitInfoPaneProps {
    // The commit to show, as the commit details pane read it.
    commit: ICommit;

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

    // The locale and time zone the commit's dates are shown in.
    dateFormat: IDateFormatOptions;

    // Called when the user closes the pane.
    onClose(): void;
}

//
// Shows the commit in a rounded card headed "Commit details", with a button that maximises the
// pane and restores it and a button that closes the pane, as the style guide's full commit details
// pane lays it out: the commit's title in bold, its description muted under it when the message
// has more than a title, then its facts in a column of labels and a column of values: the branches
// and tags pointing at it when there are any, who wrote it and when, who made it and when (one
// "Author" row when they are the same person at the same time), its hash and its parents. The
// title, the description and the full hash each have a copy button at their right, as in the style
// guide.
// The card is as wide as the file pane's card, whose place it takes. Its border is in the style
// guide's active pane colour while the pane is active. The page's AnimatedPane column animates it
// as it opens and closes. While it is collapsed it draws the strip with "Commit details" down it
// in its place.
//
export function CommitInfoPane({ commit, isActive, isMaximised, onToggleMaximise, isCollapsed, onToggleCollapse, dateFormat, onClose }: ICommitInfoPaneProps): JSX.Element {
    if (isCollapsed) {
        return <CollapsedStrip paneLabel="Full commit details" title="Commit details" paneDataId="commit-info-pane" isActive={isActive} onRestore={onToggleCollapse} />;
    }
    return (
        <section data-id="commit-info-pane" aria-label="Full commit details" className={`flex ${fileCardWidthClass(isMaximised)} flex-col overflow-hidden rounded-[var(--radius-lg)] border bg-[var(--color-panel)] transition-[border-color,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-standard)] ${activePaneClass(isActive)}`}>
            <PaneHeader title="Commit details" titleDataId="commit-info-heading" collapseDataId="commit-info-pane-collapse" onCollapse={collapseHandler(isMaximised, onToggleCollapse)} action={(
                <>
                    <MaximiseButton isMaximised={isMaximised} dataId="commit-info-maximise" onToggleMaximise={onToggleMaximise} />
                    <CloseButton paneLabel="Full commit details" dataId="commit-info-close" onClose={onClose} />
                </>
            )} />
            <div className="min-h-0 flex-1 overflow-auto">
                <div className="flex flex-col gap-4 p-4">
                    <div className="flex flex-col gap-2">
                        <div className="flex items-start gap-2">
                            <h3 data-id="commit-details-title" className="min-w-0 flex-1 text-[length:var(--text-lg)] font-[var(--weight-bold)] leading-[var(--leading-tight)] text-[var(--color-text)]">{commit.title}</h3>
                            <CopyButton dataId="commit-details-copy-summary" text={commit.title} label="Copy summary" placement="bottom" />
                        </div>
                        {commit.description !== "" && (
                            <div className="flex items-start gap-2">
                                <p data-id="commit-details-description" className="min-w-0 flex-1 whitespace-pre-wrap text-[length:var(--text-sm)] text-[var(--color-text-muted)]">{commit.description}</p>
                                <CopyButton dataId="commit-details-copy-description" text={commit.description} label="Copy description" placement="bottom" />
                            </div>
                        )}
                    </div>
                    <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-2">
                        <RefsFact refs={commit.refs} />
                        <AuthorshipFacts commit={commit} dateFormat={dateFormat} />
                        <Fact label="Hash" dataId="commit-details-hash">
                            <span className="flex items-center gap-2">
                                <code className="min-w-0 truncate font-[family-name:var(--font-mono)]">{commit.hash}</code>
                                <CopyButton dataId="commit-details-copy-hash" text={commit.hash} label="Copy hash" placement="bottom" />
                            </span>
                        </Fact>
                        <Fact label={parentsLabel(commit.parentHashes)} dataId="commit-details-parents">
                            <Parents parentHashes={commit.parentHashes} />
                        </Fact>
                    </dl>
                </div>
            </div>
        </section>
    );
}

//
// What the author and committer facts show.
//
export interface IAuthorshipFactsProps {
    // The commit whose author and committer are shown.
    commit: ICommit;

    // The locale and time zone the commit's dates are shown in.
    dateFormat: IDateFormatOptions;
}

//
// Shows who wrote the commit and when and who made it and when. When they are the same person at
// the same time it shows one "Author" row, as the style guide's commit details do, because a
// second row would repeat the first. Otherwise it shows an "Authored" row and a "Committed" row.
//
export function AuthorshipFacts({ commit, dateFormat }: IAuthorshipFactsProps): JSX.Element {
    if (isCommittedByAuthor(commit)) {
        return (
            <Fact label="Author" dataId="commit-details-author">
                <PersonAndDate name={commit.authorName} email={commit.authorEmail} date={formatDateTime(commit.authorDate, dateFormat)} dataId="commit-details-author-name" />
            </Fact>
        );
    }
    return (
        <>
            <Fact label="Authored" dataId="commit-details-author">
                <PersonAndDate name={commit.authorName} email={commit.authorEmail} date={formatDateTime(commit.authorDate, dateFormat)} dataId="commit-details-author-name" />
            </Fact>
            <Fact label="Committed" dataId="commit-details-committer">
                <PersonAndDate name={commit.committerName} email={commit.committerEmail} date={formatDateTime(commit.committerDate, dateFormat)} dataId="commit-details-committer-name" />
            </Fact>
        </>
    );
}

//
// Checks whether the commit's committer is its author at the same date and time: the same name,
// the same email and the same moment. AuthorshipFacts uses it to show one "Author" row in
// place of the "Authored" and "Committed" rows.
//
export function isCommittedByAuthor(commit: ICommit): boolean {
    if (commit.authorName !== commit.committerName) {
        return false;
    }
    if (commit.authorEmail !== commit.committerEmail) {
        return false;
    }
    return commit.authorDate.getTime() === commit.committerDate.getTime();
}

//
// What one of the commit's facts shows.
//
export interface IFactProps {
    // The fact's label, as in "Hash".
    label: string;

    // The data-id of the fact's value, so a smoke test can read it. The label's data-id is this
    // with "-label" after it.
    dataId: string;

    // The fact's value.
    children: ReactNode;
}

//
// Shows one labelled fact of the commit: the label small and muted in the column of labels, the
// value beside it, as the style guide's commit details do.
//
export function Fact({ label, dataId, children }: IFactProps): JSX.Element {
    return (
        <>
            <dt data-id={`${dataId}-label`} className="text-[length:var(--text-sm)] text-[var(--color-text-muted)]">{label}</dt>
            <dd data-id={dataId} className="min-w-0 text-[length:var(--text-sm)] text-[var(--color-text)]">{children}</dd>
        </>
    );
}

//
// Picks the refs that are branches and tags from a commit's refs as git log's %D names them, in
// git's order, so the Refs fact can draw a badge for each. It drops a detached "HEAD", which names
// the checked-out commit rather than a branch.
//
export function shownRefs(refs: string[]): string[] {
    return refs.filter(gitRef => gitRef !== "HEAD");
}

//
// Picks the label of the Refs fact: "Ref" for one ref and "Refs" for several, counting every badge
// the row draws, branches and tags alike.
//
export function refsLabel(refs: string[]): string {
    if (refs.length === 1) {
        return "Ref";
    }
    return "Refs";
}

//
// What the Refs fact shows.
//
export interface IRefsFactProps {
    // The commit's refs as git log's %D names them, in git's order.
    refs: string[];
}

//
// Shows the branches and tags pointing at the commit as the first of its facts, labelled "Ref" or
// "Refs", each as the commit list draws its badge, a tag named without "tag: " and with the tag
// icon, wrapping onto more lines when they do not fit, as the style guide's commit details do. It
// returns undefined when no ref points at the commit, so the facts then start with "Authored".
//
export function RefsFact({ refs }: IRefsFactProps): JSX.Element | undefined {
    const refsToShow = shownRefs(refs);
    if (refsToShow.length === 0) {
        return undefined;
    }
    return (
        <Fact label={refsLabel(refsToShow)} dataId="commit-details-refs">
            <span className="flex flex-wrap gap-[var(--space-1)]">
                {refsToShow.map(gitRef => <RefBadge key={gitRef} gitRef={gitRef} />)}
            </span>
        </Fact>
    );
}

//
// What a person and date fact shows.
//
export interface IPersonAndDateProps {
    // The person's name.
    name: string;

    // The person's email address.
    email: string;

    // When they acted, already formatted.
    date: string;

    // The data-id of the name line, whose full text tooltip's data-id is this with "-tip" after
    // it, so a test can find them.
    dataId: string;
}

//
// Shows a person and when they acted: the name, the email address muted after it and the date
// muted on the line below, as the style guide's commit details do. The name line is cut short in a
// narrow pane, so its full text shows in a tooltip.
//
export function PersonAndDate({ name, email, date, dataId }: IPersonAndDateProps): JSX.Element {
    return (
        <div className="flex flex-col">
            <FullTextTooltip text={`${name} <${email}>`} dataId={`${dataId}-tip`}>
                <span data-id={dataId} className="truncate">
                    {name} <span className="text-[var(--color-text-muted)]">&lt;{email}&gt;</span>
                </span>
            </FullTextTooltip>
            <span className="text-[var(--color-text-muted)]">{date}</span>
        </div>
    );
}

//
// Picks the label of the parents fact: "Parent" for one parent and "Parents" for none or several.
//
export function parentsLabel(parentHashes: string[]): string {
    if (parentHashes.length === 1) {
        return "Parent";
    }
    return "Parents";
}

//
// What the parents fact shows.
//
export interface IParentsProps {
    // The full hashes of the commit's parents.
    parentHashes: string[];
}

//
// Shows the commit's parents as their short hashes in the code font, two spaces apart, as the
// style guide's commit details write them, or says in muted text that the commit is the first,
// which has none. Each short hash shows a pinnable tooltip with the parent's full hash and a button
// that copies it.
//
export function Parents({ parentHashes }: IParentsProps): JSX.Element {
    if (parentHashes.length === 0) {
        return <span className="text-[var(--color-text-muted)]">None, this is the first commit</span>;
    }
    return (
        <code className="whitespace-pre font-[family-name:var(--font-mono)]">
            {parentHashes.map((parentHash, index) => (
                <Fragment key={parentHash}>
                    {parentSeparator(index)}
                    <PinnableTooltip dataId={`commit-details-parent-${parentHash}-tip`} enterDelayMs={400} maxWidth="calc(var(--space-8) * 16)" tip={pinButton => <CopyTip fields={[codeField("Parent hash", parentHash)]} action={pinButton} />}>
                        <span data-id={`commit-details-parent-${parentHash}`}>{parentHash.slice(0, 7)}</span>
                    </PinnableTooltip>
                </Fragment>
            ))}
        </code>
    );
}

//
// Picks the text before a parent's short hash: nothing before the first and two spaces before
// each other, so the short hashes read as the style guide's commit details write them.
//
export function parentSeparator(index: number): string {
    if (index === 0) {
        return "";
    }
    return "  ";
}

