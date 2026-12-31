//
// A list pane: the repo explorer's column between the repo details pane and the pane of the item
// opened from the list. It lists what one of the repo details pane's links leads to, such as the
// repo's branches in the Branches pane, one row each.
//

import { IconDefinition } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Chip, List, ListItemButton } from "@mui/material";
import { JSX, useEffect, useRef } from "react";
import { paneWidthStyle } from "../../../lib/pane-widths";
import { recordPerfMark } from "../../../lib/perf-marks";
import { LIST_PANE_SCROLL_DATA_ID } from "../../../lib/repo-explorer";
import { activePaneClass } from "./active-pane-style";
import { CollapsedStrip } from "./collapse";
import { scrollRowIntoView } from "./commit-details-pane";
import { openRowClass } from "./commit-list";
import { CloseButton, collapseHandler, MaximiseButton, PaneHeader } from "./pane-header";
import { paneWidthClass } from "./pane-width";

//
// One item a list pane lists.
//
export interface IListPaneItem {
    // The name the explorer's state records for the item, a branch as branchLink names it.
    link: string;

    // The item's name, which its row shows, such as the branch's name.
    name: string;

    // The text of the badge after the item's name, such as "HEAD" for the checked-out branch, or
    // undefined for no badge.
    badge: string | undefined;
}

//
// What a list pane shows and what it reports.
//
export interface IListPaneProps {
    // The pane's title, as in "Branches", which also names it for assistive technology.
    title: string;

    // The data-id of the pane, as in "branches-pane", which the data-ids of its parts start with,
    // so a smoke test can find them.
    paneDataId: string;

    // The icon before each item's name.
    icon: IconDefinition;

    // The items in the order the pane lists them, or undefined while they are read.
    items: IListPaneItem[] | undefined;

    // Why the items could not be read, or undefined.
    error: string | undefined;

    // What the pane shows while the items are read.
    loadingText: string;

    // What the pane shows when there are no items.
    emptyText: string;

    // The name of the selected item, or undefined.
    selectedItem: string | undefined;

    // The name of the item whose own pane is open, which the pane marks with a bar at the row's
    // left edge, or undefined.
    openItem: string | undefined;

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

    // Called with the name of the item the user clicks.
    onSelectItem(link: string): void;

    // Called when the user closes the pane.
    onClose(): void;

    // The width its resize handle set, in pixels, or undefined for its usual width.
    width: number | undefined;
}

//
// Shows the items in a rounded card headed by the title, as wide as the repo details pane beside
// it, or the width its resize handle set. The list scrolls inside the card when it is taller than
// the card. While the items are read it shows the loading text, when they could not be read it
// shows why and with no items it shows the empty text. The header's buttons collapse, maximise,
// restore and close the pane. While it is collapsed it draws the strip with the title down it in
// its place. In test mode it records the performance mark <paneDataId>:rows-shown, such
// as branches-pane:rows-shown, once its rows are on the page. It records <paneDataId>:item-clicked
// when a row is clicked. The performance tests time the pane and the item's own pane with them.
//
export function ListPane({ title, paneDataId, icon, items, error, loadingText, emptyText, selectedItem, openItem, isActive, isMaximised, onToggleMaximise, isCollapsed, onToggleCollapse, onSelectItem, onClose, width }: IListPaneProps): JSX.Element {
    let hasRows = false;
    if (items !== undefined) {
        hasRows = items.length > 0;
    }

    useEffect(() => {
        if (hasRows) {
            recordPerfMark(`${paneDataId}:rows-shown`);
        }
    }, [hasRows]);

    //
    // Records the click and reports the item, which opens the item's own pane.
    //
    function onClickItem(link: string): void {
        recordPerfMark(`${paneDataId}:item-clicked`);
        onSelectItem(link);
    }

    if (isCollapsed) {
        return <CollapsedStrip paneLabel={title} title={title} paneDataId={paneDataId} isActive={isActive} onRestore={onToggleCollapse} />;
    }
    return (
        <section data-id={paneDataId} aria-label={title} style={paneWidthStyle(width)} className={`flex ${paneWidthClass("w-[360px]", isMaximised)} flex-col overflow-hidden rounded-[var(--radius-lg)] border bg-[var(--color-panel)] transition-[border-color,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-standard)] ${activePaneClass(isActive)}`}>
            <PaneHeader title={title} titleDataId={`${paneDataId}-heading`} collapseDataId={`${paneDataId}-collapse`} onCollapse={collapseHandler(isMaximised, onToggleCollapse)} action={(
                <>
                    <MaximiseButton isMaximised={isMaximised} dataId={`${paneDataId}-maximise`} onToggleMaximise={onToggleMaximise} />
                    <CloseButton paneLabel={title} dataId={`${paneDataId}-close`} onClose={onClose} />
                </>
            )} />
            <div data-id={LIST_PANE_SCROLL_DATA_ID} className="min-h-0 flex-1 overflow-auto">
                {error !== undefined && (
                    <p data-id={`${paneDataId}-error`} className="m-3 rounded-[var(--radius-md)] bg-[var(--color-danger-subtle)] px-3 py-2 text-[length:var(--text-sm)] text-[var(--color-text)]">{error}</p>
                )}
                {error === undefined && !items && (
                    <p data-id={`${paneDataId}-loading`} className="px-4 py-2 text-[length:var(--text-sm)] text-[var(--color-text-muted)]">{loadingText}</p>
                )}
                {items?.length === 0 && (
                    <p data-id={`${paneDataId}-empty`} className="px-4 py-2 text-[length:var(--text-sm)] text-[var(--color-text-muted)]">{emptyText}</p>
                )}
                {items !== undefined && items.length > 0 && (
                    <List data-id={`${paneDataId}-list`} aria-label={title} disablePadding={true} className="px-1 py-2">
                        {items.map(item => (
                            <ListPaneRow key={item.link} item={item} icon={icon} dataId={`${paneDataId}-row-${item.name}`} isSelected={item.link === selectedItem} isOpen={item.link === openItem} onSelectItem={onClickItem} />
                        ))}
                    </List>
                )}
            </div>
        </section>
    );
}

//
// What one row of a list pane shows and what it reports.
//
export interface IListPaneRowProps {
    // The item the row shows.
    item: IListPaneItem;

    // The icon before the item's name.
    icon: IconDefinition;

    // The data-id of the row, so a smoke test can click it.
    dataId: string;

    // Whether the item is the selected one.
    isSelected: boolean;

    // Whether the item's own pane is open.
    isOpen: boolean;

    // Called with the item's name when the user clicks the row.
    onSelectItem(link: string): void;
}

//
// Shows one item as a row with its icon and its name in the monospace font, as the style guide's
// sidebar lists a branch. Its badge follows the name in the colour of the commit list's
// checked-out branch badge. It is a MaterialUI ListItemButton, as the rows of the other panes are:
// it shows the selected background while selected and a bar at its left edge while its pane is
// open. A row that becomes selected scrolls into view inside the pane, so the selection stays in
// sight as the keys move it through a long list.
//
export function ListPaneRow({ item, icon, dataId, isSelected, isOpen, onSelectItem }: IListPaneRowProps): JSX.Element {
    const rowRef = useRef<HTMLLIElement>(null);

    useEffect(() => {
        if (isSelected) {
            scrollRowIntoView(rowRef.current, LIST_PANE_SCROLL_DATA_ID);
        }
    }, [isSelected]);

    let current: "true" | undefined = undefined;
    if (isOpen) {
        current = "true";
    }
    return (
        <ListItemButton
            component="li"
            ref={rowRef}
            data-id={dataId}
            aria-label={item.name}
            selected={isSelected}
            aria-current={current}
            onClick={() => onSelectItem(item.link)}
            className={`flex items-center gap-2 px-2 ${openRowClass(isOpen)}`}
        >
            <span className="flex w-[var(--space-6)] shrink-0 items-center text-[length:var(--icon-md)] text-[var(--color-text-muted)]">
                <FontAwesomeIcon icon={icon} fixedWidth={true} />
            </span>
            <span className="min-w-0 flex-1 truncate font-[family-name:var(--font-mono)] text-[length:var(--text-sm)] text-[var(--color-text)]">{item.name}</span>
            {item.badge !== undefined && <Chip variant="filled" color="primary" size="small" data-id={`${dataId}-badge`} label={item.badge} component="span" />}
        </ListItemButton>
    );
}
