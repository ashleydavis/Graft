//
// Works out where a scrolling area scrolls to so that one of its rows shows, for the lists of files
// in the commit details pane and the changes pane.
//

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
