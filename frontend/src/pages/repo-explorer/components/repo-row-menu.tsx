//
// The menu on a repo's row in the directory browser: "Open in this window", which opens the repo
// as a click on the row does, and "Open in new window", which opens it in a new window of Graft.
//

import { faEllipsis, faUpRightFromSquare, faWindowMaximize } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { ClickAwayListener, IconButton, ListItemIcon, ListItemText, MenuItem, MenuList, Paper, Popper, Tooltip } from "@mui/material";
import { JSX, KeyboardEvent, MouseEvent, useState } from "react";

//
// Which repo the menu is for, how a smoke test finds it and what its items do.
//
export interface IRepoRowMenuProps {
    // The repo's name, which names the button for assistive technology.
    repoName: string;

    // The data-id of the menu's button.
    dataId: string;

    // Called when the user picks "Open in this window".
    onOpenHere(): void;

    // Called when the user picks "Open in new window".
    onOpenInNewWindow(): void;
}

//
// Shows the button that opens the menu and, while it is open, the menu under it. The button keeps
// its clicks and keys to itself, so a click on it never reaches the row it sits in, which would
// open the repo, and Enter on it never reaches the tree. Escape or Tab closes the menu and puts the
// keyboard back on the button, and a click outside closes it. Picking an item closes the menu.
//
export function RepoRowMenu({ repoName, dataId, onOpenHere, onOpenInNewWindow }: IRepoRowMenuProps): JSX.Element {
    const [anchor, setAnchor] = useState<HTMLElement | undefined>(undefined);

    function toggle(event: MouseEvent<HTMLElement>): void {
        event.stopPropagation();
        if (anchor !== undefined) {
            setAnchor(undefined);
            return;
        }
        setAnchor(event.currentTarget);
    }

    function onMenuKey(event: KeyboardEvent): void {
        if (["Escape", "Tab"].includes(event.key)) {
            event.preventDefault();
            event.stopPropagation();
            anchor?.focus();
            setAnchor(undefined);
        }
    }

    function pick(open: () => void): void {
        setAnchor(undefined);
        open();
    }

    return (
        <span className="inline-flex flex-none" onClick={event => event.stopPropagation()} onMouseDown={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()}>
            <Tooltip title="Open the repo">
                <IconButton data-id={dataId} size="small" aria-label={`Open ${repoName}`} aria-haspopup="menu" aria-expanded={anchor !== undefined} onClick={toggle}>
                    <FontAwesomeIcon icon={faEllipsis} />
                </IconButton>
            </Tooltip>
            <Popper open={anchor !== undefined} anchorEl={anchor} placement="bottom-start" popperOptions={{
                strategy: "fixed",
            }} className="z-[1300]">
                <ClickAwayListener
                    mouseEvent="onMouseDown"
                    onClickAway={event => {
                        if (event.target instanceof Node) {
                            if (anchor?.contains(event.target)) {
                                return;
                            }
                        }
                        setAnchor(undefined);
                    }}
                >
                    <Paper variant="overlay" data-id="repo-row-menu" className="mt-[var(--space-1)]">
                        <MenuList autoFocusItem={true} onKeyDown={onMenuKey} className="px-[var(--space-1)] py-[var(--space-2)]">
                            <MenuItem data-id="repo-row-menu-open-here" onClick={() => pick(onOpenHere)}>
                                <ListItemIcon>
                                    <FontAwesomeIcon icon={faWindowMaximize} />
                                </ListItemIcon>
                                <ListItemText>Open in this window</ListItemText>
                            </MenuItem>
                            <MenuItem data-id="repo-row-menu-open-new-window" onClick={() => pick(onOpenInNewWindow)}>
                                <ListItemIcon>
                                    <FontAwesomeIcon icon={faUpRightFromSquare} />
                                </ListItemIcon>
                                <ListItemText>Open in new window</ListItemText>
                            </MenuItem>
                        </MenuList>
                    </Paper>
                </ClickAwayListener>
            </Popper>
        </span>
    );
}
