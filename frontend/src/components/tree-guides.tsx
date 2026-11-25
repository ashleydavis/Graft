//
// The tree lines of a row in a tree view, one indent column per directory the row sits inside, and
// the +/- toggle on a directory's tree line, drawn as the style guide's TreeGuides and
// DirectoryToggle draw them.
//

import { faMinus, faPlus } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { IconButton, Tooltip } from "@mui/material";
import { JSX } from "react";
import { TREE_KEYS } from "../lib/tree-keys";
import { TreeGuide } from "../lib/tree-rows";
import { Tip } from "./tip";

//
// The Tailwind class of every tree line's colour, the control border colour the style guide gives
// tree lines.
//
const LINE_COLOUR = "border-[var(--color-border-control)]";

//
// The directory a row's tree lines end in, whose toggle sits in one more column on the line.
//
export interface ITreeDirectory {
    // The toggle's data-id.
    dataId: string;

    // The directory's path, which names the toggle for assistive technology.
    path: string;

    // Whether the directory's rows show, which the toggle shows as a minus.
    isOpen: boolean;

    // Called when the user clicks the toggle.
    onToggle(): void;
}

//
// What a row's tree lines draw.
//
export interface ITreeGuidesProps {
    // The piece of line each indent column draws.
    guides: TreeGuide[];

    // The directory the lines end in, or undefined for a file's row.
    directory: ITreeDirectory | undefined;
}

//
// Draws a row's tree lines: a line down the middle of a column for an outer directory whose rows
// carry on, a line down with a branch to the right for a junction and a line from the top to the
// middle with a branch to the right for a corner. The lines run past the row's padding of
// `--space-1` above and below, so they join the rows above and below. A directory's row ends in
// one more column holding its toggle, with the line running on down to its rows while it is open.
//
export function TreeGuides({ guides, directory }: ITreeGuidesProps): JSX.Element {
    let toggle = undefined;
    if (directory) {
        toggle = (
            <span className="relative w-[var(--space-4)] flex-none">
                <ToggleLines hasColumns={guides.length > 0} isOpen={directory.isOpen} />
                <DirectoryToggle dataId={directory.dataId} path={directory.path} isOpen={directory.isOpen} onToggle={directory.onToggle} />
            </span>
        );
    }
    return (
        <span className="-my-[var(--space-1)] flex flex-none self-stretch">
            {guides.map((guide, index) => (
                <span key={index} aria-hidden="true" data-guide={guide} className="relative w-[var(--space-4)] flex-none">
                    <GuideLines guide={guide} />
                </span>
            ))}
            {toggle}
        </span>
    );
}

//
// What the lines of one indent column draw.
//
export interface IGuideLinesProps {
    // The column's piece of tree line.
    guide: TreeGuide;
}

//
// Draws the lines of one indent column for its piece of tree line: none for "none", a line from
// top to bottom for "line" and "tee", a line from the top to the middle for "corner" and a branch
// to the right for "tee" and "corner".
//
export function GuideLines({ guide }: IGuideLinesProps): JSX.Element | undefined {
    if (guide === "none") {
        return undefined;
    }
    let bottom = "bottom-0";
    if (guide === "corner") {
        bottom = "bottom-1/2";
    }
    let branch = undefined;
    if (guide !== "line") {
        branch = <span data-line="branch" className={`absolute left-1/2 right-0 top-1/2 border-t ${LINE_COLOUR}`} />;
    }
    return (
        <>
            <span data-line="down" className={`absolute left-1/2 top-0 ${bottom} border-l ${LINE_COLOUR}`} />
            {branch}
        </>
    );
}

//
// What the lines behind a directory's toggle draw.
//
export interface IToggleLinesProps {
    // Whether the row sits inside a directory, so a branch joins the toggle to the line beside it.
    hasColumns: boolean;

    // Whether the directory is open, so a line runs down to its rows.
    isOpen: boolean;
}

//
// Draws the lines behind a directory's toggle: a branch in from the left when the row sits inside
// a directory, joining the toggle to the junction or corner beside it, and a line down to the
// directory's rows while it is open.
//
export function ToggleLines({ hasColumns, isOpen }: IToggleLinesProps): JSX.Element {
    let branch = undefined;
    if (hasColumns) {
        branch = <span aria-hidden="true" data-line="branch" className={`absolute left-0 right-1/2 top-1/2 border-t ${LINE_COLOUR}`} />;
    }
    let down = undefined;
    if (isOpen) {
        down = <span aria-hidden="true" data-line="down" className={`absolute bottom-0 left-1/2 top-1/2 border-l ${LINE_COLOUR}`} />;
    }
    return (
        <>
            {branch}
            {down}
        </>
    );
}

//
// Draws the button on a directory's tree line that opens or closes the directory: a small box with
// a minus while it is open and a plus while it is collapsed, its solid background hiding the line
// under it. The button is larger than the box so it is easy to hit. It stops the click there, so
// the row's selection stays as it was.
//
export function DirectoryToggle({ dataId, path, isOpen, onToggle }: ITreeDirectory): JSX.Element {
    let title = "Expand the directory";
    let label = `Expand ${path}`;
    let icon = faPlus;
    if (isOpen) {
        title = "Collapse the directory";
        label = `Collapse ${path}`;
        icon = faMinus;
    }
    return (
        <Tooltip title={<Tip title={title} detail={`Key: Space or ${TREE_KEYS.toggle.toUpperCase()}`} />}>
            <IconButton
                data-id={dataId}
                size="small"
                aria-label={label}
                aria-expanded={isOpen}
                onClick={event => {
                    event.stopPropagation();
                    onToggle();
                }}
                className="absolute left-1/2 top-1/2 h-[calc(var(--space-4)+var(--space-1))] w-[calc(var(--space-4)+var(--space-1))] -translate-x-1/2 -translate-y-1/2 bg-transparent p-0 text-[var(--color-text-muted)] shadow-none hover:bg-transparent hover:text-[var(--color-text)]"
            >
                <span className="flex h-[11px] w-[11px] items-center justify-center rounded-[2px] border border-solid border-[var(--color-border)] bg-[var(--color-raised)] text-[7px]">
                    <FontAwesomeIcon icon={icon} />
                </span>
            </IconButton>
        </Tooltip>
    );
}
