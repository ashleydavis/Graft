//
// The bar above a tree view, as the style guide's TreeBar draws it: the way back up and the path
// of the directory the tree is focused on, then the search button and the Expand all and Collapse
// all buttons at the right.
//

import { faArrowLeft, faFolderOpen, faMinus, faPlus } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { IconButton, Tooltip } from "@mui/material";
import { JSX } from "react";
import { TREE_KEYS } from "../lib/tree-keys";
import { ISearchMode, SearchButton } from "./search-box";
import { Tip } from "./tip";

//
// What the bar shows and the callbacks its buttons call.
//
export interface ITreeBarProps {
    // The data-id of the tree, which the bar's data-ids start with.
    dataId: string;

    // The path of the directory the tree is focused on, or "" while it shows the top of the tree.
    focusedPath: string;

    // Called when the user clicks the back button, to focus the tree on the directory above.
    onBack(): void;

    // Called when the user clicks Expand all.
    onExpandAll(): void;

    // Called when the user clicks Collapse all.
    onCollapseAll(): void;

    // The tree's search mode, which the search button starts and ends.
    search: ISearchMode;

    // What the tree holds, in lower case, as in "directories", which names the search button.
    searchWhat: string;
}

//
// Shows the bar: while the tree is focused on a directory, the back button and the directory's
// path, then the search button, whose tooltip names Ctrl+F, and Expand all and Collapse all, whose
// tooltips name the A key that does either.
//
export function TreeBar({ dataId, focusedPath, onBack, onExpandAll, onCollapseAll, search, searchWhat }: ITreeBarProps): JSX.Element {
    const allDetail = `Key: ${TREE_KEYS.all.toUpperCase()} expands every directory when all are collapsed and collapses them all otherwise.`;
    let focused = <span className="flex-1" />;
    if (focusedPath !== "") {
        focused = (
            <>
                <Tooltip title={<Tip title="Back to the directory above" detail={`Key: ${TREE_KEYS.parent.toUpperCase()}`} />}>
                    <IconButton data-id={`${dataId}-back`} size="small" aria-label="Back to the directory above" onClick={onBack}>
                        <FontAwesomeIcon icon={faArrowLeft} />
                    </IconButton>
                </Tooltip>
                <FontAwesomeIcon icon={faFolderOpen} className="text-[length:var(--icon-sm)]" />
                <span data-id={`${dataId}-focused-path`} className="min-w-0 flex-1 truncate text-[var(--color-text)]">
                    {focusedPath}
                </span>
            </>
        );
    }
    return (
        <div data-id={`${dataId}-bar`} className="flex items-center gap-2 border-b border-[var(--color-border)] px-2 py-1 text-[length:var(--text-sm)] text-[var(--color-text-muted)]">
            {focused}
            <SearchButton search={search} what={searchWhat} dataId={`${dataId}-search`} />
            <Tooltip title={<Tip title="Expand all" detail={allDetail} />}>
                <IconButton data-id={`${dataId}-expand-all`} size="small" aria-label="Expand all" onClick={onExpandAll}>
                    <FontAwesomeIcon icon={faPlus} />
                </IconButton>
            </Tooltip>
            <Tooltip title={<Tip title="Collapse all" detail={allDetail} />}>
                <IconButton data-id={`${dataId}-collapse-all`} size="small" aria-label="Collapse all" onClick={onCollapseAll}>
                    <FontAwesomeIcon icon={faMinus} />
                </IconButton>
            </Tooltip>
        </div>
    );
}
