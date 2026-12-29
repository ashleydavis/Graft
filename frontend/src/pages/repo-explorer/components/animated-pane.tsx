//
// Draws one pane of the repo explorer in a column of its own that opens and closes at once, with
// no animation, and hides or widens the column while a pane is maximised.
//

import { JSX, ReactNode } from "react";

//
// What a pane's column is given: which pane is open and the pane itself.
//
export interface IAnimatedPaneProps {
    // Names the open pane, or is undefined while the pane is closed. The pane's column is drawn
    // while the name is there and stops being drawn at once when it goes. A pane with a new name
    // is drawn afresh. The same name keeps the column, so its content changes in place.
    openId: string | undefined;

    // Whether another pane is maximised, which hides this pane's column. The pane stays drawn,
    // hidden, so it shows again as it was when the panes are restored.
    isHidden: boolean;

    // Whether this pane is maximised, so its column grows to fill the repo explorer.
    isMaximised: boolean;

    // The open pane, drawn while openId names it.
    children: ReactNode;

    // Whether the column takes the width the panes to its left leave over, as the file pane's
    // column does, instead of keeping its pane's own width.
    isGrowing: boolean;
}

//
// Picks the flex classes of a pane's column. A growing column starts at its pane's own width,
// takes the width the panes to its left leave over and never shrinks, as the style guide's file
// pane fills the rest of the page but is never narrower than its least width. Every other column
// keeps its pane's own width.
//
export function paneColumnFlexClass(isGrowing: boolean): string {
    if (isGrowing) {
        return "flex-[1_0_auto]";
    }
    return "flex-none";
}

//
// Draws the open pane in a column of its own that appears and goes at once: the column is drawn
// while openId names the pane and stops being drawn at once when the name goes, so the pane's
// column and content appear in the frame it opens and go in the frame it closes, and the panes to
// its right take its place at once. A pane whose name changes to another is drawn afresh. The open
// column is the box a pane's resize handle is placed against, in the gap to its right.
//
export function AnimatedPane({ openId, isHidden, isMaximised, children, isGrowing }: IAnimatedPaneProps): JSX.Element | undefined {
    if (openId === undefined) {
        return undefined;
    }
    return (
        <div key={openId} className={`relative ${openColumnClass(isHidden, isMaximised, isGrowing)}`}>
            {children}
        </div>
    );
}

//
// Picks the Tailwind classes of an open pane's column: hidden while another pane is maximised,
// growing to fill the repo explorer while its own pane is maximised and as wide as its pane
// otherwise.
//
export function openColumnClass(isHidden: boolean, isMaximised: boolean, isGrowing: boolean): string {
    if (isHidden) {
        return "hidden";
    }
    if (isMaximised) {
        return "flex min-w-0 flex-1";
    }
    return `flex ${paneColumnFlexClass(isGrowing)}`;
}
