//
// Tests the open repo's context: RepoProvider starts with no repo open, openRepo opens a repo, or
// another in place of the one open, for every component that reads it, openRepoWithCommits opens
// one with its commits showing, each open counts, closeRepo closes the repo, countSync counts each
// pull or push that ends and useRepo refuses to run outside a RepoProvider.
//

import { act, render, screen } from "@testing-library/react";
import { createElement, JSX } from "react";
import { RepoProvider, useRepo } from "../../components/repo-context";
import { RepoOpener } from "../repo-opener";

//
// Shows the open repo's path, or "No repo" while none is open, so a test can read what useRepo
// gives, with a button that opens the repo at "/repos/other".
//
function RepoReader(): JSX.Element {
    const { repoPath, openRepo } = useRepo();
    return createElement("div", null,
        createElement("p", {
            "data-id": "repo-path",
        }, repoPath ?? "No repo"),
        createElement("button", {
            onClick: () => openRepo("/repos/other"),
        }, "Open the other repo"),
    );
}

//
// Shows two readers of the open repo inside a RepoProvider, with the repo given opened through
// openRepo first, or none for undefined.
//
function renderReaders(repoPath: string | undefined): void {
    render(createElement(RepoProvider, {
        children: [
            createElement(RepoOpener, {
                key: "repo-opener",
                repoPath,
            }),
            createElement(RepoReader, {
                key: "first",
            }),
            createElement(RepoReader, {
                key: "second",
            }),
        ],
    }));
}

//
// Reads the text every reader shows for the open repo.
//
function shownRepoPaths(): string[] {
    return screen.getAllByText(/repos|No repo/, {
        selector: "[data-id=\"repo-path\"]",
    }).map(element => element.textContent ?? "");
}

//
// Calls openRepo with an empty path, to check RepoProvider refuses it.
//
function EmptyPathOpener(): JSX.Element {
    const { openRepo } = useRepo();
    return createElement("button", {
        onClick: () => openRepo(""),
    }, "Open no path");
}

describe("RepoProvider", () => {
    test("starts with no repo open", () => {
        renderReaders(undefined);
        expect(shownRepoPaths()).toEqual(["No repo", "No repo"]);
    });

    test("openRepo opens the repo in place of the one open before, for every reader", () => {
        renderReaders("/repos/graft");
        act(() => {
            screen.getAllByText("Open the other repo")[0].click();
        });
        expect(shownRepoPaths()).toEqual(["/repos/other", "/repos/other"]);
    });

    test("openRepo opens a repo when none was open", () => {
        renderReaders(undefined);
        act(() => {
            screen.getAllByText("Open the other repo")[1].click();
        });
        expect(shownRepoPaths()).toEqual(["/repos/other", "/repos/other"]);
    });

    test("openRepo refuses an empty path", () => {
        render(createElement(RepoProvider, {
            children: createElement(EmptyPathOpener),
        }));
        const button = screen.getByText("Open no path");
        const consoleError = jest.spyOn(console, "error").mockImplementation(() => {
        });
        const errors: Error[] = [];
        const recordError = (event: ErrorEvent): void => {
            errors.push(event.error);
            event.preventDefault();
        };
        window.addEventListener("error", recordError);
        act(() => {
            button.click();
        });
        window.removeEventListener("error", recordError);
        consoleError.mockRestore();
        expect(String(errors[0])).toBe("Error: openRepo was given an empty path, so there is no directory to open. Pass the path of the directory the user chose.");
    });
});

//
// Shows how the open repo was opened, with buttons that open a repo with its commits, open one
// without and close it.
//
function OpenedRepoReader(): JSX.Element {
    const { repoPath, openCount, showsCommitsAtStart, openRepo, openRepoWithCommits, closeRepo } = useRepo();
    return createElement("div", null,
        createElement("p", {
            "data-id": "opened-repo",
        }, `${repoPath ?? "No repo"} ${openCount} ${String(showsCommitsAtStart)}`),
        createElement("button", {
            onClick: () => openRepoWithCommits("/repos/graft"),
        }, "Open with commits"),
        createElement("button", {
            onClick: () => openRepo("/repos/graft"),
        }, "Open"),
        createElement("button", {
            onClick: closeRepo,
        }, "Close"),
    );
}

describe("RepoProvider's opening and closing", () => {
    test("counts each repo opened, whether it opened with its commits showing, and closes the repo", () => {
        render(createElement(RepoProvider, {
            children: createElement(OpenedRepoReader),
        }));
        const shown = (): string => screen.getByText(/repo/i, {
            selector: "[data-id=\"opened-repo\"]",
        }).textContent ?? "";
        expect(shown()).toBe("No repo 0 false");
        act(() => {
            screen.getByText("Open with commits").click();
        });
        expect(shown()).toBe("/repos/graft 1 true");
        act(() => {
            screen.getByText("Open").click();
        });
        expect(shown()).toBe("/repos/graft 2 false");
        act(() => {
            screen.getByText("Close").click();
        });
        expect(shown()).toBe("No repo 2 false");
    });
});

//
// Shows how many pulls and pushes have ended, with a button that counts one more, as the toolbar
// does when a pull or a push ends.
//
function SyncCountReader(): JSX.Element {
    const { syncCount, countSync } = useRepo();
    return createElement("div", null,
        createElement("p", {
            "data-id": "sync-count",
        }, `Synced ${syncCount}`),
        createElement("button", {
            onClick: countSync,
        }, "Count a sync"),
    );
}

describe("RepoProvider's sync count", () => {
    test("starts at zero and counts each pull or push that ends", () => {
        render(createElement(RepoProvider, {
            children: createElement(SyncCountReader),
        }));
        expect(screen.getByText(/Synced/).textContent).toBe("Synced 0");
        act(() => {
            screen.getByText("Count a sync").click();
        });
        act(() => {
            screen.getByText("Count a sync").click();
        });
        expect(screen.getByText(/Synced/).textContent).toBe("Synced 2");
    });
});

describe("useRepo", () => {
    test("refuses to run outside RepoProvider", () => {
        const consoleError = jest.spyOn(console, "error").mockImplementation(() => {
        });
        expect(() => render(createElement(RepoReader))).toThrow("useRepo was called outside RepoProvider, so there is no open repo to read. Render the component inside RepoProvider.");
        consoleError.mockRestore();
    });
});
