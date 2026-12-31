//
// Works out how far the repo explorer page scrolls sideways to bring its panes into view, from the
// panes' and the scrolling area's edges, so the page's scroll code only measures the elements and
// scrolls.
//

import { IRepoExplorerState } from "./repo-explorer";

//
// Where an element's left and right edges are, in pixels from the window's left edge, as
// getBoundingClientRect gives them. The repo explorer page reads a pane's and the scrolling area's
// edges across to work out how far to scroll.
//
export interface IHorizontalEdges {
    // The distance of the element's left edge from the window's left edge.
    left: number;

    // The distance of the element's right edge from the window's left edge.
    right: number;
}

//
// Works out how far to scroll the area sideways, in pixels, to show the whole pane: left, as a
// negative distance, by as much as the pane sits past the area's left edge, or right by as much as
// it sits past the area's right edge, so the page moves by the least amount. A pane wider than the
// area has its left edge brought to the area's left edge, where its title and the start of its rows
// are. A pane already in view gives 0, so the page stays where it is.
//
export function paneScrollDistance(pane: IHorizontalEdges, area: IHorizontalEdges): number {
    if (pane.left < area.left) {
        return pane.left - area.left;
    }
    if (area.right - area.left < pane.right - pane.left) {
        return pane.left - area.left;
    }
    if (area.right < pane.right) {
        return pane.right - area.right;
    }
    return 0;
}

//
// Which pane the repo explorer page scrolls into view and which of its edges it brings to the
// area's edge, as scrollIntoView's inline option takes it.
//
export interface IPaneScrollTarget {
    // True to scroll the near pane paneScrollTarget was given into view, false to scroll the pane
    // it shows whole.
    isNearPane: boolean;

    // "start" brings the pane's left edge to the area's left edge, "end" its right edge to the
    // area's right edge.
    inline: "start" | "end";
}

//
// Works out how the page scrolls to show the whole of one pane, wholePane, and as much of another,
// nearPane, as fits beside it, with one scroll, because two smooth scrolls at once stop each other.
// It scrolls the near pane into view by paneScrollDistance when the whole pane stays in view after
// that scroll, and otherwise brings the edge of the whole pane nearest the near pane to the area's
// edge, as far towards the near pane as keeps the whole pane in view, so the whole pane wins when
// the two do not fit. Given the same pane twice it scrolls that pane alone by the least amount. It
// gives undefined when both are in view, so the page stays where it is. It returns a pane and an
// edge for the page to pass to scrollIntoView, because WebKitGTK scrolls a zoomed page by a
// different distance from the one the edges measure.
//
export function paneScrollTarget(wholePane: IHorizontalEdges, nearPane: IHorizontalEdges, area: IHorizontalEdges): IPaneScrollTarget | undefined {
    const nearDistance = paneScrollDistance(nearPane, area);
    const wholeAfterScroll = {
        left: wholePane.left - nearDistance,
        right: wholePane.right - nearDistance,
    };
    if (paneScrollDistance(wholeAfterScroll, area) === 0) {
        if (nearDistance === 0) {
            return undefined;
        }
        return {
            isNearPane: true,
            inline: paneScrollEdge(nearPane, area),
        };
    }
    return {
        isNearPane: false,
        inline: paneScrollEdge(wholeAfterScroll, area),
    };
}

//
// Which panes the repo explorer page shows after a change, in the order it puts them first:
// "active" scrolls only the active pane into view. "active-then-last" shows the whole active pane
// and as much of the last open pane as fits. "last-then-active" shows the whole last open pane and
// as much of the active pane as fits.
//
export type PanesShown = "active" | "active-then-last" | "last-then-active";

//
// Works out which panes the repo explorer page shows after its state changed from previous to
// next, so scrollPaneIntoView knows which pane to show whole. A change that opens a pane, a list,
// link, commit, file or changed file that is open in next and was not open in previous, shows the
// pane that opened, the last open pane, because it is the one the user wants to read, with as much
// of the active pane as fits. A change that only closes panes shows the whole active pane, the one
// the keys act on, with as much of the last open pane as fits, so a click on a partly hidden pane
// that closes the panes to its right shows all of the pane clicked. Any other change, such as Left
// or Right, shows only the active pane.
//
export function panesShown(previous: IRepoExplorerState, next: IRepoExplorerState): PanesShown {
    const previousOpen = [previous.openList, previous.openLink, previous.openHash, previous.openPath, previous.openChange];
    const nextOpen = [next.openList, next.openLink, next.openHash, next.openPath, next.openChange];
    let isPaneOpened = false;
    let isPaneClosed = false;
    for (let index = 0; index < nextOpen.length; index++) {
        if (nextOpen[index] !== previousOpen[index]) {
            if (nextOpen[index] === undefined) {
                isPaneClosed = true;
            }
            else {
                isPaneOpened = true;
            }
        }
    }
    if (isPaneOpened) {
        return "last-then-active";
    }
    if (isPaneClosed) {
        return "active-then-last";
    }
    return "active";
}

//
// Picks which edge of a pane paneScrollDistance brings to the area's edge, for paneScrollTarget:
// the left edge, "start", for a pane past the area's left edge or wider than the area, and
// otherwise the right edge, "end", for a pane past the area's right edge.
//
export function paneScrollEdge(pane: IHorizontalEdges, area: IHorizontalEdges): "start" | "end" {
    if (paneScrollDistance(pane, area) < 0) {
        return "start";
    }
    if (area.right - area.left < pane.right - pane.left) {
        return "start";
    }
    return "end";
}
