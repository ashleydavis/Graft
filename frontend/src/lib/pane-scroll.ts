//
// Works out how far the repo explorer page scrolls sideways to bring a pane into view, from the
// pane's and the scrolling area's edges, so the page's scroll code only measures the elements and
// scrolls.
//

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
