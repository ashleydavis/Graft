//
// Tests the directory browser's state through a component that shows it: where the browser starts,
// from the directory kept in the state file, the home directory when none is kept or the state file
// cannot be read, that each directory read is kept in the state file, that a failed write is
// logged, that going into a directory reads it, that a directory opened in the tree is read for the
// visit it was opened on and that a listing for a directory the user has left is dropped. Jest
// mocks lib/directories, so the tests end each read themselves.
//

import { act, render } from "@testing-library/react";
import { createElement, JSX } from "react";
import { IDirectoryListing, IListDirectoryError, IListDirectoryRequest, listDirectory } from "../../../../lib/directories";
import { browsedDirectoryStateKey } from "../../../../lib/directory-browser";
import { err, ok, Result } from "../../../../lib/result";
import { IDirectoryBrowser, listDirectoryTaskId, useDirectoryBrowser } from "../../../../pages/repo-explorer/components/directory-browser-state";
import { FakeTaskZiggy, installFakeTaskZiggy } from "../../../fake-ziggy";

jest.mock("../../../../lib/directories");

//
// The mock of listDirectory, which records each read and its callback.
//
const listDirectoryMock = listDirectory as jest.MockedFunction<typeof listDirectory>;

//
// The browser the last render of BrowserReader gave.
//
let browser: IDirectoryBrowser;

//
// Keeps the browser useDirectoryBrowser gives, so a test can read its state and call it.
//
function BrowserReader(): JSX.Element {
    browser = useDirectoryBrowser();
    return createElement("p", null, "Browser");
}

//
// Makes a listing of the path with no directories in it.
//
function listingOf(path: string): IDirectoryListing {
    return {
        path,
        parentPath: "/",
        directories: [],
    };
}

//
// Returns the request of the read at the index.
//
function requestAt(index: number): IListDirectoryRequest {
    return listDirectoryMock.mock.calls[index][0];
}

//
// Ends the read at the index with the result.
//
function endReadAt(index: number, result: Result<IDirectoryListing, IListDirectoryError>): void {
    act(() => {
        listDirectoryMock.mock.calls[index][1](result);
    });
}

//
// Installs a fake window.ziggy whose state file holds the kept directory, renders the reader and
// waits for the first read to start.
//
async function renderBrowser(kept: Promise<unknown>): Promise<FakeTaskZiggy> {
    const ziggy = installFakeTaskZiggy();
    (ziggy.getState as jest.Mock).mockReturnValue(kept);
    render(createElement(BrowserReader));
    await act(async () => {
        await Promise.allSettled([kept]);
    });
    return ziggy;
}

describe("useDirectoryBrowser", () => {
    beforeEach(() => {
        listDirectoryMock.mockReset();
    });

    test("starts in the directory kept in the state file, listing the home directory in its place when it has gone", async () => {
        const ziggy = await renderBrowser(Promise.resolve("/home/user/projects"));
        expect(ziggy.getState).toHaveBeenCalledWith(browsedDirectoryStateKey);
        expect(listDirectoryMock).toHaveBeenCalledTimes(1);
        expect(requestAt(0).path).toBe("/home/user/projects");
        expect(requestAt(0).listsHomeWhenMissing).toBe(true);
        expect(browser.state.listing).toBeUndefined();
        expect(browser.state.visit).toBe(1);
        endReadAt(0, ok(listingOf("/home/user/projects")));
        expect(browser.state.listing?.path).toBe("/home/user/projects");
        expect(ziggy.setState).toHaveBeenCalledWith(browsedDirectoryStateKey, "/home/user/projects");
    });

    test("starts in the home directory when no directory is kept", async () => {
        await renderBrowser(Promise.resolve(undefined));
        expect(requestAt(0).path).toBeUndefined();
        expect(requestAt(0).listsHomeWhenMissing).toBe(false);
    });

    test("starts in the home directory and logs why when the state file cannot be read", async () => {
        const consoleError = jest.spyOn(console, "error").mockImplementation(() => {
        });
        await renderBrowser(Promise.reject(new Error("NoState")));
        expect(requestAt(0).path).toBeUndefined();
        expect(consoleError).toHaveBeenCalledWith("Graft could not read the directory browsed to last from its state file at directoryBrowser.directory: Error: NoState. The directory browser starts in the home directory.");
        consoleError.mockRestore();
    });

    test("keeps why the directory could not be read, and saves no directory", async () => {
        const ziggy = await renderBrowser(Promise.resolve(undefined));
        endReadAt(0, err({
            name: "TaskFailed",
            message: "Graft could not find your home directory because HOME is not set.",
        }));
        expect(browser.state.error).toBe("Graft could not find your home directory because HOME is not set.");
        expect(ziggy.setState).not.toHaveBeenCalled();
    });

    test("logs why a directory read could not be saved in the state file", async () => {
        const ziggy = await renderBrowser(Promise.resolve(undefined));
        const consoleError = jest.spyOn(console, "error").mockImplementation(() => {
        });
        (ziggy.setState as jest.Mock).mockRejectedValue(new Error("ReadOnly"));
        endReadAt(0, ok(listingOf("/home/user")));
        await act(async () => {
            await Promise.resolve();
        });
        expect(consoleError).toHaveBeenCalledWith("Graft could not save the directory browsed to in its state file at directoryBrowser.directory: Error: ReadOnly. The directory browser starts in the directory last saved there next time.");
        consoleError.mockRestore();
    });

    test("goTo goes into the directory and reads it, and a listing for the directory left is dropped", async () => {
        await renderBrowser(Promise.resolve(undefined));
        act(() => {
            browser.goTo("/srv");
        });
        expect(requestAt(1).path).toBe("/srv");
        expect(requestAt(1).listsHomeWhenMissing).toBe(false);
        expect(browser.state.visit).toBe(2);
        endReadAt(0, ok(listingOf("/home/user")));
        expect(browser.state.listing).toBeUndefined();
        endReadAt(1, ok(listingOf("/srv")));
        expect(browser.state.listing?.path).toBe("/srv");
    });

    test("openDirectory reads a directory opened in the tree for the visit it was opened on", async () => {
        await renderBrowser(Promise.resolve(undefined));
        endReadAt(0, ok(listingOf("/home/user")));
        act(() => {
            browser.openDirectory("/home/user/notes");
        });
        expect(requestAt(1).path).toBe("/home/user/notes");
        expect(requestAt(1).listsHomeWhenMissing).toBe(false);
        endReadAt(1, ok(listingOf("/home/user/notes")));
        expect(browser.state.openedListings.get("/home/user/notes")?.path).toBe("/home/user/notes");
        act(() => {
            browser.openDirectory("/home/user/old");
            browser.goTo("/srv");
        });
        endReadAt(2, ok(listingOf("/home/user/old")));
        expect(browser.state.openedListings.size).toBe(0);
    });
});

describe("listDirectoryTaskId", () => {
    test("makes a list directory task id no other read shares", () => {
        expect(listDirectoryTaskId()).toMatch(/^list-directory-/);
        expect(listDirectoryTaskId()).not.toBe(listDirectoryTaskId());
    });
});
