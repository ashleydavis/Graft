//
// Tests the menu on a repo's row in the directory browser: its button opens the menu, each item
// calls its callback and closes the menu, Escape and Tab close it with the keyboard back on the
// button, a click outside closes it, a second click on the button closes it and the button keeps
// its clicks, presses and keys from the row it sits in.
//

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createElement } from "react";
import { RepoRowMenu } from "../../../../pages/repo-explorer/components/repo-row-menu";

//
// The mocks the menu's items call and the row around the menu records.
//
interface IMenuMocks {
    // Called by "Open in this window".
    onOpenHere: jest.Mock;

    // Called by "Open in new window".
    onOpenInNewWindow: jest.Mock;

    // Called by a click that reaches the row.
    onRowClick: jest.Mock;

    // Called by a key that reaches the row.
    onRowKey: jest.Mock;

    // Called by a press of the mouse that reaches the row.
    onRowMouseDown: jest.Mock;
}

//
// Renders the menu for the repo graft inside a row that records the clicks and keys reaching it.
//
function renderMenu(): IMenuMocks {
    const mocks = {
        onOpenHere: jest.fn(),
        onOpenInNewWindow: jest.fn(),
        onRowClick: jest.fn(),
        onRowKey: jest.fn(),
        onRowMouseDown: jest.fn(),
    };
    render(createElement("div", null,
        createElement("div", {
            onClick: mocks.onRowClick,
            onKeyDown: mocks.onRowKey,
            onMouseDown: mocks.onRowMouseDown,
        }, createElement(RepoRowMenu, {
            repoName: "graft",
            dataId: "repo-menu",
            onOpenHere: mocks.onOpenHere,
            onOpenInNewWindow: mocks.onOpenInNewWindow,
        })),
        createElement("p", null, "Outside"),
    ));
    return mocks;
}

//
// Returns the menu's button.
//
function menuButton(): HTMLElement {
    return screen.getByLabelText("Open graft");
}

//
// Returns the open menu, or undefined while it is closed.
//
function openMenu(): HTMLElement | undefined {
    return document.querySelector<HTMLElement>("[data-id=\"repo-row-menu\"]") ?? undefined;
}

describe("RepoRowMenu", () => {
    test("its button opens the menu with both items, and the press and the click never reach the row", () => {
        const mocks = renderMenu();
        fireEvent.mouseDown(menuButton());
        expect(mocks.onRowMouseDown).not.toHaveBeenCalled();
        expect(menuButton().getAttribute("data-id")).toBe("repo-menu");
        expect(menuButton().getAttribute("aria-expanded")).toBe("false");
        fireEvent.click(menuButton());
        expect(menuButton().getAttribute("aria-expanded")).toBe("true");
        expect(screen.getByText("Open in this window").closest("[data-id=\"repo-row-menu-open-here\"]")).not.toBeNull();
        expect(screen.getByText("Open in new window").closest("[data-id=\"repo-row-menu-open-new-window\"]")).not.toBeNull();
        expect(mocks.onRowClick).not.toHaveBeenCalled();
    });

    test("Open in this window calls its callback and closes the menu", async () => {
        const mocks = renderMenu();
        fireEvent.click(menuButton());
        fireEvent.click(screen.getByText("Open in this window"));
        expect(mocks.onOpenHere).toHaveBeenCalledTimes(1);
        expect(mocks.onOpenInNewWindow).not.toHaveBeenCalled();
        await waitFor(() => expect(openMenu()).toBeUndefined());
    });

    test("Open in new window calls its callback and closes the menu", async () => {
        const mocks = renderMenu();
        fireEvent.click(menuButton());
        fireEvent.click(screen.getByText("Open in new window"));
        expect(mocks.onOpenInNewWindow).toHaveBeenCalledTimes(1);
        expect(mocks.onOpenHere).not.toHaveBeenCalled();
        await waitFor(() => expect(openMenu()).toBeUndefined());
    });

    test.each(["Escape", "Tab"])("%s closes the menu and puts the keyboard back on the button, and the key never reaches the row", async key => {
        const mocks = renderMenu();
        fireEvent.click(menuButton());
        fireEvent.keyDown(screen.getByText("Open in this window"), {
            key,
        });
        await waitFor(() => expect(openMenu()).toBeUndefined());
        expect(document.activeElement).toBe(menuButton());
        expect(mocks.onRowKey).not.toHaveBeenCalled();
    });

    test("another key in the menu leaves it open", () => {
        renderMenu();
        fireEvent.click(menuButton());
        fireEvent.keyDown(screen.getByText("Open in this window"), {
            key: "ArrowDown",
        });
        expect(openMenu()).not.toBeUndefined();
    });

    test("a second click on the button closes the menu", async () => {
        renderMenu();
        fireEvent.click(menuButton());
        fireEvent.click(menuButton());
        await waitFor(() => expect(openMenu()).toBeUndefined());
    });

    test("a click outside closes the menu, and a touch on the button itself leaves it to the button", async () => {
        renderMenu();
        fireEvent.click(menuButton());

        //
        // MUI's click-away listener starts listening after the menu has opened, on the next task.
        //
        await act(async () => {
            await new Promise(resolve => setTimeout(resolve, 0));
        });
        act(() => {
            fireEvent.touchEnd(menuButton());
        });
        expect(openMenu()).not.toBeUndefined();
        act(() => {
            fireEvent.mouseDown(screen.getByText("Outside"));
        });
        await waitFor(() => expect(openMenu()).toBeUndefined());
    });
});
