//
// The rows of a list of files: a virtual list built with TanStack Virtual, which draws only the
// rows in view and a few either side, so a list of thousands of changed files draws as quickly as a
// short one. The changes pane's lists and the commit details pane's changed files draw through it,
// in every view.
//

import { List } from "@mui/material";
import { observeElementOffset, useVirtualizer } from "@tanstack/react-virtual";
import { JSX, useEffect, useLayoutEffect, useRef, useState } from "react";
import { scrollTopShowingRow } from "../../../lib/row-scroll";

//
// The height of a file's row in pixels: the height of its file path menu's button and the row's own
// padding. The rows set it on themselves, so the virtual list places each row where the one above
// it ends on every platform.
//
export const FILE_ROW_HEIGHT_PX = 34;

//
// The height of a directory's row in the tree in pixels: a line of its text and the row's own
// padding. It is less than a file's row because it has no button.
//
export const DIRECTORY_ROW_HEIGHT_PX = 27;

//
// How many rows the list draws beyond each edge of the visible ones, as many as the commit list
// does, so a quick scroll or a key press shows rows that are already drawn.
//
export const FILE_ROW_OVERSCAN_COUNT = 5;

//
// The list the rows are drawn in, which a pane gives whatever view its files show.
//
export interface IFileRowsList {
    // The list's data-id.
    dataId: string;

    // The list's name for assistive technology, or undefined for none.
    ariaLabel: string | undefined;

    // The room above the first row, in pixels.
    paddingTopPx: number;

    // The room below the last row, in pixels.
    paddingBottomPx: number;

    // The data-id of the scrolling area the list is in, which decides which rows are in view.
    scrollAreaDataId: string;
}

//
// What the list shows.
//
export interface IFileRowsProps<Row> {
    // The list the rows are drawn in.
    list: IFileRowsList;

    // Every row of the list, in the order they show.
    rows: Row[];

    // The position in `rows` of the selected row, which the list scrolls into view, or -1 when no
    // row of the list is selected.
    selectedIndex: number;

    // Returns the key that names the row among the list's rows.
    rowKey(row: Row): string;

    // Returns the height of the row in pixels, which the row it draws must have.
    rowHeightPx(row: Row): number;

    // Draws the row. The element it returns carries the key React lists the rows by.
    renderRow(row: Row): JSX.Element;
}

//
// Draws the rows that are in view in a list as tall as all of its rows, with the list's top padding
// taking the room of the rows above the drawn ones, so they sit where they would with every row
// drawn and the scrollbar covers the whole list. When another row is selected it scrolls the least
// amount that shows it, so the selected row stays in sight as the keys move it. The list does this
// rather than the row, because a row that is out of view may not be drawn, and one that is drawn
// again as the user scrolls past must leave the scroll alone.
//
export function FileRows<Row>({ list, rows, selectedIndex, rowKey, rowHeightPx, renderRow }: IFileRowsProps<Row>): JSX.Element {
    const listRef = useRef<HTMLUListElement>(null);
    const [rowsOffsetPx, setRowsOffsetPx] = useState(list.paddingTopPx);

    //
    // Finds the scrolling area among the elements the list is in. The area is drawn by a component
    // above the list, whose ref React sets only after the list's first effects have run, so the
    // list looks for the element itself. Only effects call it, which run once the list is drawn, so
    // the list's own ref is never missing.
    //
    function findScrollArea(): HTMLElement | null {
        return listRef.current!.closest<HTMLElement>(`[data-id="${list.scrollAreaDataId}"]`);
    }

    const virtualizer = useVirtualizer({
        count: rows.length,
        getScrollElement: findScrollArea,
        estimateSize: index => rowHeightPx(rows[index]),
        getItemKey: index => rowKey(rows[index]),
        overscan: FILE_ROW_OVERSCAN_COUNT,
        scrollMargin: rowsOffsetPx,
        useFlushSync: false,

        // The virtual list scrolls the area to the offset it holds when it finds the area. It is
        // given the area's own offset first, so a list drawn in an area that is already scrolled,
        // as when the view changes, leaves it where it is. It calls this only once it has the area.
        observeElementOffset: (instance, onOffset) => {
            onOffset(instance.scrollElement!.scrollTop, false);
            return observeElementOffset(instance, onOffset);
        },

        // The first draw comes before the scrolling area is measured. It draws as many rows as the
        // window could show, so the list never shows empty first.
        initialRect: {
            width: 0,
            height: window.innerHeight,
        },
    });

    //
    // Measures how far down the scrolling area's content the first row starts, which the commit
    // details pane's rows above the list change when a search hides them.
    //
    useLayoutEffect(() => {
        const area = findScrollArea();
        if (!area) {
            return;
        }
        const listTopPx = listRef.current!.getBoundingClientRect().top - area.getBoundingClientRect().top + area.scrollTop;
        setRowsOffsetPx(Math.round(listTopPx) + list.paddingTopPx);
    });

    let selectedKey: string | undefined = undefined;
    if (0 <= selectedIndex) {
        selectedKey = rowKey(rows[selectedIndex]);
    }

    //
    // Scrolls the selected row into view by setting the area's scrollTop, which moves only that
    // area, so the page's own smooth sideways scroll that brings a newly opened pane into view runs
    // to its end.
    //
    useEffect(() => {
        const area = findScrollArea();
        if (selectedKey === undefined || !area) {
            return;
        }
        let rowTopPx = listRef.current!.getBoundingClientRect().top + list.paddingTopPx;
        for (const row of rows.slice(0, selectedIndex)) {
            rowTopPx += rowHeightPx(row);
        }
        area.scrollTop = scrollTopShowingRow(area.scrollTop, {
            top: rowTopPx,
            bottom: rowTopPx + rowHeightPx(rows[selectedIndex]),
        }, area.getBoundingClientRect());
    }, [selectedKey]);

    const drawnRows = virtualizer.getVirtualItems();
    let heightAbovePx = 0;
    if (0 < drawnRows.length) {
        heightAbovePx = drawnRows[0].start - rowsOffsetPx;
    }
    return (
        <List
            ref={listRef}
            data-id={list.dataId}
            aria-label={list.ariaLabel}
            disablePadding={true}
            className="box-border px-1"
            style={{
                paddingTop: `${list.paddingTopPx + heightAbovePx}px`,

                // The height is set rather than left to the rows and the padding, because the list
                // would be shorter for a moment as React swaps the rows, and the browser would then
                // scroll the area back to the end of the shorter list.
                height: `${list.paddingTopPx + virtualizer.getTotalSize() + list.paddingBottomPx}px`,
            }}
        >
            {drawnRows.map(drawnRow => renderRow(rows[drawnRow.index]))}
        </List>
    );
}
