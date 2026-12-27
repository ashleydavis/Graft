//
// Tests the directory browser pane with a browser made of Jest mocks: "Reading…" while the
// directory is read, why it could not be read, the breadcrumbs with a button for each directory on
// the path, the Home directory and Up one directory buttons, the tree of directories with the Git
// icon and the menu on each repo, a click, Up, Down and Enter on a repo and on a directory that is
// not one, Backspace, opening a directory in the tree, the empty directory's text, why a directory
// opened in the tree could not be read and the active pane's border and keyboard focus.
// In test mode it checks the pane records its performance marks, on a fake of window.performance.
//

import { act, fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { installFakePerformance, leaveTestMode } from "../../../fake-performance";
import { IDirectoryListing } from "../../../../lib/directories";
import { browserStateAfterListing, browserStateAfterOpenedListing, browserStateAfterVisit, IDirectoryBrowserState } from "../../../../lib/directory-browser";
import { err, ok } from "../../../../lib/result";
import { activePaneClasses, inactivePaneClasses } from "../../../../pages/repo-explorer/components/active-pane-style";
import { DIRECTORY_TREE_DATA_ID, DirectoryBrowserPane, IDirectoryBrowserPaneProps } from "../../../../pages/repo-explorer/components/directory-browser-pane";
import { IDirectoryBrowser } from "../../../../pages/repo-explorer/components/directory-browser-state";

//
// The listing of /home/user: a repo and a directory that is not one.
//
const homeListing: IDirectoryListing = {
    path: "/home/user",
    parentPath: "/home",
    directories: [
        {
            name: "graft",
            path: "/home/user/graft",
            isRepo: true,
        },
        {
            name: "notes",
            path: "/home/user/notes",
            isRepo: false,
        },
    ],
};

//
// The browser with /home/user read.
//
const homeState = browserStateAfterListing(browserStateAfterVisit(1), 1, ok(homeListing));

//
// The mocks the pane calls.
//
interface IPaneMocks {
    // The browser's goTo.
    goTo: jest.Mock;

    // The browser's openDirectory.
    openDirectory: jest.Mock;

    // Called with a repo opened in this window.
    onOpenRepo: jest.Mock;

    // Called with a repo Up or Down selects.
    onSelectRepo: jest.Mock;

    // Called with a repo opened in a new window.
    onOpenRepoInNewWindow: jest.Mock;
}

//
// Renders the pane with the browser's state and whether it is active, and returns its mocks.
//
function renderPane(state: IDirectoryBrowserState, isActive: boolean): IPaneMocks {
    const mocks = {
        goTo: jest.fn(),
        openDirectory: jest.fn(),
        onOpenRepo: jest.fn(),
        onSelectRepo: jest.fn(),
        onOpenRepoInNewWindow: jest.fn(),
    };
    const browser: IDirectoryBrowser = {
        state,
        goTo: mocks.goTo,
        openDirectory: mocks.openDirectory,
    };
    render(createElement(DirectoryBrowserPane, {
        browser,
        isActive,
        onOpenRepo: mocks.onOpenRepo,
        onSelectRepo: mocks.onSelectRepo,
        onOpenRepoInNewWindow: mocks.onOpenRepoInNewWindow,
    }));
    return mocks;
}

//
// Builds the props the pane is rendered with, with a browser of Jest mocks of its own, for a test
// that renders the pane itself and so keeps the rerender handle. renderPane renders the pane and
// hands back the mocks it calls; this builds only the props.
//
function buildPaneProps(state: IDirectoryBrowserState, isActive: boolean): IDirectoryBrowserPaneProps {
    return {
        browser: {
            state,
            goTo: jest.fn(),
            openDirectory: jest.fn(),
        },
        isActive,
        onOpenRepo: jest.fn(),
        onSelectRepo: jest.fn(),
        onOpenRepoInNewWindow: jest.fn(),
    };
}

//
// Returns the element with the data-id, failing the test when there is none.
//
function elementWithDataId(dataId: string): HTMLElement {
    const element = document.querySelector<HTMLElement>(`[data-id="${dataId}"]`);
    expect(element).not.toBeNull();

    //
    // expect does not narrow the type, so the cast follows the check that the element exists.
    //
    return element as HTMLElement;
}

//
// Presses the key in the tree, with Ctrl held when asked.
//
function pressInTree(key: string, ctrlKey: boolean): void {
    fireEvent.keyDown(elementWithDataId(DIRECTORY_TREE_DATA_ID), {
        key,
        ctrlKey,
    });
}

describe("DirectoryBrowserPane", () => {
    test("shows Reading… in place of the breadcrumbs while the directory is read, with Up off and no tree", () => {
        renderPane(browserStateAfterVisit(1), false);
        expect(elementWithDataId("directory-browser-reading").textContent).toBe("Reading…");
        expect(document.querySelector("[data-id=\"directory-browser-crumbs\"]")).toBeNull();
        expect(document.querySelector(`[data-id="${DIRECTORY_TREE_DATA_ID}"]`)).toBeNull();
        expect(elementWithDataId("directory-browser-up").hasAttribute("disabled")).toBe(true);
        expect(elementWithDataId("directory-browser-heading").textContent).toBe("Directories");
    });

    test("shows why the directory could not be read, with no Reading…", () => {
        renderPane(browserStateAfterListing(browserStateAfterVisit(1), 1, err({
            name: "TaskFailed",
            message: "Graft could not read the directory /locked because Graft has no permission to read it.",
        })), false);
        expect(elementWithDataId("directory-browser-error").textContent).toBe("Graft could not read the directory /locked because Graft has no permission to read it.");
        expect(document.querySelector("[data-id=\"directory-browser-reading\"]")).toBeNull();
    });

    test("shows a button for each directory on the path, which goes to it, and the directory itself as text", () => {
        const mocks = renderPane(homeState, false);
        expect(elementWithDataId("directory-browser-crumbs").textContent).toBe("/homeuser");
        expect(elementWithDataId("directory-browser-current").textContent).toBe("user");
        fireEvent.click(elementWithDataId("directory-browser-crumb-0"));
        fireEvent.click(elementWithDataId("directory-browser-crumb-1"));
        expect(mocks.goTo.mock.calls).toEqual([["/"], ["/home"]]);
    });

    test("Home directory goes to the home directory and Up one directory to the directory above", () => {
        const mocks = renderPane(homeState, false);
        fireEvent.click(screen.getByLabelText("Home directory"));
        fireEvent.click(elementWithDataId("directory-browser-up"));
        expect(mocks.goTo.mock.calls).toEqual([[undefined], ["/home"]]);
    });

    test("turns Up one directory off at the root of the file system", () => {
        renderPane(browserStateAfterListing(browserStateAfterVisit(1), 1, ok({
            path: "/",
            parentPath: undefined,
            directories: [],
        })), false);
        expect(elementWithDataId("directory-browser-up").hasAttribute("disabled")).toBe(true);
        expect(elementWithDataId("directory-browser-empty").textContent).toBe("This directory has no directories inside it.");
    });

    test("shows the Git icon and the menu on a repo, and the folder with no menu on a directory that is not one", () => {
        renderPane(homeState, false);
        const repoRow = elementWithDataId(`${DIRECTORY_TREE_DATA_ID}-row-graft`);
        expect(repoRow.querySelector("svg[data-icon=\"git-alt\"]")).not.toBeNull();
        expect(repoRow.querySelector(`[data-id="directory-tree-menu-graft"]`)).not.toBeNull();
        const notesRow = elementWithDataId(`${DIRECTORY_TREE_DATA_ID}-row-notes`);
        expect(notesRow.querySelector("svg[data-icon=\"folder\"]")).not.toBeNull();
        expect(notesRow.querySelector("[data-id^=\"directory-tree-menu-\"]")).toBeNull();
    });

    test("a click on a repo opens it, and a click on a directory that is not one only selects it", () => {
        const mocks = renderPane(homeState, false);
        fireEvent.click(elementWithDataId(`${DIRECTORY_TREE_DATA_ID}-row-notes`));
        expect(mocks.onOpenRepo).not.toHaveBeenCalled();
        expect(mocks.goTo).not.toHaveBeenCalled();
        expect(elementWithDataId(`${DIRECTORY_TREE_DATA_ID}-row-notes`).classList.contains("Mui-selected")).toBe(true);
        fireEvent.click(elementWithDataId(`${DIRECTORY_TREE_DATA_ID}-row-graft`));
        expect(mocks.onOpenRepo).toHaveBeenCalledWith("/home/user/graft");
    });

    test("Down and Up onto a repo pass it on to show, while a directory that is not one leaves the page as it is", () => {
        const mocks = renderPane(homeState, true);
        pressInTree("ArrowDown", false);
        expect(mocks.onSelectRepo.mock.calls).toEqual([["/home/user/graft"]]);
        pressInTree("ArrowDown", false);
        expect(elementWithDataId(`${DIRECTORY_TREE_DATA_ID}-row-notes`).classList.contains("Mui-selected")).toBe(true);
        expect(mocks.onSelectRepo.mock.calls).toEqual([["/home/user/graft"]]);
        pressInTree("ArrowUp", false);
        expect(mocks.onSelectRepo.mock.calls).toEqual([["/home/user/graft"], ["/home/user/graft"]]);
        expect(mocks.onOpenRepo).not.toHaveBeenCalled();
        expect(mocks.goTo).not.toHaveBeenCalled();
    });

    test("Enter on a repo opens it and Enter on a directory that is not one goes into it", () => {
        const mocks = renderPane(homeState, false);
        pressInTree("ArrowDown", false);
        pressInTree("Enter", false);
        expect(mocks.onOpenRepo).toHaveBeenCalledWith("/home/user/graft");
        pressInTree("ArrowDown", false);
        pressInTree("Enter", false);
        expect(mocks.goTo).toHaveBeenCalledWith("/home/user/notes");
    });

    test("the repo's menu opens it in this window or in a new window", () => {
        const mocks = renderPane(homeState, false);
        fireEvent.click(elementWithDataId("directory-tree-menu-graft"));
        fireEvent.click(screen.getByText("Open in this window"));
        expect(mocks.onOpenRepo).toHaveBeenCalledWith("/home/user/graft");
        fireEvent.click(elementWithDataId("directory-tree-menu-graft"));
        fireEvent.click(screen.getByText("Open in new window"));
        expect(mocks.onOpenRepoInNewWindow).toHaveBeenCalledWith("/home/user/graft");
    });

    test("Backspace goes up a directory, and is left alone with a modifier held or at the root", () => {
        const mocks = renderPane(homeState, false);
        pressInTree("Backspace", true);
        pressInTree("x", false);
        expect(mocks.goTo).not.toHaveBeenCalled();
        pressInTree("Backspace", false);
        expect(mocks.goTo).toHaveBeenCalledWith("/home");
        document.body.innerHTML = "";
        const rootMocks = renderPane(browserStateAfterListing(browserStateAfterVisit(1), 1, ok({
            path: "/",
            parentPath: undefined,
            directories: homeListing.directories,
        })), false);
        pressInTree("Backspace", false);
        expect(rootMocks.goTo).not.toHaveBeenCalled();
    });

    test("opening a directory in the tree reads it by its full path, and its directories show under it", () => {
        const mocks = renderPane(homeState, false);
        fireEvent.click(elementWithDataId(`${DIRECTORY_TREE_DATA_ID}-toggle-notes`));
        expect(mocks.openDirectory).toHaveBeenCalledWith("/home/user/notes");
        document.body.innerHTML = "";
        renderPane(browserStateAfterOpenedListing(homeState, 1, ok({
            path: "/home/user/notes",
            parentPath: "/home/user",
            directories: [
                {
                    name: "site",
                    path: "/home/user/notes/site",
                    isRepo: true,
                },
            ],
        })), false);
        fireEvent.click(elementWithDataId(`${DIRECTORY_TREE_DATA_ID}-expand-all`));
        expect(elementWithDataId(`${DIRECTORY_TREE_DATA_ID}-row-notes/site`).querySelector("svg[data-icon=\"git-alt\"]")).not.toBeNull();
    });

    test("shows why each directory opened in the tree could not be read", () => {
        renderPane(browserStateAfterOpenedListing(homeState, 1, err({
            name: "TaskFailed",
            message: "Graft could not read the directory /home/user/notes because Graft has no permission to read it.",
        })), false);
        expect(elementWithDataId("directory-browser-tree-error").textContent).toBe("Graft could not read the directory /home/user/notes because Graft has no permission to read it.");
    });

    test("shows the active pane's border and gives its tree the keyboard while it is active", () => {
        renderPane(homeState, true);
        expect(elementWithDataId("directory-browser-pane").className).toContain(activePaneClasses);
        expect(document.activeElement).toBe(elementWithDataId(DIRECTORY_TREE_DATA_ID));
    });

    test("leaves the keyboard where it is while it is not active", () => {
        renderPane(homeState, false);
        expect(elementWithDataId("directory-browser-pane").className).toContain(inactivePaneClasses);
        expect(document.activeElement).toBe(document.body);
    });

    test("leaves the keyboard on the page while it is active and the directory is read", () => {
        renderPane(browserStateAfterVisit(1), true);
        act(() => undefined);
        expect(document.activeElement).toBe(document.body);
    });
});

describe("DirectoryBrowserPane performance marks", () => {
    afterEach(() => {
        leaveTestMode();
    });

    //
    // The listing of /home/user/notes, the directory opened in the tree, holding one directory.
    //
    const notesListing: IDirectoryListing = {
        path: "/home/user/notes",
        parentPath: "/home/user",
        directories: [
            {
                name: "site",
                path: "/home/user/notes/site",
                isRepo: true,
            },
        ],
    };

    test("records the pane and its rows once they are on the page, and a directory's once it is opened and read, in test mode", () => {
        const fake = installFakePerformance(true);
        const { rerender } = render(createElement(DirectoryBrowserPane, buildPaneProps(homeState, false)));
        expect(fake.marks.map(mark => mark.name)).toEqual([
            "directory-browser:pane-shown",
            "directory-browser:rows-shown",
        ]);
        fireEvent.click(elementWithDataId(`${DIRECTORY_TREE_DATA_ID}-toggle-notes`));
        expect(fake.marks.map(mark => mark.name)).toEqual([
            "directory-browser:pane-shown",
            "directory-browser:rows-shown",
            "directory-browser:directory-opened",
        ]);
        const openedState = browserStateAfterOpenedListing(homeState, 1, ok(notesListing));
        rerender(createElement(DirectoryBrowserPane, buildPaneProps(openedState, false)));
        expect(fake.marks.map(mark => mark.name)).toEqual([
            "directory-browser:pane-shown",
            "directory-browser:rows-shown",
            "directory-browser:directory-opened",
            "directory-browser:directory-rows-shown",
        ]);
    });

    test("records no performance mark outside test mode", () => {
        const fake = installFakePerformance(false);
        const { rerender } = render(createElement(DirectoryBrowserPane, buildPaneProps(homeState, false)));
        fireEvent.click(elementWithDataId(`${DIRECTORY_TREE_DATA_ID}-toggle-notes`));
        const openedState = browserStateAfterOpenedListing(homeState, 1, ok(notesListing));
        rerender(createElement(DirectoryBrowserPane, buildPaneProps(openedState, false)));
        expect(fake.marks).toEqual([]);
    });
});
