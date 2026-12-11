//
// The Tree view page: shows the tree view on a sample tree, so the user can try out how Graft's
// trees look and work in the running app.
//

import { JSX } from "react";
import { TreeView } from "../../components/tree-view";
import { sampleProjectTree } from "../../lib/sample-tree";

//
// Shows the heading "Tree view", a line about what the page is for and the tree view on the
// sample project tree with every directory open, so the guide lines and the merged runs of
// directories show at once and Collapse all, the toggles and the tree keys can be tried from
// there. The sample tree holds every item up front, so a directory being opened needs no items
// read for it. The page is laid out as the Help and About pages are, with the style guide's page
// title size.
//
export function TreeViewPage(): JSX.Element {
    return (
        <main data-id="tree-view-page" className="graft-page-in flex max-w-3xl flex-col items-stretch gap-[var(--space-6)] p-[var(--space-6)]">
            <div className="flex flex-col gap-[var(--space-2)]">
                <h1 data-id="tree-view-heading" className="text-[length:var(--text-2xl)] font-[var(--weight-bold)] leading-[var(--leading-tight)] text-[var(--color-text)]">
                    Tree view
                </h1>
                <p data-id="tree-view-description">
                    Every tree in Graft looks and works like this one. Try it out on this sample project: click a row and use the toggles, Expand all and Collapse all, Up and Down, E or Space, F, U and A. Search it with the search button or Ctrl+F.
                </p>
            </div>
            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-panel)]">
                <TreeView
                    dataId="sample-tree"
                    label="Sample project"
                    items={sampleProjectTree()}
                    isOpenAtStart={true}
                    onOpenDirectory={() => {
                        // The sample tree already holds every directory's items, so opening one
                        // needs none read for it.
                    }}
                    rowIcon={() => undefined}
                    rowActions={() => undefined}
                    onClickRow={() => {
                        // A click on the sample tree's rows only selects them.
                    }}
                    onMoveToRow={() => {
                        // Up and Down on the sample tree only select its rows.
                    }}
                    onEnterRow={() => {
                        // Enter on the sample tree leaves it as it is.
                    }}
                />
            </div>
        </main>
    );
}
