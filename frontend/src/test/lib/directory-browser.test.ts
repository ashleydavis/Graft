//
// Tests what the directory browser shows: the state after going into a directory and after each
// listing arrives or fails, a listing for a directory the user has left being dropped, the
// breadcrumbs of Unix and Windows paths and the tree laid out from the listings read.
//

import { IDirectoryListing, IListDirectoryError } from "../../lib/directories";
import { browsedDirectoryStateKey, browserStateAfterListing, browserStateAfterOpenedListing, browserStateAfterVisit, browserTree, crumbsOf, IDirectoryBrowserState, initialDirectoryBrowserState, listedDirectoryAt } from "../../lib/directory-browser";
import { err, ok } from "../../lib/result";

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
// The listing of /home/user/notes, with one directory inside it.
//
const notesListing: IDirectoryListing = {
    path: "/home/user/notes",
    parentPath: "/home/user",
    directories: [
        {
            name: "old",
            path: "/home/user/notes/old",
            isRepo: false,
        },
    ],
};

//
// The listing of /home/user/notes/old, with one repo inside it.
//
const oldListing: IDirectoryListing = {
    path: "/home/user/notes/old",
    parentPath: "/home/user/notes",
    directories: [
        {
            name: "site",
            path: "/home/user/notes/old/site",
            isRepo: true,
        },
    ],
};

//
// The browser on its first visit with /home/user read.
//
const homeState: IDirectoryBrowserState = browserStateAfterListing(browserStateAfterVisit(1), 1, ok(homeListing));

describe("browsedDirectoryStateKey", () => {
    test("sits under the directory browser's own key in the state file", () => {
        expect(browsedDirectoryStateKey).toBe("directoryBrowser.directory");
    });
});

describe("browserStateAfterVisit", () => {
    test("starts the visit with nothing read and nothing failed", () => {
        expect(initialDirectoryBrowserState.visit).toBe(0);
        expect(browserStateAfterVisit(3)).toEqual({
            visit: 3,
            listing: undefined,
            openedListings: new Map(),
            error: undefined,
            treeErrors: [],
        });
    });
});

describe("browserStateAfterListing", () => {
    test("keeps the listing of the directory gone into", () => {
        expect(homeState.listing).toBe(homeListing);
    });

    test("keeps why the directory could not be read", () => {
        const state = browserStateAfterListing(browserStateAfterVisit(1), 1, err({
            name: "TaskFailed",
            message: "Graft could not read the directory /locked because Graft has no permission to read it.",
        }));
        expect(state.listing).toBeUndefined();
        expect(state.error).toBe("Graft could not read the directory /locked because Graft has no permission to read it.");
    });

    test("drops a listing read for an earlier visit", () => {
        const state = browserStateAfterVisit(2);
        expect(browserStateAfterListing(state, 1, ok(homeListing))).toBe(state);
    });
});

describe("browserStateAfterOpenedListing", () => {
    test("keeps the listing of a directory opened in the tree by its full path", () => {
        const state = browserStateAfterOpenedListing(homeState, 1, ok(notesListing));
        expect(state.openedListings.get("/home/user/notes")).toBe(notesListing);
        expect(homeState.openedListings.size).toBe(0);
    });

    test("adds why a directory opened in the tree could not be read", () => {
        const error: IListDirectoryError = {
            name: "TaskFailed",
            message: "Graft could not read the directory /home/user/notes because it does not exist.",
        };
        const failure = err(error);
        const state = browserStateAfterOpenedListing(browserStateAfterOpenedListing(homeState, 1, failure), 1, failure);
        expect(state.treeErrors).toEqual([error.message, error.message]);
    });

    test("drops a listing read for an earlier visit", () => {
        expect(browserStateAfterOpenedListing(homeState, 0, ok(notesListing))).toBe(homeState);
    });
});

describe("crumbsOf", () => {
    test("splits a Unix path into its directories from the root", () => {
        expect(crumbsOf("/home/user")).toEqual([
            {
                name: "/",
                path: "/",
            },
            {
                name: "home",
                path: "/home",
            },
            {
                name: "user",
                path: "/home/user",
            },
        ]);
    });

    test("gives the root its own step alone", () => {
        expect(crumbsOf("/")).toEqual([
            {
                name: "/",
                path: "/",
            },
        ]);
    });

    test("splits a Windows path at \\, with the drive as its first step", () => {
        expect(crumbsOf("C:\\Users\\ash")).toEqual([
            {
                name: "C:",
                path: "C:\\",
            },
            {
                name: "Users",
                path: "C:\\Users",
            },
            {
                name: "ash",
                path: "C:\\Users\\ash",
            },
        ]);
    });

    test("joins a Windows drive's root with no second \\", () => {
        expect(crumbsOf("C:\\")).toEqual([
            {
                name: "C:",
                path: "C:\\",
            },
        ]);
    });

    test("splits a Windows network path, starting at \\", () => {
        expect(crumbsOf("\\\\server\\share")).toEqual([
            {
                name: "\\",
                path: "\\",
            },
            {
                name: "server",
                path: "\\server",
            },
            {
                name: "share",
                path: "\\server\\share",
            },
        ]);
    });
});

describe("browserTree", () => {
    test("has no items before the directory is read", () => {
        const tree = browserTree(browserStateAfterVisit(1));
        expect(tree.items).toEqual([]);
        expect(tree.directories.size).toBe(0);
    });

    test("lays out the directories inside the one being looked at, each standing for its full path", () => {
        const tree = browserTree(homeState);
        expect(tree.items).toEqual([
            {
                path: "graft",
                name: "graft",
                isDirectory: true,
                items: [],
            },
            {
                path: "notes",
                name: "notes",
                isDirectory: true,
                items: [],
            },
        ]);
        expect(tree.directories.get("graft")).toEqual(homeListing.directories[0]);
        expect(tree.directories.get("notes")?.path).toBe("/home/user/notes");
    });

    test("puts the directories of each opened directory under it, joining their tree paths with /", () => {
        const state = browserStateAfterOpenedListing(browserStateAfterOpenedListing(homeState, 1, ok(notesListing)), 1, ok(oldListing));
        const tree = browserTree(state);
        expect(tree.items[1].items).toEqual([
            {
                path: "notes/old",
                name: "old",
                isDirectory: true,
                items: [
                    {
                        path: "notes/old/site",
                        name: "site",
                        isDirectory: true,
                        items: [],
                    },
                ],
            },
        ]);
        expect(tree.directories.get("notes/old/site")).toEqual(oldListing.directories[0]);
    });

    test("leaves out the listing of a directory no longer in the tree", () => {
        const state = browserStateAfterOpenedListing(homeState, 1, ok(oldListing));
        const tree = browserTree(state);
        expect(tree.directories.size).toBe(2);
    });
});

describe("listedDirectoryAt", () => {
    test("returns the directory the item at the tree path stands for", () => {
        expect(listedDirectoryAt(browserTree(homeState), "notes")).toEqual(homeListing.directories[1]);
    });

    test("throws for a path with no item in the tree", () => {
        expect(() => listedDirectoryAt(browserTree(homeState), "missing")).toThrow("The directory browser's tree has no directory at missing, so the row cannot be opened. Pass a path from the tree browserTree laid out.");
    });
});
