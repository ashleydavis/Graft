//
// The top bar: the bar across the top of the window with Graft's name, the breadcrumb trail, the
// repo's actions in the middle, the button that shows the keyboard shortcuts, the theme menu and
// the buttons that minimise and expand the left sidebar and slide the right sidebar in and out.
//

import { faBars, faKeyboard, faTableColumns } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { IconButton } from "@mui/material";
import { JSX, ReactNode } from "react";
import { ITrailStep } from "../lib/breadcrumb-trail";
import { shortcutsOverlayCtrlKeys } from "../lib/shortcuts";
import { ThemeSetting } from "../lib/theme";
import { BreadcrumbTrail } from "./breadcrumb-trail";
import { shortcutsOverlayAction } from "./shortcuts-overlay";
import { ThemeMenu } from "./theme-menu";
import { LabelTooltip, ShortcutTooltip } from "./tooltip";

//
// The text of the keyboard shortcuts button's label and tooltip, naming what a click does.
//
export const shortcutsButtonLabel = "Show keyboard shortcuts";

//
// Logs that the top bar's keyboard shortcuts button could not run the Keyboard Shortcuts action,
// with what to look at, because the button has no other way to report it.
//
export function reportShortcutsButtonFailure(error: unknown): void {
    console.error(`Graft could not run the ${shortcutsOverlayAction} action from the top bar's keyboard shortcuts button: ${String(error)}. The keyboard shortcuts overlay did not open, so look at Ziggy's log for why the action failed. ${shortcutsOverlayCtrlKeys} still opens it.`);
}

//
// The room in pixels between the trail and the top bar's middle part's least place, which the
// trail never takes: the right margin of the trail's area and the gap on each side of the middle
// part, each --space-2 (8px).
//
export const TRAIL_ROOM_SPACING_PX = 3 * 8;

//
// Where the parts of the top bar sit, in pixels from the window's left edge, that the trail's room
// is worked out from.
//
export interface ITopBarBounds {
    // The left edge of the trail.
    trailLeftPx: number;

    // The width of the middle part, which holds the repo's actions.
    middleWidthPx: number;

    // The left edge of the first button in the right part.
    endButtonsLeftPx: number;
}

//
// Works out the most room in pixels the trail can take: from its left edge to the middle part
// pushed right against the buttons in the right part, less the spacing between them. It is never
// less than zero.
//
export function trailRoomPx(bounds: ITopBarBounds): number {
    return Math.max(0, Math.floor(bounds.endButtonsLeftPx - bounds.middleWidthPx - TRAIL_ROOM_SPACING_PX - bounds.trailLeftPx));
}

//
// Measures the most room the trail can take in the top bar it sits in, from where the trail, the
// middle part and the right part's buttons are. It finds the parts through the top bar's elements,
// because the trail measures itself before the top bar's own refs are set.
//
export function measureTrailRoom(nav: HTMLElement): number {
    const topBar = nav.closest("[data-id=\"top-bar\"]");
    const middle = topBar?.querySelector("[data-id=\"top-bar-middle\"]");
    const endButton = topBar?.querySelector("[data-id=\"top-bar-end\"]")?.firstElementChild;
    if (!middle) {
        return nav.getBoundingClientRect().width;
    }
    if (!endButton) {
        return nav.getBoundingClientRect().width;
    }
    return trailRoomPx({
        trailLeftPx: nav.getBoundingClientRect().left,
        middleWidthPx: middle.getBoundingClientRect().width,
        endButtonsLeftPx: endButton.getBoundingClientRect().left,
    });
}

//
// What the top bar shows and what its buttons change. The layout owns both sidebars' states, so
// the top bar is told them and asks the layout to change them.
//
export interface ITopBarProps {
    // Whether the left sidebar is minimised to a strip of icons, so the button says what it does.
    isLeftSidebarMinimised: boolean;

    // Minimises the left sidebar when it is expanded and expands it when it is minimised.
    onToggleLeftSidebar(): void;

    // Whether the right sidebar is open, so the button says what it does.
    isRightSidebarOpen: boolean;

    // Slides the right sidebar in when it is closed and out when it is open.
    onToggleRightSidebar(): void;

    // The steps of the breadcrumb trail, as pageTrail works them out for the page being shown.
    trail: ITrailStep[];

    // Opens the page at the path, for the trail's drop-downs.
    onNavigate(path: string): void;

    // The theme the user picked, which the theme menu shows.
    themeSetting: ThemeSetting;

    // Changes the theme to the one the user chose from the theme menu.
    onChooseThemeSetting(setting: ThemeSetting): void;

    // The repo's actions, the Pull and Push buttons, shown in the middle of the bar.
    repoActions: ReactNode;
}

//
// Shows the menu button that minimises and expands the left sidebar at the left, Graft's name next
// to it and the button that slides the right sidebar in and out at the right, so each button sits
// on the side of the sidebar it moves. The theme menu's button sits just inside the right sidebar's
// button and shows the theme in use. Each button's label and tooltip say what a click does, in
// Graft's shared label tooltip.
// The breadcrumb trail takes the rest of the left part, set off by a divider, so it shows where
// the user is without moving the buttons. The repo's actions sit in the middle part. The left and
// right parts share the room either side of it equally, so the repo's actions are centred in the
// window, until the trail needs more room than its half: then the left part grows to fit the
// trail, up to the right part's buttons, and the repo's actions move right with it. The trail
// collapses its steps to fit that most room. Before the theme menu's button sits the keyboard
// shortcuts button. A click runs the Keyboard Shortcuts action, whose handler the overlay
// registers.
// Its tooltip is the shared tooltip with a shortcut, which names the button's action and Ctrl+/.
//
export function TopBar({ isLeftSidebarMinimised, onToggleLeftSidebar, isRightSidebarOpen, onToggleRightSidebar, trail, onNavigate, themeSetting, onChooseThemeSetting, repoActions }: ITopBarProps): JSX.Element {
    const leftSidebarLabel = isLeftSidebarMinimised ? "Expand the left sidebar" : "Minimise the left sidebar";
    const rightSidebarLabel = isRightSidebarOpen ? "Close the right sidebar" : "Open the right sidebar";

    return (
        <header data-id="top-bar" className="relative z-10 flex h-12 shrink-0 items-center gap-[var(--space-2)] border-b border-[var(--color-border)] bg-[var(--color-panel)] px-[var(--space-2)] shadow-[var(--shadow-raised)]">
            <div data-id="top-bar-start" className="flex flex-1 basis-0 items-center gap-[var(--space-2)] self-stretch">
                <LabelTooltip label={leftSidebarLabel} placement="bottom">
                    <IconButton data-id="left-sidebar-toggle" aria-label={leftSidebarLabel} size="small" onClick={onToggleLeftSidebar}>
                        <FontAwesomeIcon icon={faBars} />
                    </IconButton>
                </LabelTooltip>
                <span data-id="top-bar-name" className="select-none px-[var(--space-1)] text-[length:var(--text-lg)] font-[var(--weight-bold)] leading-[var(--leading-tight)] text-[var(--color-text)]">
                    Graft
                </span>
                <div data-id="top-bar-trail" className="mx-[var(--space-2)] flex flex-1 items-center self-stretch border-l border-[var(--color-border)] my-[var(--space-2)] pl-[var(--space-4)]">
                    <BreadcrumbTrail steps={trail} onNavigate={onNavigate} measureRoom={measureTrailRoom} />
                </div>
            </div>
            <div data-id="top-bar-middle" className="flex shrink-0 items-center">
                {repoActions}
            </div>
            <div data-id="top-bar-end" className="flex flex-1 basis-0 items-center justify-end gap-[var(--space-2)]">
                <ShortcutTooltip label={shortcutsButtonLabel} shortcut={shortcutsOverlayCtrlKeys} dataId="shortcuts-button-tooltip">
                    <IconButton
                        data-id="shortcuts-button"
                        aria-label={shortcutsButtonLabel}
                        size="small"
                        onClick={() => {
                            window.ziggy.runAction(shortcutsOverlayAction).catch(reportShortcutsButtonFailure);
                        }}
                    >
                        <FontAwesomeIcon icon={faKeyboard} />
                    </IconButton>
                </ShortcutTooltip>
                <ThemeMenu setting={themeSetting} onChooseSetting={onChooseThemeSetting} />
                <LabelTooltip label={rightSidebarLabel} placement="bottom">
                    <IconButton data-id="right-sidebar-toggle" aria-label={rightSidebarLabel} size="small" onClick={onToggleRightSidebar}>
                        <FontAwesomeIcon icon={faTableColumns} />
                    </IconButton>
                </LabelTooltip>
            </div>
        </header>
    );
}
