//
// Tests the repo explorer page: renders it in a router with a fake window.ziggy made of Jest mocks,
// and checks that it opens on the repo details pane with the repo's name and path, and that its
// Commits link opens the commit pane, which queues the commits task for the repo, marks the list
// busy, then lists the commits or says why they could not be read. It also checks the columns:
// clicking a commit opens the commit details pane and highlights the commit, clicking a changed
// file opens the file pane and highlights the file and each pane closes, the commit pane with the
// panes to its right, and that the page scrolls each pane that opens into view, and each pane that
// Left, Escape or a click makes active.
// It presses the repo explorer's keys on the page and checks how they move the selection, change
// the active pane, open and close panes, and that they are left alone in a text box, outside the
// page and with Ctrl held. Ctrl+C copies the active pane's selected item, a commit's full hash or a
// file's path, copies nothing with no item selected and leaves the key to a text box and to text
// the user selected. Dates are checked against the browser's own locale and time zone, which
// the page passes on. The page reads the open repo from a RepoProvider: it shows the directory
// browser pane alone when no repo is open and reads another repo afresh when one is opened in its
// place, and reads the commits again each time a pull or a push from the toolbar ends. It checks
// the page starts with its panes, the directory browser pane first, because the
// breadcrumb trail names it. It checks a repo opened from the directory browser pane opens with its
// commits, that Left, Right and Escape move between the directory browser pane and the repo's panes
// and that Escape with only the repo details pane open closes the repo.
// Its Changes link opens the changes pane, which reads the working tree's changes, opens a changed
// file's pane on a click or on Enter, and stages or unstages a file and reads the changes again,
// with the file's pane following the file to the other list. Its close button closes it and its
// file's pane and makes the repo details pane active. The commit section's Cancel Commit button
// cancels a running commit, keeping the summary and the description with no error. The commit
// section commits the staged files with the typed summary and description, showing the Cancel
// Commit button with a spinner in place of the Commit button until the commit task ends, clears
// them and reads the changes again, or shows git's error text in an error toast and keeps them. A
// failed read of the commits or the changes shows its error in the pane's error row and in an
// error toast, and a failed stage in a toast alone. It checks the page puts a step in the
// breadcrumb trail for each open pane as panes open and close, and takes them out when it closes,
// and that it sets the layout's active pane as the active pane changes and clears it when it
// closes. It checks each pane with a pane to
// its right has a resize handle, which the keys and a double-click on it resize and reset with the
// width saved in the state file, and that the panes open at their saved widths.
// Each pane after the repo details pane opens and closes at once, with no animation: its column
// and content appear in the frame the pane opens and a closed pane's column is not kept drawn.
// Opening another commit or file keeps the commit details pane's or the file pane's column, so
// only its content changes.
// Each pane's maximise button and M make the pane fill the page with the other panes hidden, still
// drawn, and restore them. M is left to a text box and to a press with a modifier held. The
// maximised pane stays active, its keys work, and closing it puts the other panes back.
// Each pane's collapse button and C fold it into a strip with its title and the strip's restore
// button and C restore it. Left and Right move through a collapsed pane, whose strip shows the
// active pane's border, Up and Down still act on it, a pane that closes while collapsed opens again
// in full and C is left to a text box and to Shift, Ctrl, Alt and Cmd. The collapse button is hidden
// while a pane is maximised.
// It checks the page reads the repo's branches as it opens and shows their number on the repo
// details pane's Branches link, that the link opens the Branches pane listing them, or showing that
// they load, why they could not be read or that there are none and that a branch opens the same
// commit pane to its right, titled "Commits" and the branch, reading its first page from the branch
// alone, with the keys moving through the branches and Escape closing the panes one at a time.
// The page lists the repo's tags in the repo details pane from lib/tags, which Jest mocks here so the
// other tests see only the tasks their panes queue: it checks the page reads the tags when it opens,
// that a click, or Down and Enter, on a tag opens the tag pane in place of any other pane, that the
// keys move between the repo details pane and the tag pane, that Escape and the close button close
// it and that tags that could not be read show why.
// The commit pane's options drop-down reads the repo's branches when it opens, hiding a branch,
// showing only one and showing them all read the list afresh from the visible branches, its error
// shows and the pane shows every branch again each time it opens. The branch pane has the same
// options button, starting with only its branch visible, even after the commit pane hid a branch.
//

import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { createElement, JSX } from "react";
import type { IAddTask, ITaskCompletedEvent } from "ziggy";
import { ActivePaneContext } from "../../../components/active-pane";
import { PaneTrailContext } from "../../../components/pane-trail";
import { RepoProvider, useRepo } from "../../../components/repo-context";
import { ToastProvider } from "../../../components/toasts";
import { ITrailStep } from "../../../lib/breadcrumb-trail";
import { ICommit } from "../../../lib/commits";
import { formatDateTime } from "../../../lib/date-format";
import { IHorizontalEdges } from "../../../lib/pane-scroll";
import { browserColumnClass, pageWidthClass, paneEdgesWithMargin, RepoExplorerPage, scrollPaneIntoView, scrollPaneIntoViewAtOnce, startingExplorerState } from "../../../pages/repo-explorer";
import { COMMITS_LINK, initialRepoExplorerState, selectLink } from "../../../lib/repo-explorer";
import { openColumnClass } from "../../../pages/repo-explorer/components/animated-pane";
import { maximisedPaneClasses } from "../../../pages/repo-explorer/components/pane-width";
import { ok, err } from "../../../lib/result";
import { readTagDetails, readTags } from "../../../lib/tags";
import { IDirectoryListing, IListDirectoryError, listDirectory } from "../../../lib/directories";
import { Result } from "../../../lib/result";
import { activeFlatPaneClasses, activePaneClasses } from "../../../pages/repo-explorer/components/active-pane-style";
import { openRowClasses } from "../../../pages/repo-explorer/components/commit-list";
import { IFakeListLayout, installFakeListLayout } from "../../fake-list-layout";
import { installFakePerformance, leaveTestMode } from "../../fake-performance";
import { boxOfWidth } from "../../fake-box";
import { FakeTaskZiggy, installFakeTaskZiggy } from "../../fake-ziggy";
import { RepoOpener } from "../../repo-opener";

//
// lib/tags queues the tags task when the page opens. Jest mocks every function of it, so the tests
// of the other panes see only the tasks those panes queue, and the tests of the tags set what the
// mocks read.
//
jest.mock("../../../lib/tags");

//
// lib/directories queues the list directory task for the directory browser pane when the page
// opens. Jest mocks every function of it, so the tests see only the tasks the repo's panes queue,
// and the tests of the directory browser pane set what the mocks read.
//
jest.mock("../../../lib/directories");

//
// The router scrolls the window to the top when it shows a page. jsdom reports window.scrollTo as
// an error, so the tests replace it with a function that returns at once.
//
jest.spyOn(window, "scrollTo").mockImplementation(() => {
});

//
// Records the pane steps the page puts in the breadcrumb trail, in place of the layout that draws
// the trail.
//
const setPaneSteps = jest.fn();

//
// Records the active pane the page sets, in place of the layout that keeps it.
//
const setActivePane = jest.fn();

//
// The fake layout each test runs with, so the commit list has a height to draw its rows in.
//
let layout: IFakeListLayout;

//
// The pane layout a test laid out with layOutPanes, which is uninstalled after each test, or
// undefined when the test laid out none.
//
let paneRow: IPaneRowLayout | undefined;

//
// The page scrolls the active pane into view. jsdom leaves scrollIntoView undefined, because it
// lays out no page, so the tests put a Jest mock on every element that records which element it
// was called on and how.
//
const scrollIntoView = jest.fn();
Element.prototype.scrollIntoView = scrollIntoView;

beforeEach(() => {
    scrollIntoView.mockClear();
    setPaneSteps.mockClear();
    setActivePane.mockClear();
    layout = installFakeListLayout();
});

afterEach(() => {
    layout.uninstall();
    paneRow?.uninstall();
    paneRow = undefined;
});

//
// Reads the data-ids of the pane steps the page last put in the breadcrumb trail.
//
function lastPaneStepIds(): string[] {
    const calls = setPaneSteps.mock.calls;
    const steps: ITrailStep[] = calls[calls.length - 1][0];
    return steps.map(step => step.dataId);
}

//
// Reads the data-id of each pane the page scrolled into view and the edge it brought to the edge
// of the area the page is drawn in, as "<data-id> <inline>", in the order it scrolled them.
//
function scrolledPanes(): string[] {
    return scrollIntoView.mock.contexts.map((element, index) => {
        //
        // The cast is safe because the mock is only ever called as a method of an element, and a
        // type guard cannot narrow it because Jest types each context as unknown.
        //
        const dataId = paneInColumn(element as Element).getAttribute("data-id");
        return `${dataId} ${scrollIntoView.mock.calls[index][0].inline}`;
    });
}

//
// Lays the page's open panes out in a row across a 900 pixel area, as a browser would, in place
// of jsdom, which lays out no page and reports every edge at 0: the open pane at each index is 300
// pixels wide and starts 400 pixels to the right of the one before, the first at offsetPx from the
// area's left edge, with a 24 pixel scroll margin on each side, as the page's columns set. Every
// other element, the area the page is drawn in among them, spans the area.
// The test uninstalls the layout it returns once it ends, so the next test lays out nothing.
//
function layOutPanes(offsetPx: number): IPaneRowLayout {
    const clientWidth = jest.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(900);
    const edges = jest.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function placeInRow(this: Element): DOMRect {
        const paneLeft = paneLeftInRow(this, offsetPx);
        if (paneLeft === undefined) {
            return rectOf({
                left: 0,
                right: 900,
            });
        }
        return rectOf({
            left: paneLeft,
            right: paneLeft + 300,
        });
    });
    const margins = document.createElement("style");
    margins.textContent = "[data-id=\"repo-explorer-columns\"] > * { scroll-margin-left: 24px; scroll-margin-right: 24px; }";
    document.head.append(margins);
    return {
        uninstall(): void {
            clientWidth.mockRestore();
            edges.mockRestore();
            margins.remove();
        },
    };
}

//
// The pane layout layOutPanes installs, which a test uninstalls once it ends.
//
interface IPaneRowLayout {
    // Puts back jsdom's own edges, widths and scroll margins.
    uninstall(): void;
}

//
// Works out where layOutPanes puts the element's left edge: offsetPx plus 400 pixels for each open
// pane before it when the element is an open pane's column, or undefined for any other element.
//
function paneLeftInRow(element: Element, offsetPx: number): number | undefined {
    if (element.parentElement?.getAttribute("data-id") !== "repo-explorer-columns") {
        return undefined;
    }
    const openPanes = Array.from(element.parentElement.querySelectorAll(":scope > *"));
    const index = openPanes.indexOf(element);
    if (index === -1) {
        return undefined;
    }
    return offsetPx + index * 400;
}

//
// Finds the pane the page draws in the column: the column itself for the repo details pane, which
// the page draws on its own, or else the one pane the column holds.
//
function paneInColumn(column: Element): Element {
    if (column.hasAttribute("data-id")) {
        return column;
    }
    expect(column.firstElementChild).not.toBeNull();

    //
    // The cast is safe because the expect above fails the test on null, and a type guard cannot
    // narrow it because Jest's expect does not narrow the type.
    //
    return column.firstElementChild as Element;
}

//
// Lists the panes the page draws, from left to right.
//
function paneElements(): Element[] {
    return Array.from(elementWithDataId("repo-explorer-columns").children).map(column => paneInColumn(column));
}

//
// Shows a button that opens the repo at "/other-repo", as the open-repo action does, so a test can
// open another repo while the repo explorer page shows.
//
function OpenOtherRepoButton(): JSX.Element {
    const { openRepo } = useRepo();
    return createElement("button", {
        onClick: () => openRepo("/other-repo"),
    }, "Open the other repo");
}

//
// Shows a button that counts a pull or a push ending, as the toolbar does, so a test can check the
// page reads the commits again after one.
//
function CountSyncButton(): JSX.Element {
    const { countSync } = useRepo();
    return createElement("button", {
        onClick: countSync,
    }, "Count a sync");
}

//
// Shows the repo explorer page as the only page of a router, as the app does, inside a RepoProvider
// with the repo the test gives open, or none for undefined, beside a button that opens another
// repo and a button that counts a pull or a push ending. The layout's PaneTrailContext and
// ActivePaneContext around the router give the page the setPaneSteps and setActivePane mocks.
//
function renderRepoExplorerPage(repoPath: string | undefined): void {
    const rootRoute = createRootRoute();
    const pageRoute = createRoute({
        getParentRoute: () => rootRoute,
        path: "/",
        component: (): JSX.Element => createElement("div", null,
            createElement(OpenOtherRepoButton),
            createElement(CountSyncButton),
            createElement(RepoExplorerPage),
        ),
    });
    const router = createRouter({
        routeTree: rootRoute.addChildren([pageRoute]),
        history: createMemoryHistory({
            initialEntries: ["/"],
        }),
    });
    render(createElement(RepoProvider, {
        children: [
            createElement(RepoOpener, {
                key: "repo-opener",
                repoPath,
            }),
            createElement(PaneTrailContext.Provider, {
                key: "pane-trail",
                value: {
                    setPaneSteps,
                },
                children: createElement(ActivePaneContext.Provider, {
                    value: {
                        setActivePane,
                    },
                    children: createElement(ToastProvider, {
                        children: createElement(RouterProvider, {
                            router,
                        }),
                    }),
                }),
            }),
        ],
    }));
}

//
// Waits for the repo details pane's Commits link, which the router draws after the first render,
// and clicks it, as a user does, which opens the commit pane.
//
async function clickCommitsLink(): Promise<void> {
    fireEvent.click(await screen.findByText("Commits"));
}

//
// Waits for the commit list to be marked busy, which it is while a page of commits is read, and
// returns the list.
//
async function findBusyCommitList(): Promise<Element> {
    return waitFor(() => {
        const list = elementWithDataId("commit-list");
        expect(list.getAttribute("aria-busy")).toBe("true");
        return list;
    });
}

//
// Lists the indexes of window.ziggy's addTask calls for the tasks the panes queue, leaving out the
// branches tasks the page queues for the repo details pane, so a test counts and ends the panes'
// tasks in the order they were queued. Each task registers its own listener at the same index.
//
function paneTaskIndexes(ziggy: FakeTaskZiggy): number[] {
    const calls: IAddTask[][] = (ziggy.addTask as jest.Mock).mock.calls;
    const indexes: number[] = [];
    calls.forEach((call, index) => {
        if (call[0].taskType !== "branches") {
            indexes.push(index);
        }
    });
    return indexes;
}

//
// Reads the task a pane queued at the index among the panes' tasks.
//
function paneTask(ziggy: FakeTaskZiggy, index: number): IAddTask {
    return (ziggy.addTask as jest.Mock).mock.calls[paneTaskIndexes(ziggy)[index]][0];
}

//
// Reads the listener the task a pane queued at the index among the panes' tasks registered.
//
function paneTaskListener(ziggy: FakeTaskZiggy, index: number): (event: ITaskCompletedEvent) => void {
    return (ziggy.onTaskCompleted as jest.Mock).mock.calls[paneTaskIndexes(ziggy)[index]][0];
}

//
// Lists the positions among the panes' tasks of the tasks of the type, in the order they were
// queued, so a test finds the commits tasks among the commit details tasks Up and Down queue.
//
function paneTaskPositionsOfType(ziggy: FakeTaskZiggy, taskType: string): number[] {
    const positions: number[] = [];
    paneTaskIndexes(ziggy).forEach((callIndex, position) => {
        const task: IAddTask = (ziggy.addTask as jest.Mock).mock.calls[callIndex][0];
        if (task.taskType === taskType) {
            positions.push(position);
        }
    });
    return positions;
}

//
// Counts the tasks the panes have queued.
//
function paneTaskCount(ziggy: FakeTaskZiggy): number {
    return paneTaskIndexes(ziggy).length;
}

//
// Ends the commits task the page queued, as the backend does, with the result.
//
function completeTask(ziggy: FakeTaskZiggy, result: ITaskCompletedEvent["result"]): void {
    const task: IAddTask = paneTask(ziggy, 0);
    const onTaskCompleted = paneTaskListener(ziggy, 0);
    act(() => {
        onTaskCompleted({
            taskId: task.taskId,
            result: {
                ...result,
                taskId: task.taskId,
            },
        });
    });
}

//
// Ends the task a pane queued at the index among the panes' tasks, as the backend does, with the
// outputs.
//
function completeTaskAt(ziggy: FakeTaskZiggy, index: number, outputs: ITaskCompletedEvent["result"]["outputs"]): void {
    const task: IAddTask = paneTask(ziggy, index);
    const onTaskCompleted = paneTaskListener(ziggy, index);
    act(() => {
        onTaskCompleted({
            taskId: task.taskId,
            result: {
                taskId: task.taskId,
                status: "succeeded",
                outputs,
                type: task.taskType,
                inputs: null,
            },
        });
    });
}

//
// Finds the element with the data-id, failing the test when the page does not show it.
//
function elementWithDataId(dataId: string): Element {
    const element = document.querySelector(`[data-id="${dataId}"]`);
    expect(element).not.toBeNull();

    //
    // The cast is safe because the expect above fails the test on null, and a type guard cannot
    // narrow it because Jest's expect does not narrow the type.
    //
    return element as Element;
}

//
// The commit as the commits and commit details tasks give it.
//
const commitJson = {
    hash: "1111111111111111111111111111111111111111",
    parentHashes: [],
    refs: ["HEAD -> main"],
    authorName: "Ada Author",
    authorEmail: "ada@example.com",
    authorDate: "2026-01-01T00:00:00Z",
    committerName: "Ada Author",
    committerEmail: "ada@example.com",
    committerDate: "2026-01-01T00:00:00Z",
    title: "The first commit",
    description: "",
};

//
// Shows the repo explorer page, clicks its Commits link, lists the commit, clicks it and ends its
// commit details task with README.md as its one changed file.
//
async function openCommitDetails(ziggy: FakeTaskZiggy): Promise<void> {
    renderRepoExplorerPage("/repo");
    await clickCommitsLink();
    await findBusyCommitList();
    completeTaskAt(ziggy, 0, {
        commits: [commitJson],
    });
    fireEvent.click(await screen.findByText("The first commit"));
    completeTaskAt(ziggy, 1, {
        commit: commitJson,
        changedFiles: [{
            status: "A",
            path: "README.md",
            linesAdded: 1,
            linesDeleted: 0,
            isBinary: false,
        }],
    });
}

//
// A commit to list.
//
const commit: ICommit = {
    hash: "1111111111111111111111111111111111111111",
    parentHashes: [],
    refs: ["HEAD -> main"],
    authorName: "Ada Author",
    authorEmail: "ada@example.com",
    authorDate: new Date("2026-01-01T00:00:00Z"),
    committerName: "Ada Author",
    committerEmail: "ada@example.com",
    committerDate: new Date("2026-01-01T00:00:00Z"),
    title: "The first commit",
    description: "",
};

//
// A second commit to list, below the first.
//
const secondCommitJson = {
    ...commitJson,
    hash: "2222222222222222222222222222222222222222",
    refs: [],
    title: "The second commit",
};

//
// Shows the repo explorer page, opens the commit pane with the keys, Down and Enter on the Commits
// link, and lists both commits, with the commit pane active and no commit selected or open.
//
async function listTwoCommits(ziggy: FakeTaskZiggy): Promise<void> {
    renderRepoExplorerPage("/repo");
    await screen.findByText("Commits");
    pressKey("ArrowDown");
    pressKey("Enter");
    await findBusyCommitList();
    completeTaskAt(ziggy, 0, {
        commits: [commitJson, secondCommitJson],
    });
    await screen.findByText("The second commit");
}

//
// Ends the commit details task the page queued at the index among the panes' tasks, with
// README.md and notes.txt as the commit's changed files.
//
function completeCommitDetails(ziggy: FakeTaskZiggy, index: number): void {
    completeTaskAt(ziggy, index, {
        commit: commitJson,
        changedFiles: [
            {
                status: "A",
                path: "README.md",
                linesAdded: 1,
                linesDeleted: 0,
                isBinary: false,
            },
            {
                status: "M",
                path: "notes.txt",
                linesAdded: 1,
                linesDeleted: 1,
                isBinary: false,
            },
        ],
    });
}

//
// Presses the key with the focus where it is, on the repo explorer page once it has opened, as a
// user does.
//
function pressKey(key: string): void {
    act(() => {
        fireEvent.keyDown(document.activeElement ?? document.body, {
            key,
        });
    });
}

//
// Returns true when the element with the data-id is drawn with MaterialUI's selection styling.
//
function isSelected(dataId: string): boolean {
    return elementWithDataId(dataId).className.includes("Mui-selected");
}

//
// Returns the data-ids of the open panes whose border is in the style guide's active pane colour,
// graft.css's --color-select-pane, so a test reads which pane is active. The file pane marks it
// with the classes of activeFlatPaneClass.
//
function activePaneIds(): (string | null)[] {
    return paneElements()
        .filter(pane => pane instanceof HTMLElement && (pane.className.includes(activePaneClasses) || pane.className.includes(activeFlatPaneClasses)))
        .map(pane => pane.getAttribute("data-id"));
}

describe("RepoExplorerPage", () => {
    test("shows only the directory browser pane, as the active pane, and queues no task for a repo while no repo is open", async () => {
        const ziggy = installFakeTaskZiggy();
        renderRepoExplorerPage(undefined);
        const browserPane = await screen.findByLabelText("Directory browser");
        expect(browserPane.getAttribute("data-id")).toBe("directory-browser-pane");
        expect(browserPane.className).toContain(activePaneClasses);
        expect(document.querySelector("[data-id=\"repo-explorer-columns\"]")).toBeNull();
        expect(ziggy.addTask).not.toHaveBeenCalled();
        expect(setActivePane).toHaveBeenLastCalledWith("directory-browser-pane");
    });

    test("shows no page heading and no About link while no repo is open, because the breadcrumb trail names its panes", async () => {
        installFakeTaskZiggy();
        renderRepoExplorerPage(undefined);
        await screen.findByLabelText("Directory browser");
        expect(elementWithDataId("repo-explorer-page").querySelector("h1")).toBeNull();
        expect(elementWithDataId("repo-explorer-page").querySelector("a")).toBeNull();
        expect(screen.queryByText("Repo explorer")).toBeNull();
        expect(screen.queryByText("About")).toBeNull();
    });

    test("shows no page heading and no About link while a repo is open, because the breadcrumb trail names its panes", async () => {
        installFakeTaskZiggy();
        renderRepoExplorerPage("/repos/graft");
        await screen.findByText("/repos/graft");
        expect(elementWithDataId("repo-explorer-page").querySelector("h1")).toBeNull();
        expect(elementWithDataId("repo-explorer-page").querySelector("a[href=\"/about\"]")).toBeNull();
        expect(screen.queryByText("Repo explorer")).toBeNull();
        expect(screen.queryByText("About")).toBeNull();
        const row = elementWithDataId("repo-explorer-page").firstElementChild;
        expect(row?.firstElementChild?.firstElementChild).toBe(elementWithDataId("directory-browser-pane"));
        expect(row?.lastElementChild).toBe(elementWithDataId("repo-explorer-columns"));
    });

    test("opens on the repo details pane alone, with the repo's name and path and the Commits link, and queues no task for the panes to its right", async () => {
        const ziggy = installFakeTaskZiggy();
        renderRepoExplorerPage("/repos/graft");
        expect((await screen.findByText("/repos/graft")).closest("[data-id=\"repo-details-path\"]")).not.toBeNull();
        expect(elementWithDataId("repo-details-name").textContent).toBe("graft");
        expect(elementWithDataId("repo-details-heading").textContent).toBe("Repograft");
        expect(elementWithDataId("repo-details-commits").textContent).toBe("Commits");
        const paneIds = paneElements().map(pane => pane.getAttribute("data-id"));
        expect(paneIds).toEqual(["repo-details-pane"]);
        expect(paneTaskCount(ziggy)).toBe(0);
    });

    test("opens the commit pane to the right of the repo details pane when the Commits link is clicked", async () => {
        installFakeTaskZiggy();
        renderRepoExplorerPage("/repo");
        await clickCommitsLink();
        await findBusyCommitList();
        const paneIds = paneElements().map(pane => pane.getAttribute("data-id"));
        expect(paneIds).toEqual(["repo-details-pane", "commit-pane"]);
        expect(elementWithDataId("repo-details-commits").className).toContain(openRowClasses);
        expect(isSelected("repo-details-commits")).toBe(true);
        expect(elementWithDataId("repo-details-commits").getAttribute("aria-current")).toBe("true");
    });

    test("reads the repo opened in place of the one shown, with only the repo details pane open", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        expect(elementWithDataId("changed-file-README.md").textContent).toContain("README.md");
        fireEvent.click(screen.getByText("Open the other repo"));
        expect((await screen.findByText("/other-repo")).closest("[data-id=\"repo-details-path\"]")).not.toBeNull();
        expect(document.querySelector("[data-id=\"commit-pane\"]")).toBeNull();
        expect(document.querySelector("[data-id=\"changed-file-README.md\"]")).toBeNull();
        await clickCommitsLink();
        expect((await findBusyCommitList()).children.length).toBe(0);
        const task: IAddTask = paneTask(ziggy, paneTaskCount(ziggy) - 1);
        expect(task.taskType).toBe("commits");
        expect(task.data).toEqual({
            repoPath: "/other-repo",
            pageSize: 50,
            start: null,
            refNames: null,
        });
    });

    test("queues the commits task for the repo's first page and marks the empty list busy", async () => {
        const ziggy = installFakeTaskZiggy();
        renderRepoExplorerPage("/repo");
        await clickCommitsLink();
        expect((await findBusyCommitList()).children.length).toBe(0);
        const task: IAddTask = paneTask(ziggy, 0);
        expect(task.taskType).toBe("commits");
        expect(task.data).toEqual({
            repoPath: "/repo",
            pageSize: 50,
            start: null,
            refNames: null,
        });
    });

    test("lists the commits once the task has read them", async () => {
        const ziggy = installFakeTaskZiggy();
        renderRepoExplorerPage("/repo");
        await clickCommitsLink();
        await findBusyCommitList();
        completeTask(ziggy, {
            taskId: "",
            status: "succeeded",
            outputs: {
                commits: [{
                    hash: commit.hash,
                    parentHashes: [],
                    refs: ["HEAD -> main"],
                    authorName: "Ada Author",
                    authorEmail: "ada@example.com",
                    authorDate: "2026-01-01T00:00:00Z",
                    committerName: "Ada Author",
                    committerEmail: "ada@example.com",
                    committerDate: "2026-01-01T00:00:00Z",
                    title: "The first commit",
                    description: "",
                }],
            },
            type: "commits",
            inputs: null,
        });
        expect((await screen.findByText("The first commit")).closest("li")?.getAttribute("data-id")).toBe(`commit-${commit.hash}`);
        //
        // With no saved choice the badges show and the author, date and short hash do not, and the
        // badge column holds a hidden copy of the badges it measures, so "main" is in it twice.
        //
        expect(elementWithDataId(`commit-${commit.hash}`).textContent).toBe("The first commitmainmain");
    });

    test("turning a column's switch on in the options drop-down shows the column in every row and saves the choice", async () => {
        const ziggy = installFakeTaskZiggy();
        renderRepoExplorerPage("/repo");
        await clickCommitsLink();
        await findBusyCommitList();
        completeTask(ziggy, {
            taskId: "",
            status: "succeeded",
            outputs: {
                commits: [{
                    hash: commit.hash,
                    parentHashes: [],
                    refs: ["HEAD -> main"],
                    authorName: "Ada Author",
                    authorEmail: "ada@example.com",
                    authorDate: "2026-01-01T00:00:00Z",
                    committerName: "Ada Author",
                    committerEmail: "ada@example.com",
                    committerDate: "2026-01-01T00:00:00Z",
                    title: "The first commit",
                    description: "",
                }],
            },
            type: "commits",
            inputs: null,
        });
        expect(elementWithDataId(`commit-${commit.hash}`).textContent).toBe("The first commitmainmain");
        fireEvent.click(elementWithDataId("commit-pane-options"));
        const authorToggle = document.querySelector<HTMLInputElement>("[data-id=\"commit-pane-options-toggle-column-author\"]");
        expect(authorToggle?.checked).toBe(false);
        //
        // The cast is safe because the expect above fails the test on null, and a type guard cannot
        // narrow it because Jest's expect does not narrow the type.
        //
        fireEvent.click(authorToggle as HTMLInputElement);
        expect(elementWithDataId(`commit-${commit.hash}`).textContent).toBe("The first commitmainmainAda Author");
        expect(ziggy.setState).toHaveBeenCalledWith("commits.columns.author", true);
    });

    test("says why the commits could not be read when the task failed", async () => {
        const ziggy = installFakeTaskZiggy();
        renderRepoExplorerPage("/repo");
        await clickCommitsLink();
        await findBusyCommitList();
        completeTask(ziggy, {
            taskId: "",
            status: "failed",
            errorMessage: "Running git log failed.",
            type: "commits",
            inputs: null,
        });
        expect((await screen.findByText("Running git log failed.", {
            selector: "[data-id=\"commits-error\"]",
        })).textContent).toBe("Running git log failed.");
        expect(elementWithDataId("error-toast-text").textContent).toBe("Running git log failed.");
    });

    test("opens the commit details pane to the right of the commit pane when a commit is clicked", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        const task: IAddTask = paneTask(ziggy, 1);
        expect(task.taskType).toBe("commit-details");
        const paneIds = paneElements().map(pane => pane.getAttribute("data-id"));
        expect(paneIds).toEqual(["repo-details-pane", "commit-pane", "commit-details-pane"]);
        expect(elementWithDataId(`commit-${commitJson.hash}`).className).toContain(openRowClasses);
        expect(elementWithDataId(`commit-${commitJson.hash}`).className).toContain("Mui-selected");
        expect(elementWithDataId("commit-details-row").textContent).toBe("Commit details");
        expect(document.querySelector("[data-id=\"commit-details-author\"]")).toBeNull();
    });

    test("opens the Commit details pane with the commit it read when the Commit details row is clicked, in place of the file pane", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("changed-file-README.md"));
        expect(paneElements().map(pane => pane.getAttribute("data-id"))).toEqual(["repo-details-pane", "commit-pane", "commit-details-pane", "file-pane"]);
        fireEvent.click(elementWithDataId("commit-details-row"));
        expect(paneTaskCount(ziggy)).toBe(3);
        expect(paneElements().map(pane => pane.getAttribute("data-id"))).toEqual(["repo-details-pane", "commit-pane", "commit-details-pane", "commit-info-pane"]);
        expect(isSelected("commit-details-row")).toBe(true);
        expect(elementWithDataId("commit-details-row").getAttribute("aria-current")).toBe("true");
        expect(activePaneIds()).toEqual(["commit-details-pane"]);
        expect(elementWithDataId("commit-details-title").textContent).toBe("The first commit");
        expect(elementWithDataId("commit-details-author").textContent).toContain(formatDateTime(commit.authorDate, Intl.DateTimeFormat().resolvedOptions()));
        expect(elementWithDataId("commit-details-hash").textContent).toBe(commitJson.hash);
        fireEvent.click(elementWithDataId("changed-file-README.md"));
        expect(paneElements().map(pane => pane.getAttribute("data-id"))).toEqual(["repo-details-pane", "commit-pane", "commit-details-pane", "file-pane"]);
        expect(isSelected("commit-details-row")).toBe(false);
    });

    test("the Commit details pane's collapse and maximise buttons collapse and maximise it", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("commit-details-row"));
        fireEvent.click(elementWithDataId("commit-info-pane-collapse"));
        expect(document.querySelector("[data-id=\"commit-info-pane-strip\"]")).not.toBeNull();
        fireEvent.click(elementWithDataId("commit-info-pane-restore"));
        fireEvent.click(elementWithDataId("commit-info-maximise"));
        expect(elementWithDataId("commit-info-maximise").getAttribute("aria-label")).toBe("Restore the pane");
    });

    test("closes the Commit details pane with its close button and makes the commit details pane active", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("commit-details-row"));
        fireEvent.click(elementWithDataId("commit-info-heading"));
        expect(activePaneIds()).toEqual(["commit-info-pane"]);
        fireEvent.click(elementWithDataId("commit-info-close"));
        expect(document.querySelector("[data-id=\"commit-info-pane\"]")).toBeNull();
        expect(activePaneIds()).toEqual(["commit-details-pane"]);
        expect(isSelected("commit-details-row")).toBe(true);
    });

    test("opens the file pane to the right of the commit details pane when a changed file is clicked", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("changed-file-README.md"));
        const task: IAddTask = paneTask(ziggy, 2);
        expect(task.taskType).toBe("file-diff");
        expect(task.data).toEqual({
            repoPath: "/repo",
            hash: commitJson.hash,
            path: "README.md",
        });
        completeTaskAt(ziggy, 2, {
            diff: "+# Test repo\n",
        });
        expect(elementWithDataId("file-diff").textContent).toContain("# Test repo");
        const paneIds = paneElements().map(pane => pane.getAttribute("data-id"));
        expect(paneIds).toEqual(["repo-details-pane", "commit-pane", "commit-details-pane", "file-pane"]);
        expect(elementWithDataId("changed-file-README.md").className).toContain("Mui-selected");
    });

    test("scrolls the commit details pane into view when it opens, then the file pane, smoothly", async () => {
        paneRow = layOutPanes(24);
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("changed-file-README.md"));
        expect(scrolledPanes()).toEqual(["commit-details-pane end", "file-pane end"]);
        expect(scrollIntoView).toHaveBeenCalledWith({
            behavior: "smooth",
            block: "nearest",
            inline: "end",
        });
    });

    test("scrolls nothing while only the repo details pane is open", async () => {
        installFakeTaskZiggy();
        renderRepoExplorerPage("/repo");
        await screen.findByText("/repo");
        expect(scrollIntoView).not.toHaveBeenCalled();
    });

    test("closes the file pane, then the commit details pane", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("changed-file-README.md"));
        fireEvent.click(elementWithDataId("file-pane-close"));
        expect(document.querySelector("[data-id=\"file-pane\"]")).toBeNull();
        fireEvent.click(elementWithDataId("commit-details-close"));
        expect(document.querySelector("[data-id=\"commit-details-pane\"]")).toBeNull();
        expect(elementWithDataId(`commit-${commitJson.hash}`).textContent).toContain("The first commit");
    });

    test("closes the file pane with the commit details pane", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("changed-file-README.md"));
        expect(screen.getByText("Loading the diff.").getAttribute("data-id")).toBe("file-diff-loading");
        fireEvent.click(elementWithDataId("commit-details-close"));
        expect(screen.queryByText("Loading the diff.")).toBeNull();
        expect(document.querySelector("[data-id=\"changed-file-README.md\"]")).toBeNull();
    });

    test("closes the commit pane and the panes to its right with its close button and makes the repo details pane active", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("changed-file-README.md"));
        expect(lastPaneStepIds()).toEqual(["breadcrumb-pane-commits", "breadcrumb-pane-commit", "breadcrumb-pane-file"]);
        fireEvent.click(elementWithDataId("commit-pane-close"));
        expect(document.querySelector("[data-id=\"commit-pane\"]")).toBeNull();
        expect(document.querySelector("[data-id=\"commit-details-pane\"]")).toBeNull();
        expect(document.querySelector("[data-id=\"file-pane\"]")).toBeNull();
        expect(activePaneIds()).toEqual(["repo-details-pane"]);
        expect(isSelected("repo-details-commits")).toBe(true);
        expect(lastPaneStepIds()).toEqual([]);
    });

    test("closes the file pane when a commit is clicked, so it opens without a file", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("changed-file-README.md"));
        expect(screen.getByText("Loading the diff.").getAttribute("data-id")).toBe("file-diff-loading");
        fireEvent.click(elementWithDataId(`commit-${commitJson.hash}`));
        expect(screen.queryByText("Loading the diff.")).toBeNull();
        expect(elementWithDataId("changed-file-README.md").className).not.toContain("Mui-selected");
    });
});

describe("RepoExplorerPage breadcrumb trail", () => {
    test("puts a step in the trail for each pane as the commit pane, a commit and a file open and close", async () => {
        const ziggy = installFakeTaskZiggy();
        renderRepoExplorerPage("/repo");
        await screen.findByText("Commits");
        expect(lastPaneStepIds()).toEqual([]);
        await clickCommitsLink();
        expect(lastPaneStepIds()).toEqual(["breadcrumb-pane-commits"]);
        completeTaskAt(ziggy, 0, {
            commits: [commitJson],
        });
        fireEvent.click(await screen.findByText("The first commit"));
        expect(lastPaneStepIds()).toEqual(["breadcrumb-pane-commits", "breadcrumb-pane-commit"]);
        completeTaskAt(ziggy, 1, {
            commit: commitJson,
            changedFiles: [{
                status: "A",
                path: "docs/README.md",
                linesAdded: 1,
                linesDeleted: 0,
                isBinary: false,
            }],
        });
        fireEvent.click(await screen.findByText("README.md"));
        const calls = setPaneSteps.mock.calls;
        expect(calls[calls.length - 1][0]).toEqual([
            {
                label: "Commits",
                tooltip: "Commits",
                dataId: "breadcrumb-pane-commits",
                options: [],
            },
            {
                label: "1111111",
                tooltip: "1111111111111111111111111111111111111111",
                dataId: "breadcrumb-pane-commit",
                options: [],
            },
            {
                label: "README.md",
                tooltip: "docs/README.md",
                dataId: "breadcrumb-pane-file",
                options: [],
            },
        ]);
        fireEvent.click(screen.getByLabelText("Close file diff"));
        expect(lastPaneStepIds()).toEqual(["breadcrumb-pane-commits", "breadcrumb-pane-commit"]);
    });

    test("puts a Commit details step in the trail after the commit's step while the Commit details pane is open", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("commit-details-row"));
        const calls = setPaneSteps.mock.calls;
        expect(calls[calls.length - 1][0][2]).toEqual({
            label: "Commit details",
            tooltip: "Commit details",
            dataId: "breadcrumb-pane-commit-details",
            options: [],
        });
        expect(lastPaneStepIds()).toEqual(["breadcrumb-pane-commits", "breadcrumb-pane-commit", "breadcrumb-pane-commit-details"]);
        fireEvent.click(elementWithDataId("commit-info-close"));
        expect(lastPaneStepIds()).toEqual(["breadcrumb-pane-commits", "breadcrumb-pane-commit"]);
    });

    test("puts the changes pane and its open file in the trail", async () => {
        const ziggy = installFakeTaskZiggy();
        await openChanges(ziggy);
        expect(lastPaneStepIds()).toEqual(["breadcrumb-pane-changes"]);
        fireEvent.click(elementWithDataId("change-unstaged-notes.txt"));
        expect(lastPaneStepIds()).toEqual(["breadcrumb-pane-changes", "breadcrumb-pane-file"]);
    });

    test("takes its pane steps out of the trail when the page closes", async () => {
        renderRepoExplorerPage("/repo");
        await clickCommitsLink();
        expect(lastPaneStepIds()).toEqual(["breadcrumb-pane-commits"]);
        cleanup();
        expect(lastPaneStepIds()).toEqual([]);
    });
});

describe("RepoExplorerPage active pane", () => {
    //
    // The active pane the page last set.
    //
    function lastActivePane(): string | undefined {
        const calls = setActivePane.mock.calls;
        return calls[calls.length - 1][0];
    }

    test("sets the layout's active pane as the active pane changes, and clears it when the page closes", async () => {
        const ziggy = installFakeTaskZiggy();
        renderRepoExplorerPage("/repo");
        await screen.findByText("Commits");
        expect(lastActivePane()).toBe("repo-details-pane");
        await clickCommitsLink();
        completeTaskAt(ziggy, 0, {
            commits: [commitJson],
        });
        fireEvent.click(await screen.findByText("The first commit"));
        expect(lastActivePane()).toBe("commit-pane");
        cleanup();
        expect(lastActivePane()).toBeUndefined();
    });

    test("sets the changes pane while the Changes link is open", async () => {
        const ziggy = installFakeTaskZiggy();
        await openChanges(ziggy);
        fireEvent.click(elementWithDataId("change-unstaged-notes.txt"));
        expect(lastActivePane()).toBe("changes-pane");
    });
});

describe("RepoExplorerPage keys", () => {
    test("takes the focus when it opens, so the keys work at once", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        expect(document.activeElement).toBe(elementWithDataId("repo-explorer-page"));
    });

    test("handles the keys with the focus on the page's body", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        act(() => {
            document.querySelector<HTMLElement>("[data-id=\"repo-explorer-page\"]")?.blur();
        });
        expect(document.activeElement).toBe(document.body);
        pressKey("ArrowDown");
        expect(isSelected(`commit-${commitJson.hash}`)).toBe(true);
    });

    test("starts with the repo details pane active and nothing selected", async () => {
        installFakeTaskZiggy();
        renderRepoExplorerPage("/repo");
        await screen.findByText("/repo");
        expect(activePaneIds()).toEqual(["repo-details-pane"]);
        expect(isSelected("repo-details-commits")).toBe(false);
    });

    test("Down selects the Commits link and Enter opens the commit pane and makes it active", async () => {
        const ziggy = installFakeTaskZiggy();
        renderRepoExplorerPage("/repo");
        await screen.findByText("/repo");
        pressKey("Enter");
        expect(document.querySelector("[data-id=\"commit-pane\"]")).toBeNull();
        pressKey("ArrowDown");
        expect(isSelected("repo-details-commits")).toBe(true);
        pressKey("Enter");
        expect(paneTask(ziggy, 0).taskType).toBe("commits");
        expect(activePaneIds()).toEqual(["commit-pane"]);
    });

    test("opens the commit pane with the commit pane active and no commit selected", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        expect(activePaneIds()).toEqual(["commit-pane"]);
        expect(isSelected(`commit-${commitJson.hash}`)).toBe(false);
        expect(isSelected(`commit-${secondCommitJson.hash}`)).toBe(false);
    });

    test("Down and Up move the selection through the commits and open each commit's details with the commit pane still active", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressKey("ArrowDown");
        expect(isSelected(`commit-${commitJson.hash}`)).toBe(true);
        expect(taskDataAt(ziggy, paneTaskCount(ziggy) - 1)).toEqual({
            repoPath: "/repo",
            hash: commitJson.hash,
        });
        expect(activePaneIds()).toEqual(["commit-pane"]);
        pressKey("ArrowDown");
        expect(isSelected(`commit-${secondCommitJson.hash}`)).toBe(true);
        expect(isSelected(`commit-${commitJson.hash}`)).toBe(false);
        expect(taskDataAt(ziggy, paneTaskCount(ziggy) - 1)).toEqual({
            repoPath: "/repo",
            hash: secondCommitJson.hash,
        });
        pressKey("ArrowUp");
        expect(isSelected(`commit-${commitJson.hash}`)).toBe(true);
        expect(taskDataAt(ziggy, paneTaskCount(ziggy) - 1)).toEqual({
            repoPath: "/repo",
            hash: commitJson.hash,
        });
        expect(elementWithDataId("commit-details-pane")).not.toBeNull();
        expect(activePaneIds()).toEqual(["commit-pane"]);
    });

    test("Enter opens the selected commit's details pane and makes it active", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressKey("ArrowDown");
        pressKey("ArrowDown");
        const countBeforeEnter = paneTaskCount(ziggy);
        pressKey("Enter");
        const task: IAddTask = paneTask(ziggy, paneTaskCount(ziggy) - 1);
        expect(task.taskType).toBe("commit-details");
        expect(task.data).toEqual({
            repoPath: "/repo",
            hash: secondCommitJson.hash,
        });
        expect(paneTaskCount(ziggy)).toBe(countBeforeEnter);
        expect(activePaneIds()).toEqual(["commit-details-pane"]);
    });

    test("Enter with nothing selected opens nothing", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressKey("Enter");
        expect(document.querySelector("[data-id=\"commit-details-pane\"]")).toBeNull();
        expect(activePaneIds()).toEqual(["commit-pane"]);
    });

    test("Down and Up in the commit details pane move through the commit's files, open each file's diff and keep the same commit open, then Enter makes the file pane active", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressKey("ArrowDown");
        pressKey("Enter");
        completeCommitDetails(ziggy, 1);
        expect(isSelected("changed-file-notes.txt")).toBe(true);
        expect(document.querySelector("[data-id=\"file-pane\"]")).toBeNull();
        pressKey("ArrowDown");
        expect(isSelected("changed-file-README.md")).toBe(true);
        expect(isSelected("changed-file-notes.txt")).toBe(false);
        expect(isSelected(`commit-${commitJson.hash}`)).toBe(true);
        expect(isSelected(`commit-${secondCommitJson.hash}`)).toBe(false);
        expect(elementWithDataId("file-pane-path").textContent).toBe("README.md");
        expect(activePaneIds()).toEqual(["commit-details-pane"]);
        pressKey("ArrowDown");
        expect(isSelected("changed-file-README.md")).toBe(true);
        pressKey("ArrowUp");
        expect(isSelected("changed-file-notes.txt")).toBe(true);
        expect(isSelected(`commit-${commitJson.hash}`)).toBe(true);
        expect(elementWithDataId("file-pane-path").textContent).toBe("notes.txt");
        expect(activePaneIds()).toEqual(["commit-details-pane"]);
        expect(paneTaskPositionsOfType(ziggy, "commit-details")).toHaveLength(1);
        pressKey("Enter");
        const fileTask: IAddTask = paneTask(ziggy, paneTaskCount(ziggy) - 1);
        expect(fileTask.taskType).toBe("file-diff");
        expect(fileTask.data).toEqual({
            repoPath: "/repo",
            hash: commitJson.hash,
            path: "notes.txt",
        });
        expect(activePaneIds()).toEqual(["file-pane"]);
    });

    test("Up from the first file selects the Commit details row, Enter opens its pane, and Up and Down move between it and the files' diffs", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressKey("ArrowDown");
        pressKey("Enter");
        completeCommitDetails(ziggy, 1);
        pressKey("Enter");
        expect(activePaneIds()).toEqual(["file-pane"]);
        pressKey("ArrowLeft");
        pressKey("ArrowUp");
        expect(isSelected("commit-details-row")).toBe(true);
        expect(paneElements().map(pane => pane.getAttribute("data-id"))).toEqual(["repo-details-pane", "commit-pane", "commit-details-pane", "commit-info-pane"]);
        expect(activePaneIds()).toEqual(["commit-details-pane"]);
        expect(paneTaskCount(ziggy)).toBe(3);
        pressKey("ArrowUp");
        expect(isSelected("commit-details-row")).toBe(true);
        pressKey("ArrowDown");
        expect(isSelected("changed-file-notes.txt")).toBe(true);
        const fileTask: IAddTask = (ziggy.addTask as jest.Mock).mock.calls[3][0];
        expect(fileTask.taskType).toBe("file-diff");
        expect(paneElements().map(pane => pane.getAttribute("data-id"))).toEqual(["repo-details-pane", "commit-pane", "commit-details-pane", "file-pane"]);
        pressKey("ArrowUp");
        expect(elementWithDataId("commit-info-pane")).toBeTruthy();
        pressKey("Escape");
        expect(document.querySelector("[data-id=\"commit-info-pane\"]")).toBeNull();
        expect(activePaneIds()).toEqual(["commit-details-pane"]);
        expect(isSelected("commit-details-row")).toBe(true);
        pressKey("Enter");
        expect(elementWithDataId("commit-info-pane")).toBeTruthy();
        expect(activePaneIds()).toEqual(["commit-info-pane"]);
        expect(elementWithDataId("commit-details-title").textContent).toBe("The first commit");
    });

    test("Up from the first file in the commit details pane selects the Commit details row and reads no other commit", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressKey("ArrowDown");
        pressKey("Enter");
        completeCommitDetails(ziggy, 1);
        pressKey("ArrowUp");
        expect(paneTaskCount(ziggy)).toBe(2);
        expect(isSelected(`commit-${commitJson.hash}`)).toBe(true);
        expect(isSelected("commit-details-row")).toBe(true);
        expect(activePaneIds()).toEqual(["commit-details-pane"]);
    });

    test("Left and Right move between the open panes and stop at the ends", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressKey("ArrowRight");
        expect(activePaneIds()).toEqual(["commit-pane"]);
        pressKey("ArrowDown");
        pressKey("Enter");
        completeCommitDetails(ziggy, 1);
        pressKey("Enter");
        pressKey("ArrowRight");
        expect(activePaneIds()).toEqual(["file-pane"]);
        pressKey("ArrowLeft");
        expect(activePaneIds()).toEqual(["commit-details-pane"]);
        pressKey("ArrowLeft");
        expect(activePaneIds()).toEqual(["commit-pane"]);
        pressKey("ArrowLeft");
        expect(activePaneIds()).toEqual(["repo-details-pane"]);
        pressKey("ArrowLeft");
        expect(activePaneIds()).toEqual([]);
        expect(elementWithDataId("directory-browser-pane").className).toContain(activePaneClasses);
        pressKey("ArrowRight");
        expect(activePaneIds()).toEqual(["repo-details-pane"]);
        pressKey("ArrowRight");
        expect(activePaneIds()).toEqual(["commit-pane"]);
    });

    test("Up and Down in the file pane change nothing", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressKey("ArrowDown");
        pressKey("Enter");
        completeCommitDetails(ziggy, 1);
        pressKey("Enter");
        pressKey("ArrowDown");
        expect(isSelected("changed-file-notes.txt")).toBe(true);
        expect(isSelected(`commit-${commitJson.hash}`)).toBe(true);
    });

    test("Escape closes the rightmost pane and makes the pane to its left active, then closes the repo and makes the directory browser pane active", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressKey("ArrowDown");
        pressKey("Enter");
        completeCommitDetails(ziggy, 1);
        pressKey("Enter");
        pressKey("Escape");
        expect(document.querySelector("[data-id=\"file-pane\"]")).toBeNull();
        expect(activePaneIds()).toEqual(["commit-details-pane"]);
        pressKey("Escape");
        expect(document.querySelector("[data-id=\"commit-details-pane\"]")).toBeNull();
        expect(activePaneIds()).toEqual(["commit-pane"]);
        expect(isSelected(`commit-${commitJson.hash}`)).toBe(true);
        pressKey("Escape");
        expect(document.querySelector("[data-id=\"commit-pane\"]")).toBeNull();
        expect(activePaneIds()).toEqual(["repo-details-pane"]);
        expect(isSelected("repo-details-commits")).toBe(true);
        pressKey("Escape");
        expect(document.querySelector("[data-id=\"repo-explorer-columns\"]")).toBeNull();
        expect(elementWithDataId("directory-browser-pane").className).toContain(activePaneClasses);
    });

    test("Enter on the Commits link after Escape closed the commit pane opens it again and reads the commits afresh", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressKey("Escape");
        expect(document.querySelector("[data-id=\"commit-pane\"]")).toBeNull();
        pressKey("Enter");
        expect((await findBusyCommitList()).children.length).toBe(0);
        expect(paneTask(ziggy, 1).taskType).toBe("commits");
        expect(activePaneIds()).toEqual(["commit-pane"]);
    });

    test("keeps each key it handles from the rest of the page", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        const event = new KeyboardEvent("keydown", {
            key: "ArrowDown",
            bubbles: true,
            cancelable: true,
        });
        act(() => {
            document.body.dispatchEvent(event);
        });
        expect(event.defaultPrevented).toBe(true);
    });

    test("leaves other keys alone", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        const event = new KeyboardEvent("keydown", {
            key: "a",
            bubbles: true,
            cancelable: true,
        });
        act(() => {
            document.body.dispatchEvent(event);
        });
        expect(event.defaultPrevented).toBe(false);
        expect(isSelected(`commit-${commitJson.hash}`)).toBe(false);
    });

    test("ignores the keys while a text box has the focus", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        const textBox = document.createElement("input");
        elementWithDataId("repo-explorer-page").appendChild(textBox);
        act(() => {
            fireEvent.keyDown(textBox, {
                key: "ArrowDown",
            });
        });
        expect(isSelected(`commit-${commitJson.hash}`)).toBe(false);
        textBox.remove();
    });

    test("End and Home select the last and first commit", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressKey("End");
        expect(isSelected(`commit-${secondCommitJson.hash}`)).toBe(true);
        expect(isSelected(`commit-${commitJson.hash}`)).toBe(false);
        pressKey("Home");
        expect(isSelected(`commit-${commitJson.hash}`)).toBe(true);
        expect(isSelected(`commit-${secondCommitJson.hash}`)).toBe(false);
    });

    test("ignores Home and End while a text box has the focus", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        const textBox = document.createElement("input");
        elementWithDataId("repo-explorer-page").appendChild(textBox);
        for (const key of ["End", "Home"]) {
            const event = new KeyboardEvent("keydown", {
                key,
                bubbles: true,
                cancelable: true,
            });
            act(() => {
                textBox.dispatchEvent(event);
            });
            expect(event.defaultPrevented).toBe(false);
        }
        expect(isSelected(`commit-${commitJson.hash}`)).toBe(false);
        expect(isSelected(`commit-${secondCommitJson.hash}`)).toBe(false);
        textBox.remove();
    });

    test("ignores Home and End with Ctrl, Alt or Cmd held", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        for (const modifier of ["ctrlKey", "altKey", "metaKey"]) {
            act(() => {
                fireEvent.keyDown(document.body, {
                    key: "End",
                    [modifier]: true,
                });
            });
        }
        expect(isSelected(`commit-${secondCommitJson.hash}`)).toBe(false);
    });

    test("leaves Page Up and Page Down to a focused text box and to a key held with Ctrl, Alt or Cmd and keeps the page from scrolling on them otherwise", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        const textBox = document.createElement("input");
        elementWithDataId("repo-explorer-page").appendChild(textBox);
        act(() => {
            fireEvent.keyDown(textBox, {
                key: "PageDown",
            });
        });
        textBox.remove();
        for (const modifier of ["ctrlKey", "altKey", "metaKey"]) {
            act(() => {
                fireEvent.keyDown(document.body, {
                    key: "PageDown",
                    [modifier]: true,
                });
            });
        }
        expect(isSelected(`commit-${commitJson.hash}`)).toBe(false);
        const event = new KeyboardEvent("keydown", {
            key: "PageDown",
            bubbles: true,
            cancelable: true,
        });
        act(() => {
            document.body.dispatchEvent(event);
        });
        expect(event.defaultPrevented).toBe(true);
        expect(isSelected(`commit-${commitJson.hash}`)).toBe(true);
    });

    test("ignores the keys with Ctrl held", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        act(() => {
            fireEvent.keyDown(document.body, {
                key: "ArrowDown",
                ctrlKey: true,
            });
        });
        expect(isSelected(`commit-${commitJson.hash}`)).toBe(false);
    });

    test("Enter on a focused commit row opens it once, with the commit details pane active", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        fireEvent.click(elementWithDataId(`commit-${commitJson.hash}`));
        expect(activePaneIds()).toEqual(["commit-pane"]);
        act(() => {
            fireEvent.keyDown(elementWithDataId(`commit-${commitJson.hash}`), {
                key: "Enter",
            });
        });
        expect(activePaneIds()).toEqual(["commit-details-pane"]);
        expect(paneTaskCount(ziggy)).toBe(2);
    });

    test("clicking a changed file selects it and makes the commit details pane active", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressKey("ArrowDown");
        pressKey("Enter");
        completeCommitDetails(ziggy, 1);
        pressKey("Enter");
        fireEvent.click(elementWithDataId("changed-file-notes.txt"));
        expect(isSelected("changed-file-notes.txt")).toBe(true);
        expect(activePaneIds()).toEqual(["commit-details-pane"]);
        fireEvent.click(elementWithDataId(`commit-${secondCommitJson.hash}`));
        expect(isSelected(`commit-${secondCommitJson.hash}`)).toBe(true);
        expect(activePaneIds()).toEqual(["commit-pane"]);
    });

    test("stops handling the keys once the page has gone", async () => {
        const ziggy = installFakeTaskZiggy();
        const removeEventListener = jest.spyOn(document, "removeEventListener");
        await listTwoCommits(ziggy);
        cleanup();
        expect(removeEventListener).toHaveBeenCalledWith("keydown", expect.any(Function), {
            capture: true,
        });
        removeEventListener.mockRestore();
    });
});

//
// Puts a fake clipboard on the navigator whose writeText is a Jest mock that resolves, because
// jsdom has none, and returns the mock, so a test reads what the page copied.
//
function installFakeClipboard(): jest.Mock {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
        value: {
            writeText,
        },
        configurable: true,
    });
    return writeText;
}

//
// Presses Ctrl+C on the element, as a user does, and returns the event, so a test reads whether
// the page kept the key from Ziggy's Copy shortcut.
//
function pressCopyKey(target: Element): KeyboardEvent {
    const event = new KeyboardEvent("keydown", {
        key: "c",
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
    });
    act(() => {
        target.dispatchEvent(event);
    });
    return event;
}

describe("RepoExplorerPage copy key", () => {
    test("Ctrl+C copies the selected commit's full hash with the commit pane active", async () => {
        const writeText = installFakeClipboard();
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        const row = elementWithDataId(`commit-${secondCommitJson.hash}`);
        fireEvent.click(row);
        expect(activePaneIds()).toEqual(["commit-pane"]);
        const event = pressCopyKey(row);
        expect(writeText).toHaveBeenCalledWith(secondCommitJson.hash);
        expect(event.defaultPrevented).toBe(true);
    });

    test("Ctrl+C copies the selected file's path with the commit details pane active", async () => {
        const writeText = installFakeClipboard();
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressKey("ArrowDown");
        pressKey("Enter");
        completeCommitDetails(ziggy, 1);
        expect(activePaneIds()).toEqual(["commit-details-pane"]);
        fireEvent.click(elementWithDataId("changed-file-notes.txt"));
        pressCopyKey(document.body);
        expect(writeText).toHaveBeenCalledWith("notes.txt");
    });

    test("Ctrl+C copies the selected file's path with the changes pane active", async () => {
        const writeText = installFakeClipboard();
        const ziggy = installFakeTaskZiggy();
        await openChanges(ziggy);
        fireEvent.click(elementWithDataId("change-staged-old.txt"));
        expect(activePaneIds()).toEqual(["changes-pane"]);
        pressCopyKey(document.body);
        expect(writeText).toHaveBeenCalledWith("old.txt");
    });

    test("Ctrl+C copies nothing with no item selected in the active pane and keeps the key from Ziggy's Copy", async () => {
        const writeText = installFakeClipboard();
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        expect(activePaneIds()).toEqual(["commit-pane"]);
        const event = pressCopyKey(document.body);
        expect(writeText).not.toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(true);
    });

    test("leaves Ctrl+C to a text box that has the focus", async () => {
        const writeText = installFakeClipboard();
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        fireEvent.click(elementWithDataId(`commit-${commitJson.hash}`));
        const textBox = document.createElement("textarea");
        elementWithDataId("repo-explorer-page").appendChild(textBox);
        const event = pressCopyKey(textBox);
        expect(writeText).not.toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(false);
        textBox.remove();
    });

    test("leaves Ctrl+C to text the user has selected on the page", async () => {
        const writeText = installFakeClipboard();
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        const row = elementWithDataId(`commit-${commitJson.hash}`);
        fireEvent.click(row);
        const selection = document.getSelection();
        selection?.selectAllChildren(elementWithDataId(`commit-title-${commitJson.hash}`));
        const event = pressCopyKey(row);
        selection?.removeAllRanges();
        expect(writeText).not.toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(false);
    });
});

//
// Makes a page of the count of commits as the commits task gives them, starting at the index, each
// with a hash of its own made from its index and the title "Commit <index>".
//
function commitPageJson(firstIndex: number, count: number): typeof commitJson[] {
    return Array.from({
        length: count,
    }, (unusedValue, offset) => ({
        ...secondCommitJson,
        hash: (firstIndex + offset).toString(16).padStart(40, "0"),
        title: `Commit ${firstIndex + offset}`,
    }));
}

//
// Scrolls the commit list to its end, as a user does with the mouse wheel or the scroll bar.
//
function scrollCommitListToEnd(): void {
    const scrollArea = elementWithDataId("commit-list-scroll");
    act(() => {
        scrollArea.scrollTop = scrollArea.scrollHeight;
        scrollArea.dispatchEvent(new Event("scroll"));
    });
}

//
// Reads the data of the task a pane queued at the index among the panes' tasks.
//
function taskDataAt(ziggy: FakeTaskZiggy, index: number): IAddTask["data"] {
    return paneTask(ziggy, index).data;
}

//
// Shows the repo explorer page, opens the commit pane with its Commits link and ends the commits
// task with a full first page.
//
async function listFirstPage(ziggy: FakeTaskZiggy): Promise<void> {
    renderRepoExplorerPage("/repo");
    await clickCommitsLink();
    await findBusyCommitList();
    completeTaskAt(ziggy, 0, {
        commits: commitPageJson(0, 50),
    });
    await screen.findByText("Commit 0");
}

describe("RepoExplorerPage commit pages", () => {
    test("reads the first page of commits again when a pull or a push ends", async () => {
        const ziggy = installFakeTaskZiggy();
        await listFirstPage(ziggy);
        const countBefore = paneTaskCount(ziggy);
        act(() => {
            screen.getByText("Count a sync").click();
        });
        expect(paneTaskCount(ziggy)).toBe(countBefore + 1);
        const reread = paneTask(ziggy, countBefore);
        expect(reread.taskType).toBe("commits");
        expect(reread.data).toEqual(paneTask(ziggy, 0).data);
    });

    test("reads no further page until the list scrolls near the end of the first", async () => {
        const ziggy = installFakeTaskZiggy();
        await listFirstPage(ziggy);
        expect(paneTaskCount(ziggy)).toBe(1);
        expect(elementWithDataId("commit-list").getAttribute("aria-busy")).toBe("false");
    });

    test("reads the next page, skipping the commits read, when the list scrolls near the end, with the list marked busy while it is read", async () => {
        const ziggy = installFakeTaskZiggy();
        await listFirstPage(ziggy);
        scrollCommitListToEnd();
        expect(paneTaskCount(ziggy)).toBe(2);
        expect(taskDataAt(ziggy, 1)).toEqual({
            repoPath: "/repo",
            pageSize: 50,
            start: {
                skipCount: 50,
            },
            refNames: null,
        });
        expect(elementWithDataId("commit-list").getAttribute("aria-busy")).toBe("true");
        expect(screen.getByText("Commit 49")).toBeTruthy();

        completeTaskAt(ziggy, 1, {
            commits: commitPageJson(50, 50),
        });
        expect(elementWithDataId("commit-list").getAttribute("aria-busy")).toBe("false");
        scrollCommitListToEnd();
        expect(screen.getByText("Commit 99")).toBeTruthy();
        expect(taskDataAt(ziggy, 2)).toEqual({
            repoPath: "/repo",
            pageSize: 50,
            start: {
                skipCount: 100,
            },
            refNames: null,
        });
    });

    test("reads no more pages after a page shorter than the page size, which ends at the first commit", async () => {
        const ziggy = installFakeTaskZiggy();
        await listFirstPage(ziggy);
        scrollCommitListToEnd();
        completeTaskAt(ziggy, 1, {
            commits: commitPageJson(50, 3),
        });
        scrollCommitListToEnd();
        expect(screen.getByText("Commit 52")).toBeTruthy();
        expect(paneTaskCount(ziggy)).toBe(2);
        expect(elementWithDataId("commit-list").getAttribute("aria-busy")).toBe("false");
    });

    test("shows an error row under the commits read when a later page could not be read, and reads no more", async () => {
        const ziggy = installFakeTaskZiggy();
        await listFirstPage(ziggy);
        scrollCommitListToEnd();
        const onTaskCompleted = paneTaskListener(ziggy, 1);
        const taskId: string = paneTask(ziggy, 1).taskId;
        act(() => {
            onTaskCompleted({
                taskId,
                result: {
                    taskId,
                    status: "failed",
                    errorMessage: "Running git log failed.",
                    type: "commits",
                    inputs: null,
                },
            });
        });
        expect(elementWithDataId("commits-error").textContent).toBe("Running git log failed.");
        expect(elementWithDataId("error-toast-text").textContent).toBe("Running git log failed.");
        expect(screen.getByText("Commit 49")).toBeTruthy();
        scrollCommitListToEnd();
        expect(paneTaskCount(ziggy)).toBe(2);
    });

    test("drops a page read before the commit pane closed and opened again", async () => {
        const ziggy = installFakeTaskZiggy();
        renderRepoExplorerPage("/repo");
        await clickCommitsLink();
        await findBusyCommitList();
        pressKey("Escape");
        pressKey("Enter");
        await findBusyCommitList();
        completeTaskAt(ziggy, 0, {
            commits: commitPageJson(100, 2),
        });
        expect(screen.queryByText("Commit 100")).toBeNull();
        expect(elementWithDataId("commit-list").getAttribute("aria-busy")).toBe("true");
        completeTaskAt(ziggy, 1, {
            commits: commitPageJson(0, 2),
        });
        expect(screen.getByText("Commit 0")).toBeTruthy();
        expect(screen.queryByText("Commit 100")).toBeNull();
    });

    test("Down moves the selection from the first page onto the next and scrolls each selected row into view", async () => {
        const ziggy = installFakeTaskZiggy();
        await listFirstPage(ziggy);
        scrollCommitListToEnd();
        completeTaskAt(ziggy, 1, {
            commits: commitPageJson(50, 3),
        });
        layout.scrollTo.mockClear();
        pressKey("ArrowRight");
        for (let press = 0; press < 51; press++) {
            pressKey("ArrowDown");
        }
        expect(isSelected(`commit-${commitPageJson(50, 1)[0].hash}`)).toBe(true);
        expect(layout.scrollTo).toHaveBeenCalled();
        pressKey("ArrowDown");
        pressKey("ArrowDown");
        pressKey("ArrowDown");
        expect(isSelected(`commit-${commitPageJson(52, 1)[0].hash}`)).toBe(true);
    });

    test("End selects the last commit read, scrolls it into view and reads the next page", async () => {
        const ziggy = installFakeTaskZiggy();
        await listFirstPage(ziggy);
        layout.scrollTo.mockClear();
        pressKey("ArrowRight");
        pressKey("End");
        expect(isSelected(`commit-${commitPageJson(49, 1)[0].hash}`)).toBe(true);
        expect(layout.scrollTo).toHaveBeenCalled();
        expect(taskDataAt(ziggy, paneTaskPositionsOfType(ziggy, "commit-details").at(-1) ?? -1)).toEqual({
            repoPath: "/repo",
            hash: commitPageJson(49, 1)[0].hash,
        });
        expect(activePaneIds()).toEqual(["commit-pane"]);
        const commitsTasks = paneTaskPositionsOfType(ziggy, "commits");
        expect(commitsTasks).toHaveLength(2);
        expect(taskDataAt(ziggy, commitsTasks[1])).toEqual({
            repoPath: "/repo",
            pageSize: 50,
            refNames: null,
            start: {
                skipCount: 50,
            },
        });
        completeTaskAt(ziggy, commitsTasks[1], {
            commits: commitPageJson(50, 3),
        });
        pressKey("End");
        expect(isSelected(`commit-${commitPageJson(52, 1)[0].hash}`)).toBe(true);
        pressKey("Home");
        expect(isSelected(`commit-${commitPageJson(0, 1)[0].hash}`)).toBe(true);
    });

    test("Page Down moves the selection by the rows that fit, scrolls it into view and reads the next page near the end and Page Up moves it back", async () => {
        const ziggy = installFakeTaskZiggy();
        const rowHeight = jest.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
            x: 0,
            y: 0,
            width: 100,
            height: 36,
            top: 0,
            right: 100,
            bottom: 36,
            left: 0,
            toJSON: () => ({}),
        });
        await listFirstPage(ziggy);
        pressKey("ArrowRight");
        pressKey("PageDown");
        expect(isSelected(`commit-${commitPageJson(0, 1)[0].hash}`)).toBe(true);
        layout.scrollTo.mockClear();
        pressKey("PageDown");
        expect(isSelected(`commit-${commitPageJson(10, 1)[0].hash}`)).toBe(true);
        expect(layout.scrollTo).toHaveBeenCalled();
        expect(paneTaskPositionsOfType(ziggy, "commits")).toHaveLength(1);
        expect(taskDataAt(ziggy, paneTaskPositionsOfType(ziggy, "commit-details").at(-1) ?? -1)).toEqual({
            repoPath: "/repo",
            hash: commitPageJson(10, 1)[0].hash,
        });
        expect(activePaneIds()).toEqual(["commit-pane"]);
        for (let press = 0; press < 4; press++) {
            pressKey("PageDown");
        }
        expect(isSelected(`commit-${commitPageJson(49, 1)[0].hash}`)).toBe(true);
        expect(paneTaskPositionsOfType(ziggy, "commits")).toHaveLength(2);
        pressKey("PageUp");
        expect(isSelected(`commit-${commitPageJson(39, 1)[0].hash}`)).toBe(true);
        rowHeight.mockRestore();
    });
});

//
// Finds the column the page draws the pane with the data-id in, failing the test when the page
// does not show the pane.
//
function columnOf(dataId: string): HTMLElement {
    const column = elementWithDataId(dataId).parentElement;
    expect(column).not.toBeNull();

    //
    // The cast is safe because the expect above fails the test on null, and a type guard cannot
    // narrow it because Jest's expect does not narrow the type.
    //
    return column as HTMLElement;
}

describe("RepoExplorerPage panes open and close at once", () => {
    test("opens each pane at once, with no animation class on its column", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("changed-file-README.md"));
        for (const dataId of ["commit-pane", "commit-details-pane", "file-pane"]) {
            expect(columnOf(dataId).className).not.toContain("graft-pane");
        }
        expect(columnOf("repo-details-pane").parentElement).toBe(elementWithDataId("repo-explorer-columns"));
        expect(columnOf("repo-details-pane").className).not.toContain("graft-pane");
    });

    test("grows the file pane's column into the width left over and keeps every other column its pane's width", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("changed-file-README.md"));
        expect(columnOf("file-pane").className.split(" ")).toContain("flex-[1_0_auto]");
        expect(columnOf("file-pane").className.split(" ")).not.toContain("flex-none");
        for (const dataId of ["commit-pane", "commit-details-pane"]) {
            expect(columnOf(dataId).className.split(" ")).toContain("flex-none");
            expect(columnOf(dataId).className.split(" ")).not.toContain("flex-[1_0_auto]");
        }
    });

    test("closes the file pane at once and stops drawing its column", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("changed-file-README.md"));
        fireEvent.click(elementWithDataId("file-pane-close"));
        expect(document.querySelector("[data-id=\"file-pane\"]")).toBeNull();
        expect(document.querySelector("[data-id=\"commit-details-pane\"]")).not.toBeNull();
    });

    test("closes the commit details pane at once with the file pane and keeps nothing of either drawn", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("changed-file-README.md"));
        fireEvent.click(elementWithDataId("commit-details-close"));
        expect(document.querySelector("[data-id=\"commit-details-pane\"]")).toBeNull();
        expect(document.querySelector("[data-id=\"file-pane\"]")).toBeNull();
        expect(columnOf("commit-pane")).not.toBeNull();
    });

    test("closes the panes with the keys and reopens a closed pane", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressKey("ArrowDown");
        pressKey("Enter");
        completeCommitDetails(ziggy, 1);
        pressKey("Enter");
        pressKey("Escape");
        pressKey("Escape");
        expect(document.querySelector("[data-id=\"file-pane\"]")).toBeNull();
        expect(document.querySelector("[data-id=\"commit-details-pane\"]")).toBeNull();
        expect(activePaneIds()).toEqual(["commit-pane"]);
        pressKey("Enter");
        expect(document.querySelector("[data-id=\"commit-details-pane\"]")).not.toBeNull();
        expect(columnOf("commit-details-pane").className).not.toContain("graft-pane");
        expect(activePaneIds()).toEqual(["commit-details-pane"]);
    });

    test("reopens the commit details pane on a click after it closed", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("commit-details-close"));
        expect(document.querySelector("[data-id=\"commit-details-pane\"]")).toBeNull();
        fireEvent.click(elementWithDataId(`commit-${commitJson.hash}`));
        expect(document.querySelector("[data-id=\"commit-details-pane\"]")).not.toBeNull();
        expect(columnOf("commit-details-pane").className).not.toContain("graft-pane");
    });

    test("scrolls the last pane still open into view as a pane closes", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("changed-file-README.md"));
        paneRow = layOutPanes(24);
        scrollIntoView.mockClear();
        fireEvent.click(elementWithDataId("file-pane-close"));
        expect(document.querySelector("[data-id=\"file-pane\"]")).toBeNull();
        expect(scrolledPanes()).toEqual(["commit-details-pane end"]);
    });

    test("keeps the commit details pane's column open as another commit opens, by click or with Down and Up", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressKey("ArrowDown");
        pressKey("Enter");
        completeCommitDetails(ziggy, 1);
        const column = columnOf("commit-details-pane");
        scrollIntoView.mockClear();
        pressKey("ArrowLeft");
        pressKey("ArrowDown");
        expect(isSelected(`commit-${secondCommitJson.hash}`)).toBe(true);
        expect(elementWithDataId("commit-details-loading").textContent).toBe("Loading the commit.");
        expect(columnOf("commit-details-pane")).toBe(column);
        pressKey("ArrowUp");
        expect(columnOf("commit-details-pane")).toBe(column);
        fireEvent.click(elementWithDataId(`commit-${secondCommitJson.hash}`));
        expect(columnOf("commit-details-pane")).toBe(column);
        expect(column.className).not.toContain("graft-pane");
        expect(scrollIntoView).not.toHaveBeenCalled();
    });

    test("keeps the file pane's column open as another file opens, by click or with Down and Up", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressKey("ArrowDown");
        pressKey("Enter");
        completeCommitDetails(ziggy, 1);
        pressKey("Enter");
        const column = columnOf("file-pane");
        scrollIntoView.mockClear();
        pressKey("ArrowLeft");
        pressKey("ArrowDown");
        expect(elementWithDataId("file-pane-path").textContent).toBe("README.md");
        expect(columnOf("file-pane")).toBe(column);
        pressKey("ArrowUp");
        expect(elementWithDataId("file-pane-path").textContent).toBe("notes.txt");
        expect(columnOf("file-pane")).toBe(column);
        fireEvent.click(elementWithDataId("changed-file-notes.txt"));
        expect(elementWithDataId("file-pane-path").textContent).toBe("notes.txt");
        expect(columnOf("file-pane")).toBe(column);
        expect(scrollIntoView).not.toHaveBeenCalled();
        expect(column.className).not.toContain("graft-pane");
    });

    test("closes the commit pane as the Changes link opens the changes pane in its place", async () => {
        const ziggy = installFakeTaskZiggy();
        renderRepoExplorerPage("/repo");
        await clickCommitsLink();
        fireEvent.click(await screen.findByText("Changes"));
        expect(document.querySelector("[data-id=\"commit-pane\"]")).toBeNull();
        expect(columnOf("changes-pane").className).not.toContain("graft-pane");
        expect(taskTypeAt(ziggy, 1)).toBe("working-changes");
    });
});

//
// Makes the element report the edges as its place in the window, in place of jsdom, which lays
// out no page and reports every edge at 0.
//
function placeElement(element: Element, edges: IHorizontalEdges): void {
    jest.spyOn(element, "getBoundingClientRect").mockReturnValue(rectOf(edges));
}

//
// Builds the rectangle getBoundingClientRect gives for an element 100 pixels tall at the top of
// the window between the edges, for placeElement and layOutPanes. jsdom has no DOMRect to build it
// with.
//
function rectOf(edges: IHorizontalEdges): DOMRect {
    return {
        x: edges.left,
        y: 0,
        width: edges.right - edges.left,
        height: 100,
        top: 0,
        right: edges.right,
        bottom: 100,
        left: edges.left,
        toJSON(): string {
            return JSON.stringify(edges);
        },
    };
}

//
// Makes the scroller report the edges as its place in the window and the width between them as
// the width the user can see inside it, as placeElement does for any element, because jsdom lays
// out no page and reports every width as 0. Its border and scroll bar are 0 wide.
//
function placeScroller(scroller: HTMLElement, edges: IHorizontalEdges): void {
    placeElement(scroller, edges);
    Object.defineProperty(scroller, "clientWidth", {
        value: edges.right - edges.left,
        configurable: true,
    });
}

//
// Gives the pane's column a scroll margin of the pixels on each side, as the page's columns give
// every pane, because jsdom applies no Tailwind classes.
//
function setScrollMargin(pane: HTMLElement, marginPx: number): void {
    pane.style.scrollMarginLeft = `${marginPx}px`;
    pane.style.scrollMarginRight = `${marginPx}px`;
}

describe("paneEdgesWithMargin", () => {
    test("widens the pane's edges by the scroll margin its column sets on each side", () => {
        const pane = document.createElement("section");
        placeElement(pane, {
            left: 100,
            right: 400,
        });
        pane.style.scrollMarginLeft = "24px";
        pane.style.scrollMarginRight = "12px";
        expect(paneEdgesWithMargin(pane)).toEqual({
            left: 76,
            right: 412,
        });
    });
});

describe("scrollPaneIntoView", () => {
    test("scrolls the open pane at the index smoothly into view, its left edge to the area's left edge", () => {
        const scroller = document.createElement("div");
        const columns = document.createElement("div");
        const firstPane = document.createElement("section");
        const secondPane = document.createElement("section");
        columns.append(firstPane, secondPane);
        scroller.append(columns);
        placeScroller(scroller, {
            left: 260,
            right: 900,
        });
        placeElement(secondPane, {
            left: 100,
            right: 400,
        });
        setScrollMargin(secondPane, 0);
        scrollPaneIntoView({
            scroller,
            columns,
        }, 1, "active");
        expect(scrollIntoView.mock.contexts).toEqual([secondPane]);
        expect(scrollIntoView).toHaveBeenCalledWith({
            behavior: "smooth",
            block: "nearest",
            inline: "start",
        });
    });

    test("scrolls nothing when the pane is already in view", () => {
        const scroller = document.createElement("div");
        const columns = document.createElement("div");
        const pane = document.createElement("section");
        columns.append(pane);
        placeScroller(scroller, {
            left: 0,
            right: 500,
        });
        placeElement(pane, {
            left: 100,
            right: 400,
        });
        setScrollMargin(pane, 24);
        scrollPaneIntoView({
            scroller,
            columns,
        }, 0, "active");
        expect(scrollIntoView).not.toHaveBeenCalled();
    });

    test("counts the pane's scroll margin as part of it, so a pane against the area's edge scrolls in", () => {
        const scroller = document.createElement("div");
        const columns = document.createElement("div");
        const pane = document.createElement("section");
        columns.append(pane);
        placeScroller(scroller, {
            left: 260,
            right: 900,
        });
        placeElement(pane, {
            left: 600,
            right: 900,
        });
        setScrollMargin(pane, 24);
        scrollPaneIntoView({
            scroller,
            columns,
        }, 0, "active");
        placeElement(pane, {
            left: 260,
            right: 560,
        });
        scrollPaneIntoView({
            scroller,
            columns,
        }, 0, "active");
        expect(scrollIntoView.mock.calls).toEqual([
            [{
                behavior: "smooth",
                block: "nearest",
                inline: "end",
            }],
            [{
                behavior: "smooth",
                block: "nearest",
                inline: "start",
            }],
        ]);
    });

    test("measures the area inside the scroller's border and scroll bar, the part the user can see", () => {
        const scroller = document.createElement("div");
        const columns = document.createElement("div");
        const pane = document.createElement("section");
        columns.append(pane);
        placeElement(scroller, {
            left: 0,
            right: 520,
        });
        Object.defineProperty(scroller, "clientLeft", {
            value: 10,
            configurable: true,
        });
        Object.defineProperty(scroller, "clientWidth", {
            value: 490,
            configurable: true,
        });
        placeElement(pane, {
            left: 300,
            right: 510,
        });
        setScrollMargin(pane, 0);
        scrollPaneIntoView({
            scroller,
            columns,
        }, 0, "active");
        placeElement(pane, {
            left: 5,
            right: 200,
        });
        scrollPaneIntoView({
            scroller,
            columns,
        }, 0, "active");
        expect(scrollIntoView.mock.calls).toEqual([
            [{
                behavior: "smooth",
                block: "nearest",
                inline: "end",
            }],
            [{
                behavior: "smooth",
                block: "nearest",
                inline: "start",
            }],
        ]);
    });

    test("also scrolls towards the last open pane when shown is active-then-last", () => {
        const scroller = document.createElement("div");
        const columns = document.createElement("div");
        const activePane = document.createElement("section");
        const lastPane = document.createElement("section");
        columns.append(activePane, lastPane);
        placeScroller(scroller, {
            left: 0,
            right: 500,
        });
        placeElement(activePane, {
            left: 100,
            right: 300,
        });
        placeElement(lastPane, {
            left: 400,
            right: 600,
        });
        setScrollMargin(activePane, 0);
        setScrollMargin(lastPane, 0);
        scrollPaneIntoView({
            scroller,
            columns,
        }, 0, "active");
        expect(scrollIntoView).not.toHaveBeenCalled();
        scrollPaneIntoView({
            scroller,
            columns,
        }, 0, "active-then-last");
        expect(scrollIntoView.mock.contexts).toEqual([lastPane]);
        expect(scrollIntoView).toHaveBeenCalledWith({
            behavior: "smooth",
            block: "nearest",
            inline: "end",
        });
    });

    test("keeps the whole active pane in view when it and the last open pane do not both fit", () => {
        const scroller = document.createElement("div");
        const columns = document.createElement("div");
        const activePane = document.createElement("section");
        const lastPane = document.createElement("section");
        columns.append(activePane, lastPane);
        placeScroller(scroller, {
            left: 0,
            right: 500,
        });
        placeElement(activePane, {
            left: -100,
            right: 300,
        });
        placeElement(lastPane, {
            left: 400,
            right: 800,
        });
        setScrollMargin(activePane, 0);
        setScrollMargin(lastPane, 0);
        scrollPaneIntoView({
            scroller,
            columns,
        }, 0, "active-then-last");
        expect(scrollIntoView.mock.contexts).toEqual([activePane]);
        expect(scrollIntoView).toHaveBeenCalledWith({
            behavior: "smooth",
            block: "nearest",
            inline: "start",
        });
    });

    test("keeps the whole last open pane in view when shown is last-then-active and the two do not both fit", () => {
        const scroller = document.createElement("div");
        const columns = document.createElement("div");
        const activePane = document.createElement("section");
        const lastPane = document.createElement("section");
        columns.append(activePane, lastPane);
        placeScroller(scroller, {
            left: 0,
            right: 500,
        });
        placeElement(activePane, {
            left: -100,
            right: 300,
        });
        placeElement(lastPane, {
            left: 400,
            right: 800,
        });
        setScrollMargin(activePane, 0);
        setScrollMargin(lastPane, 0);
        scrollPaneIntoView({
            scroller,
            columns,
        }, 0, "last-then-active");
        expect(scrollIntoView.mock.contexts).toEqual([lastPane]);
        expect(scrollIntoView).toHaveBeenCalledWith({
            behavior: "smooth",
            block: "nearest",
            inline: "end",
        });
    });

    test("scrolls nothing when the scroller or the columns are not drawn or there is no pane at the index", () => {
        const columns = document.createElement("div");
        scrollPaneIntoView({
            scroller: undefined,
            columns,
        }, 0, "active");
        scrollPaneIntoView({
            scroller: null,
            columns,
        }, 0, "active");
        scrollPaneIntoView({
            scroller: document.createElement("div"),
            columns: null,
        }, 0, "active");
        scrollPaneIntoView({
            scroller: document.createElement("div"),
            columns,
        }, 0, "active");
        expect(scrollIntoView).not.toHaveBeenCalled();
    });
});

describe("RepoExplorerPage active pane scroll", () => {
    //
    // Opens the commit details pane of the first commit with the keys, makes it the active pane and
    // places the commit pane off the left edge of the area the page is drawn in, as in a window too
    // narrow for every open pane, then clears the scrolls opening the panes made.
    //
    async function openWithCommitPaneOffLeft(ziggy: FakeTaskZiggy): Promise<void> {
        await listTwoCommits(ziggy);
        pressKey("ArrowDown");
        pressKey("Enter");
        completeCommitDetails(ziggy, 1);
        expect(activePaneIds()).toEqual(["commit-details-pane"]);
        placeScroller(scrollerOfPage(), {
            left: 260,
            right: 900,
        });
        placeElement(columnOf("commit-pane"), {
            left: -400,
            right: 200,
        });
        setScrollMargin(columnOf("commit-pane"), 24);
        scrollIntoView.mockClear();
    }

    //
    // Finds the element around the repo explorer page, which scrolls it sideways in the app's
    // layout.
    //
    function scrollerOfPage(): HTMLElement {
        const scroller = elementWithDataId("repo-explorer-page").parentElement;
        expect(scroller).not.toBeNull();

        //
        // The cast is safe because the expect above fails the test on null, and a type guard
        // cannot narrow it because Jest's expect does not narrow the type.
        //
        return scroller as HTMLElement;
    }

    //
    // Checks the page scrolled the commit pane into view, smoothly, with its left edge and scroll
    // margin brought to the left edge of the area the page is drawn in, past which they sat.
    //
    function expectCommitPaneScrolledIntoView(): void {
        expect(activePaneIds()).toEqual(["commit-pane"]);
        expect(scrollIntoView.mock.contexts).toEqual([columnOf("commit-pane")]);
        expect(scrollIntoView).toHaveBeenCalledWith({
            behavior: "smooth",
            block: "nearest",
            inline: "start",
        });
    }

    test("gives each pane's column a scroll margin as wide as the page's padding", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        expect(elementWithDataId("repo-explorer-page").className).toContain(" p-6");
        expect(elementWithDataId("repo-explorer-columns").className).toContain("*:scroll-mx-6");
    });

    test("Left scrolls the commit pane back into view when it becomes active", async () => {
        const ziggy = installFakeTaskZiggy();
        await openWithCommitPaneOffLeft(ziggy);
        pressKey("ArrowLeft");
        expectCommitPaneScrolledIntoView();
    });

    test("Escape scrolls the commit pane back into view once, as the last open pane, when it closes the pane to its right", async () => {
        const ziggy = installFakeTaskZiggy();
        await openWithCommitPaneOffLeft(ziggy);
        pressKey("Escape");
        expect(document.querySelector("[data-id=\"commit-details-pane\"]")).toBeNull();
        expectCommitPaneScrolledIntoView();
        expect(scrollIntoView).toHaveBeenCalledTimes(1);
    });

    test("a click that opens a pane and makes a partly hidden pane active scrolls the whole active pane into view", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        paneRow = layOutPanes(-876);
        scrollIntoView.mockClear();
        fireEvent.click(elementWithDataId("changed-file-README.md"));
        expect(activePaneIds()).toEqual(["commit-details-pane"]);
        expect(scrolledPanes()).toEqual(["commit-details-pane start"]);
    });

    test("a click on a commit in the partly hidden commit pane, which closes the file pane, scrolls the whole commit pane into view", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("changed-file-README.md"));
        paneRow = layOutPanes(-476);
        scrollIntoView.mockClear();
        fireEvent.click(elementWithDataId(`commit-${commitJson.hash}`));
        expect(document.querySelector("[data-id=\"file-pane\"]")).toBeNull();
        expect(activePaneIds()).toEqual(["commit-pane"]);
        expect(scrolledPanes()).toEqual(["commit-pane start"]);
    });

    test("a click on the partly hidden repo details pane's Commits link, which closes the panes right of the commit pane, scrolls the whole repo details pane into view", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("changed-file-README.md"));
        paneRow = layOutPanes(-976);
        scrollIntoView.mockClear();
        fireEvent.click(elementWithDataId("repo-details-commits"));
        expect(document.querySelector("[data-id=\"commit-details-pane\"]")).toBeNull();
        expect(activePaneIds()).toEqual(["repo-details-pane"]);
        expect(scrolledPanes()).toEqual(["repo-details-pane start"]);
    });

    test("a click in the commit pane scrolls it back into view when it becomes active", async () => {
        const ziggy = installFakeTaskZiggy();
        await openWithCommitPaneOffLeft(ziggy);
        fireEvent.click(elementWithDataId("commit-pane"));
        expectCommitPaneScrolledIntoView();
    });

    test("leaves the page where it is when the pane that becomes active is already in view", async () => {
        const ziggy = installFakeTaskZiggy();
        await openWithCommitPaneOffLeft(ziggy);
        placeElement(columnOf("commit-pane"), {
            left: 300,
            right: 800,
        });
        pressKey("ArrowLeft");
        expect(activePaneIds()).toEqual(["commit-pane"]);
        expect(scrollIntoView).not.toHaveBeenCalled();
    });
});

//
// The working tree's changes as the working changes task gives them: notes.txt modified and
// unstaged and old.txt deleted and staged.
//
const changesJson = {
    unstaged: [{
        status: "M",
        path: "notes.txt",
    }],
    staged: [{
        status: "D",
        path: "old.txt",
    }],
};

//
// Reads the task type of the task a pane queued at the index among the panes' tasks.
//
function taskTypeAt(ziggy: FakeTaskZiggy, index: number): string {
    return paneTask(ziggy, index).taskType;
}

//
// Shows the repo explorer page, clicks its Changes link and ends the working changes task with
// `changesJson`.
//
async function openChanges(ziggy: FakeTaskZiggy): Promise<void> {
    renderRepoExplorerPage("/repo");
    fireEvent.click(await screen.findByText("Changes"));
    await screen.findByText("Loading the changes.");
    completeTaskAt(ziggy, 0, changesJson);
    await screen.findByText("Unstaged (1)");
}

describe("RepoExplorerPage changes pane", () => {
    test("opens the changes pane to the right of the repo details pane when the Changes link is clicked and reads the changes", async () => {
        const ziggy = installFakeTaskZiggy();
        await openChanges(ziggy);
        expect(taskTypeAt(ziggy, 0)).toBe("working-changes");
        expect(paneTask(ziggy, 0).data).toEqual({
            repoPath: "/repo",
        });
        const paneIds = paneElements().map(pane => pane.getAttribute("data-id"));
        expect(paneIds).toEqual(["repo-details-pane", "changes-pane"]);
        expect(elementWithDataId("change-unstaged-notes.txt").textContent).toBe("notes.txt");
        expect(elementWithDataId("change-staged-old.txt").textContent).toBe("old.txt");
    });

    test("shows why the changes could not be read when the task failed", async () => {
        const ziggy = installFakeTaskZiggy();
        renderRepoExplorerPage("/repo");
        fireEvent.click(await screen.findByText("Changes"));
        await screen.findByText("Loading the changes.");
        completeTask(ziggy, {
            taskId: "",
            status: "failed",
            errorMessage: "Running git status failed.",
            type: "working-changes",
            inputs: null,
        });
        expect((await screen.findByText("Running git status failed.", {
            selector: "[data-id=\"changes-error\"]",
        })).textContent).toBe("Running git status failed.");
        expect(elementWithDataId("error-toast-text").textContent).toBe("Running git status failed.");
    });

    test("opens a changed file's pane with its unstaged diff when its row is clicked", async () => {
        const ziggy = installFakeTaskZiggy();
        await openChanges(ziggy);
        fireEvent.click(elementWithDataId("change-unstaged-notes.txt"));
        expect(taskTypeAt(ziggy, 1)).toBe("working-file-diff");
        expect(paneTask(ziggy, 1).data).toEqual({
            repoPath: "/repo",
            path: "notes.txt",
            isStaged: false,
            status: "M",
        });
        expect(elementWithDataId("file-pane-path").textContent).toBe("notes.txt");
        expect(activePaneIds()).toEqual(["changes-pane"]);
        expect(isSelected("change-unstaged-notes.txt")).toBe(true);
        fireEvent.click(screen.getByLabelText("Close file diff"));
        expect(document.querySelector("[data-id=\"file-pane\"]")).toBeNull();
    });

    test("grows the changed file's pane column into the width left over and keeps the changes pane's its own width", async () => {
        const ziggy = installFakeTaskZiggy();
        await openChanges(ziggy);
        fireEvent.click(elementWithDataId("change-unstaged-notes.txt"));
        expect(columnOf("file-pane").className.split(" ")).toContain("flex-[1_0_auto]");
        expect(columnOf("changes-pane").className.split(" ")).toContain("flex-none");
    });

    test("stages a file, reads the changes again and follows the open file to the staged list", async () => {
        const ziggy = installFakeTaskZiggy();
        await openChanges(ziggy);
        fireEvent.click(elementWithDataId("change-unstaged-notes.txt"));
        fireEvent.click(elementWithDataId("stage-notes.txt"));
        expect(taskTypeAt(ziggy, 2)).toBe("stage-file");
        expect(paneTask(ziggy, 2).data).toEqual({
            repoPath: "/repo",
            path: "notes.txt",
        });
        completeTaskAt(ziggy, 2, {
            path: "notes.txt",
        });
        expect(taskTypeAt(ziggy, 3)).toBe("working-changes");
        completeTaskAt(ziggy, 3, {
            unstaged: [],
            staged: [
                {
                    status: "M",
                    path: "notes.txt",
                },
                {
                    status: "D",
                    path: "old.txt",
                },
            ],
        });
        expect(await screen.findByText("Staged (2)")).not.toBeNull();
        expect(elementWithDataId("changes-unstaged-empty").textContent).toBe("Everything is staged.");
        expect(isSelected("change-staged-notes.txt")).toBe(true);
        expect(elementWithDataId("change-staged-notes.txt").getAttribute("aria-current")).toBe("true");
        expect(taskTypeAt(ziggy, 4)).toBe("working-file-diff");
        expect(taskDataAt(ziggy, 4)).toMatchObject({
            isStaged: true,
        });
    });

    test("leaves the page where it is when the open file is staged", async () => {
        const ziggy = installFakeTaskZiggy();
        await openChanges(ziggy);
        fireEvent.click(elementWithDataId("change-unstaged-notes.txt"));
        paneRow = layOutPanes(24);
        scrollIntoView.mockClear();
        fireEvent.click(elementWithDataId("stage-notes.txt"));
        completeTaskAt(ziggy, 2, {
            path: "notes.txt",
        });
        completeTaskAt(ziggy, 3, {
            unstaged: [],
            staged: [{
                status: "M",
                path: "notes.txt",
            }],
        });
        expect(await screen.findByText("Staged (1)")).not.toBeNull();
        expect(scrolledPanes()).toEqual([]);
    });

    test("keeps the file pane in place when the open file is staged", async () => {
        const ziggy = installFakeTaskZiggy();
        await openChanges(ziggy);
        fireEvent.click(elementWithDataId("change-unstaged-notes.txt"));
        const filePane = elementWithDataId("file-pane");
        fireEvent.click(elementWithDataId("stage-notes.txt"));
        completeTaskAt(ziggy, 2, {
            path: "notes.txt",
        });
        completeTaskAt(ziggy, 3, {
            unstaged: [],
            staged: [{
                status: "M",
                path: "notes.txt",
            }],
        });
        expect(await screen.findByText("Staged (1)")).not.toBeNull();
        expect(elementWithDataId("file-pane") === filePane).toBe(true);
    });

    test("keeps the file pane in place when the open file is unstaged", async () => {
        const ziggy = installFakeTaskZiggy();
        await openChanges(ziggy);
        fireEvent.click(elementWithDataId("change-staged-old.txt"));
        const filePane = elementWithDataId("file-pane");
        fireEvent.click(elementWithDataId("unstage-old.txt"));
        completeTaskAt(ziggy, 2, {
            path: "old.txt",
        });
        completeTaskAt(ziggy, 3, {
            unstaged: [{
                status: "D",
                path: "old.txt",
            }],
            staged: [],
        });
        expect(await screen.findByText("Unstaged (1)")).not.toBeNull();
        expect(await screen.findByText("Staged (0)")).not.toBeNull();
        expect(elementWithDataId("file-pane") === filePane).toBe(true);
    });

    test("unstages a file and closes no pane when another file was open", async () => {
        const ziggy = installFakeTaskZiggy();
        await openChanges(ziggy);
        fireEvent.click(elementWithDataId("unstage-old.txt"));
        expect(taskTypeAt(ziggy, 1)).toBe("unstage-file");
        completeTaskAt(ziggy, 1, {
            path: "old.txt",
        });
        completeTaskAt(ziggy, 2, {
            unstaged: [
                {
                    status: "M",
                    path: "notes.txt",
                },
                {
                    status: "D",
                    path: "old.txt",
                },
            ],
            staged: [],
        });
        expect(await screen.findByText("Unstaged (2)")).not.toBeNull();
        expect(elementWithDataId("changes-staged-empty").textContent).toBe("Nothing staged yet.");
    });

    test("closes a changed file's pane when its row has gone after the changes are read again", async () => {
        const ziggy = installFakeTaskZiggy();
        await openChanges(ziggy);
        fireEvent.click(elementWithDataId("change-staged-old.txt"));
        fireEvent.click(elementWithDataId("stage-notes.txt"));
        completeTaskAt(ziggy, 2, {
            path: "notes.txt",
        });
        completeTaskAt(ziggy, 3, {
            unstaged: [],
            staged: [{
                status: "M",
                path: "notes.txt",
            }],
        });
        await screen.findByText("Staged (1)");
        expect(document.querySelector("[data-id=\"file-pane\"]")).toBeNull();
    });

    test("shows why a file was not staged in an error toast and keeps the lists", async () => {
        const ziggy = installFakeTaskZiggy();
        await openChanges(ziggy);
        fireEvent.click(elementWithDataId("stage-notes.txt"));
        const task: IAddTask = paneTask(ziggy, 1);
        const onTaskCompleted = paneTaskListener(ziggy, 1);
        act(() => {
            onTaskCompleted({
                taskId: task.taskId,
                result: {
                    taskId: task.taskId,
                    status: "failed",
                    errorMessage: "Running git add failed.",
                    type: "stage-file",
                    inputs: null,
                },
            });
        });
        expect(elementWithDataId("error-toast-text").textContent).toBe("Running git add failed.");
        expect(elementWithDataId("changes-pane").textContent).not.toContain("Running git add failed.");
        expect(elementWithDataId("change-unstaged-notes.txt")).not.toBeNull();
        expect(paneTaskCount(ziggy)).toBe(2);
    });

    test("the keys open the changes pane, move through its rows, open a file and close the panes", async () => {
        const ziggy = installFakeTaskZiggy();
        renderRepoExplorerPage("/repo");
        await screen.findByText("Changes");
        pressKey("ArrowDown");
        pressKey("ArrowDown");
        expect(isSelected("repo-details-changes")).toBe(true);
        expect(elementWithDataId("changes-pane")).not.toBeNull();
        expect(activePaneIds()).toEqual(["repo-details-pane"]);
        pressKey("Enter");
        expect(activePaneIds()).toEqual(["changes-pane"]);
        completeTaskAt(ziggy, paneTaskPositionsOfType(ziggy, "working-changes")[0], changesJson);
        await screen.findByText("Unstaged (1)");
        pressKey("ArrowDown");
        expect(elementWithDataId("file-pane")).not.toBeNull();
        expect(activePaneIds()).toEqual(["changes-pane"]);
        pressKey("ArrowDown");
        expect(isSelected("change-staged-old.txt")).toBe(true);
        expect(taskDataAt(ziggy, paneTaskCount(ziggy) - 1)).toMatchObject({
            isStaged: true,
        });
        expect(activePaneIds()).toEqual(["changes-pane"]);
        pressKey("Enter");
        expect(activePaneIds()).toEqual(["file-pane"]);
        pressKey("ArrowDown");
        expect(isSelected("change-staged-old.txt")).toBe(true);
        pressKey("Escape");
        expect(document.querySelector("[data-id=\"file-pane\"]")).toBeNull();
        expect(activePaneIds()).toEqual(["changes-pane"]);
        pressKey("Escape");
        expect(document.querySelector("[data-id=\"changes-pane\"]")).toBeNull();
        expect(isSelected("repo-details-changes")).toBe(true);
    });

    test("closes the changes pane and its file's pane with its close button and makes the repo details pane active", async () => {
        const ziggy = installFakeTaskZiggy();
        await openChanges(ziggy);
        fireEvent.click(elementWithDataId("change-unstaged-notes.txt"));
        expect(lastPaneStepIds()).toEqual(["breadcrumb-pane-changes", "breadcrumb-pane-file"]);
        fireEvent.click(elementWithDataId("changes-close"));
        expect(document.querySelector("[data-id=\"changes-pane\"]")).toBeNull();
        expect(document.querySelector("[data-id=\"file-pane\"]")).toBeNull();
        expect(activePaneIds()).toEqual(["repo-details-pane"]);
        expect(isSelected("repo-details-changes")).toBe(true);
        expect(lastPaneStepIds()).toEqual([]);
    });
});

//
// Types the text into the commit section's box with the data-id, the Summary box or the
// Description box, as a user does.
//
function typeInCommitBox(dataId: string, text: string): void {
    fireEvent.change(elementWithDataId(dataId), {
        target: {
            value: text,
        },
    });
}

describe("RepoExplorerPage commit section", () => {
    test("commits the staged files with the summary and the description, clears both and reads the changes again", async () => {
        const ziggy = installFakeTaskZiggy();
        await openChanges(ziggy);
        typeInCommitBox("commit-summary", "Remove the old file");
        typeInCommitBox("commit-description", "The new file replaces it.\nIts notes moved there.");
        expect(elementWithDataId("commit-button").textContent).toBe("Commit 1 file");
        fireEvent.click(elementWithDataId("commit-button"));
        expect(taskTypeAt(ziggy, 1)).toBe("commit");
        expect(paneTask(ziggy, 1).data).toEqual({
            repoPath: "/repo",
            summary: "Remove the old file",
            description: "The new file replaces it.\nIts notes moved there.",
        });
        expect(document.querySelector("[data-id=\"commit-button\"]")).toBeNull();
        expect(elementWithDataId("commit-cancel").textContent).toBe("Cancel Commit");
        expect(document.querySelector("[data-id=\"commit-cancel-spinner\"]")).not.toBeNull();
        completeTaskAt(ziggy, 1, {
            summary: "Remove the old file",
        });
        expect(document.querySelector("[data-id=\"commit-cancel-spinner\"]")).toBeNull();
        expect(elementWithDataId("commit-summary")).toHaveProperty("value", "");
        expect(elementWithDataId("commit-description")).toHaveProperty("value", "");
        expect(taskTypeAt(ziggy, 2)).toBe("working-changes");
        completeTaskAt(ziggy, 2, {
            unstaged: changesJson.unstaged,
            staged: [],
        });
        expect(await screen.findByText("Staged (0)")).not.toBeNull();
        expect(elementWithDataId("commit-button").textContent).toBe("Nothing to commit");
        expect(document.querySelector("[data-id=\"error-toast\"]")).toBeNull();
    });

    test("commits with an empty description when the user wrote only a summary", async () => {
        const ziggy = installFakeTaskZiggy();
        await openChanges(ziggy);
        typeInCommitBox("commit-summary", "Remove the old file");
        fireEvent.click(elementWithDataId("commit-button"));
        expect(paneTask(ziggy, 1).data).toEqual({
            repoPath: "/repo",
            summary: "Remove the old file",
            description: "",
        });
    });

    test("shows git's error text in an error toast when the commit fails, keeps the summary and the description and shows no error in the changes pane", async () => {
        const ziggy = installFakeTaskZiggy();
        await openChanges(ziggy);
        typeInCommitBox("commit-summary", "Remove the old file");
        typeInCommitBox("commit-description", "The new file replaces it.");
        fireEvent.click(elementWithDataId("commit-button"));
        expect(elementWithDataId("commit-cancel").textContent).toBe("Cancel Commit");
        expect(document.querySelector("[data-id=\"commit-cancel-spinner\"]")).not.toBeNull();
        const task: IAddTask = paneTask(ziggy, 1);
        const onTaskCompleted = paneTaskListener(ziggy, 1);
        act(() => {
            onTaskCompleted({
                taskId: task.taskId,
                result: {
                    taskId: task.taskId,
                    status: "failed",
                    errorMessage: "Git did not make the commit:\nThe pre-commit hook found a problem.",
                    type: "commit",
                    inputs: null,
                },
            });
        });
        expect(elementWithDataId("error-toast-text").textContent).toBe("Git did not make the commit:\nThe pre-commit hook found a problem.");
        expect(elementWithDataId("changes-pane").textContent).not.toContain("The pre-commit hook found a problem.");
        expect(elementWithDataId("commit-summary")).toHaveProperty("value", "Remove the old file");
        expect(elementWithDataId("commit-description")).toHaveProperty("value", "The new file replaces it.");
        expect(elementWithDataId("commit-button")).toHaveProperty("disabled", false);
        expect(elementWithDataId("commit-button").textContent).toBe("Commit 1 file");
        expect(document.querySelector("[data-id=\"commit-cancel-spinner\"]")).toBeNull();
        expect(paneTaskCount(ziggy)).toBe(2);
    });
});

describe("RepoExplorerPage commit cancel", () => {
    test("the Cancel Commit button cancels the running commit, which keeps the summary, shows no error and reads the changes again", async () => {
        const ziggy = installFakeTaskZiggy();
        await openChanges(ziggy);
        typeInCommitBox("commit-summary", "Remove the old file");
        expect(document.querySelector("[data-id=\"commit-cancel\"]")).toBeNull();
        fireEvent.click(elementWithDataId("commit-button"));
        fireEvent.click(elementWithDataId("commit-cancel"));
        expect(ziggy.cancelTasks).toHaveBeenCalledWith("changes-pane");

        const task: IAddTask = paneTask(ziggy, 1);
        const onTaskCompleted = paneTaskListener(ziggy, 1);
        act(() => {
            onTaskCompleted({
                taskId: task.taskId,
                result: {
                    taskId: task.taskId,
                    status: "failed",
                    errorMessage: "Cancelled",
                    type: "commit",
                    inputs: null,
                },
            });
        });
        expect(document.querySelector("[data-id=\"error-toast\"]")).toBeNull();
        expect(document.querySelector("[data-id=\"commit-cancel\"]")).toBeNull();
        expect(elementWithDataId("commit-summary")).toHaveProperty("value", "Remove the old file");
        expect(elementWithDataId("commit-button")).toHaveProperty("disabled", false);
        expect(taskTypeAt(ziggy, 2)).toBe("working-changes");
        completeTaskAt(ziggy, 2, changesJson);
        expect(await screen.findByText("Staged (1)")).not.toBeNull();
        expect(elementWithDataId("commit-summary")).toHaveProperty("value", "Remove the old file");
    });
});

describe("RepoExplorerPage pane clicks", () => {
    test("clicking a pane's title bar makes that pane active", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("changed-file-README.md"));
        expect(activePaneIds()).toEqual(["commit-details-pane"]);
        fireEvent.click(elementWithDataId("file-pane-path"));
        expect(activePaneIds()).toEqual(["file-pane"]);
        fireEvent.click(elementWithDataId("commit-pane-heading"));
        expect(activePaneIds()).toEqual(["commit-pane"]);
        fireEvent.click(elementWithDataId("commit-details-heading"));
        expect(activePaneIds()).toEqual(["commit-details-pane"]);
        fireEvent.click(elementWithDataId("repo-details-heading"));
        expect(activePaneIds()).toEqual(["repo-details-pane"]);
    });

    test("clicking a pane's empty space makes that pane active and a click between the panes changes nothing", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("changed-file-README.md"));
        fireEvent.click(elementWithDataId("repo-details-pane"));
        expect(activePaneIds()).toEqual(["repo-details-pane"]);
        fireEvent.click(elementWithDataId("file-pane"));
        expect(activePaneIds()).toEqual(["file-pane"]);
        fireEvent.click(elementWithDataId("repo-explorer-columns"));
        expect(activePaneIds()).toEqual(["file-pane"]);
    });

    test("a click on a row or a close button still does what it did, with the pane it leaves active", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("changed-file-README.md"));
        fireEvent.click(elementWithDataId("repo-details-heading"));
        fireEvent.click(elementWithDataId(`commit-${commitJson.hash}`));
        expect(isSelected(`commit-${commitJson.hash}`)).toBe(true);
        expect(activePaneIds()).toEqual(["commit-pane"]);
        fireEvent.click(elementWithDataId("changed-file-README.md"));
        fireEvent.click(elementWithDataId("repo-details-heading"));
        fireEvent.click(elementWithDataId("file-pane-close"));
        expect(document.querySelector("[data-id=\"file-pane\"]")).toBeNull();
        expect(activePaneIds()).toEqual(["commit-details-pane"]);
        fireEvent.click(elementWithDataId("repo-details-commits"));
        expect(activePaneIds()).toEqual(["repo-details-pane"]);
    });

    test("clicking the changes pane's title bar or its file pane makes that pane active", async () => {
        const ziggy = installFakeTaskZiggy();
        await openChanges(ziggy);
        fireEvent.click(elementWithDataId("change-unstaged-notes.txt"));
        fireEvent.click(elementWithDataId("file-pane-path"));
        expect(activePaneIds()).toEqual(["file-pane"]);
        fireEvent.click(elementWithDataId("changes-heading"));
        expect(activePaneIds()).toEqual(["changes-pane"]);
        fireEvent.click(elementWithDataId("repo-details-heading"));
        expect(activePaneIds()).toEqual(["repo-details-pane"]);
        fireEvent.click(elementWithDataId("changes-pane"));
        expect(activePaneIds()).toEqual(["changes-pane"]);
    });
});

//
// Returns true when the pane with the data-id is hidden while another pane is maximised: the repo
// details pane hides itself and every other pane hides with its column.
//
function isPaneHidden(dataId: string): boolean {
    const pane = elementWithDataId(dataId);
    if (pane.className.split(" ").includes("hidden")) {
        return true;
    }
    return columnOf(dataId).className.split(" ").includes("hidden");
}

//
// Lists the data-ids of the panes the page shows, from left to right, leaving out the panes hidden
// while another pane is maximised.
//
function shownPaneIds(): (string | null)[] {
    return paneElements()
        .map(pane => pane.getAttribute("data-id"))
        .filter(dataId => dataId !== null && !isPaneHidden(dataId));
}

//
// Clicks the maximise button with the data-id, as a user does.
//
function clickMaximise(dataId: string): void {
    act(() => {
        fireEvent.click(elementWithDataId(dataId));
    });
}

//
// Lists the indexes of window.ziggy's addTask calls for the branches tasks the page queued for the
// repo details pane, in the order it queued them.
//
function branchesTaskIndexes(ziggy: FakeTaskZiggy): number[] {
    const calls: IAddTask[][] = (ziggy.addTask as jest.Mock).mock.calls;
    const indexes: number[] = [];
    calls.forEach((call, index) => {
        if (call[0].taskType === "branches") {
            indexes.push(index);
        }
    });
    return indexes;
}

//
// Ends the branches task the page queued at the index among its branches tasks, as the backend
// does, with the result.
//
function completeBranchesTask(ziggy: FakeTaskZiggy, index: number, result: ITaskCompletedEvent["result"]): void {
    const callIndex = branchesTaskIndexes(ziggy)[index];
    const task: IAddTask = (ziggy.addTask as jest.Mock).mock.calls[callIndex][0];
    const onTaskCompleted = (ziggy.onTaskCompleted as jest.Mock).mock.calls[callIndex][0];
    act(() => {
        onTaskCompleted({
            taskId: task.taskId,
            result: {
                ...result,
                taskId: task.taskId,
            },
        });
    });
}

//
// Shows the repo explorer page with the commit pane, the commit details pane and the file pane of
// README.md open, with the file pane active.
//
async function openAllCommitPanes(ziggy: FakeTaskZiggy): Promise<void> {
    await openCommitDetails(ziggy);
    fireEvent.click(elementWithDataId("changed-file-README.md"));
    expect(shownPaneIds()).toEqual(["repo-details-pane", "commit-pane", "commit-details-pane", "file-pane"]);
}

describe("RepoExplorerPage maximise", () => {
    test("each commit pane's maximise button fills the page with it and hides the others, and a second click puts them back", async () => {
        const ziggy = installFakeTaskZiggy();
        await openAllCommitPanes(ziggy);
        const panes = [
            ["repo-details-pane", "repo-details-maximise"],
            ["commit-pane", "commit-pane-maximise"],
            ["commit-details-pane", "commit-details-maximise"],
            ["file-pane", "file-pane-maximise"],
        ];
        for (const [paneId, buttonId] of panes) {
            clickMaximise(buttonId);
            expect(shownPaneIds()).toEqual([paneId]);
            expect(activePaneIds()).toEqual([paneId]);
            expect(elementWithDataId(paneId).className).toContain(maximisedPaneClasses);
            expect(elementWithDataId(buttonId).getAttribute("aria-label")).toBe("Restore the pane");
            expect(elementWithDataId("repo-explorer-page").className).toContain(pageWidthClass(true));
            clickMaximise(buttonId);
            expect(shownPaneIds()).toEqual(["repo-details-pane", "commit-pane", "commit-details-pane", "file-pane"]);
            expect(elementWithDataId(paneId).className).not.toContain(maximisedPaneClasses);
            expect(elementWithDataId(buttonId).getAttribute("aria-label")).toBe("Maximise the pane");
            expect(elementWithDataId("repo-explorer-page").className).toContain(pageWidthClass(false));
        }
        expect(document.querySelectorAll("[data-id=\"file-diff\"], [data-id=\"file-diff-loading\"]").length).toBe(1);
    });

    test("the changes pane's and its file pane's maximise buttons fill the page and put the panes back", async () => {
        const ziggy = installFakeTaskZiggy();
        await openChanges(ziggy);
        fireEvent.click(elementWithDataId("change-unstaged-notes.txt"));
        for (const [paneId, buttonId] of [["changes-pane", "changes-maximise"], ["file-pane", "file-pane-maximise"]]) {
            clickMaximise(buttonId);
            expect(shownPaneIds()).toEqual([paneId]);
            expect(activePaneIds()).toEqual([paneId]);
            clickMaximise(buttonId);
            expect(shownPaneIds()).toEqual(["repo-details-pane", "changes-pane", "file-pane"]);
        }
    });

    test("gives the focus back to the page from the button, so the keys work at once", async () => {
        const ziggy = installFakeTaskZiggy();
        await openAllCommitPanes(ziggy);
        const elsewhere = document.createElement("input");
        document.body.appendChild(elsewhere);
        elsewhere.focus();
        expect(document.activeElement).toBe(elsewhere);
        clickMaximise("commit-pane-maximise");
        expect(document.activeElement).toBe(elementWithDataId("repo-explorer-page"));
        elsewhere.remove();
        pressKey("m");
        expect(shownPaneIds()).toEqual(["repo-details-pane", "commit-pane", "commit-details-pane", "file-pane"]);
    });

    test("M maximises the active pane and M again puts the panes back", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressKey("m");
        expect(shownPaneIds()).toEqual(["commit-pane"]);
        pressKey("M");
        expect(shownPaneIds()).toEqual(["repo-details-pane", "commit-pane"]);
    });

    test("keeps each M it handles from the rest of the page", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        const event = new KeyboardEvent("keydown", {
            key: "m",
            bubbles: true,
            cancelable: true,
        });
        act(() => {
            document.body.dispatchEvent(event);
        });
        expect(event.defaultPrevented).toBe(true);
        expect(shownPaneIds()).toEqual(["commit-pane"]);
    });

    test("leaves M to a text box", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        const textBox = document.createElement("input");
        elementWithDataId("repo-explorer-page").appendChild(textBox);
        act(() => {
            fireEvent.keyDown(textBox, {
                key: "m",
            });
        });
        expect(shownPaneIds()).toEqual(["repo-details-pane", "commit-pane"]);
        textBox.remove();
    });

    test("leaves M to the commit section's Summary box", async () => {
        const ziggy = installFakeTaskZiggy();
        await openChanges(ziggy);
        const messageBox = document.querySelector("[data-id=\"commit-summary\"]");
        expect(messageBox).not.toBeNull();
        if (messageBox instanceof HTMLElement) {
            act(() => {
                fireEvent.keyDown(messageBox, {
                    key: "m",
                });
            });
        }
        expect(shownPaneIds()).toEqual(["repo-details-pane", "changes-pane"]);
    });

    test("does nothing for M held with Shift, Ctrl, Alt or Cmd", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        for (const modifier of ["shiftKey", "ctrlKey", "altKey", "metaKey"]) {
            act(() => {
                fireEvent.keyDown(document.body, {
                    key: "M",
                    [modifier]: true,
                });
            });
            expect(shownPaneIds()).toEqual(["repo-details-pane", "commit-pane"]);
        }
    });

    test("keeps the maximised pane active, with Up and Down moving its selection and Left and Right leaving it active", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressKey("m");
        pressKey("ArrowDown");
        expect(isSelected(`commit-${commitJson.hash}`)).toBe(true);
        pressKey("ArrowLeft");
        expect(activePaneIds()).toEqual(["commit-pane"]);
        expect(shownPaneIds()).toEqual(["commit-pane"]);
        pressKey("ArrowRight");
        expect(activePaneIds()).toEqual(["commit-pane"]);
        pressKey("ArrowDown");
        expect(isSelected(`commit-${secondCommitJson.hash}`)).toBe(true);
        expect(shownPaneIds()).toEqual(["commit-pane"]);
    });

    test("puts the panes back when Enter opens the next pane and makes it active", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressKey("ArrowDown");
        pressKey("m");
        expect(shownPaneIds()).toEqual(["commit-pane"]);
        pressKey("Enter");
        completeCommitDetails(ziggy, 1);
        expect(shownPaneIds()).toEqual(["repo-details-pane", "commit-pane", "commit-details-pane"]);
        expect(activePaneIds()).toEqual(["commit-details-pane"]);
    });

    test("closing the maximised pane with its close button puts the other panes back", async () => {
        const ziggy = installFakeTaskZiggy();
        await openAllCommitPanes(ziggy);
        clickMaximise("file-pane-maximise");
        fireEvent.click(elementWithDataId("file-pane-close"));
        expect(shownPaneIds()).toEqual(["repo-details-pane", "commit-pane", "commit-details-pane"]);
        expect(activePaneIds()).toEqual(["commit-details-pane"]);
        fireEvent.click(elementWithDataId("changed-file-README.md"));
        expect(shownPaneIds()).toEqual(["repo-details-pane", "commit-pane", "commit-details-pane", "file-pane"]);
    });

    test("Escape closes the maximised pane and the panes to its right and puts the other panes back", async () => {
        const ziggy = installFakeTaskZiggy();
        await openAllCommitPanes(ziggy);
        clickMaximise("commit-details-maximise");
        pressKey("Escape");
        expect(shownPaneIds()).toEqual(["repo-details-pane", "commit-pane"]);
        expect(activePaneIds()).toEqual(["commit-pane"]);
    });

    test("scrolls the active pane into view when the panes are put back, and not when a pane is maximised", async () => {
        const ziggy = installFakeTaskZiggy();
        await openAllCommitPanes(ziggy);
        scrollIntoView.mockClear();
        clickMaximise("file-pane-maximise");
        expect(scrolledPanes()).toEqual([]);
        clickMaximise("file-pane-maximise");
        expect(scrolledPanes()).toEqual(["file-pane nearest"]);
    });
});

describe("RepoExplorerPage maximise hides and shows the panes", () => {
    test("hides and shows the panes as it maximises and restores, with no animation class", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        clickMaximise("commit-details-maximise");
        expect(columnOf("commit-pane").className).toContain("hidden");
        clickMaximise("commit-details-maximise");
        for (const dataId of ["commit-pane", "commit-details-pane"]) {
            expect(columnOf(dataId).className).not.toContain("hidden");
            expect(columnOf(dataId).className).not.toContain("graft-pane");
        }
    });

    test("opens a pane afresh at once after it closed", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("commit-details-close"));
        expect(document.querySelector("[data-id=\"commit-details-pane\"]")).toBeNull();
        fireEvent.click(await screen.findByText("The first commit"));
        expect(document.querySelector("[data-id=\"commit-details-pane\"]")).not.toBeNull();
        expect(columnOf("commit-details-pane").className).not.toContain("graft-pane");
    });
});

describe("openColumnClass", () => {
    test("hides the column, grows it or keeps it the width of its pane", () => {
        expect(openColumnClass(true, false, false)).toBe("hidden");
        expect(openColumnClass(false, true, true)).toBe("flex min-w-0 flex-1");
        expect(openColumnClass(false, false, false)).toBe("flex flex-none");
        expect(openColumnClass(false, false, true)).toBe("flex flex-[1_0_auto]");
    });
});

describe("pageWidthClass", () => {
    test("is as wide as the panes, at least the window, or the window alone while a pane is maximised", () => {
        expect(pageWidthClass(false)).toBe("w-max min-w-full");
        expect(pageWidthClass(true)).toBe("w-full");
    });
});

describe("scrollPaneIntoViewAtOnce", () => {
    test("scrolls the pane at the index into view at once", () => {
        const columns = document.createElement("div");
        const first = document.createElement("section");
        const second = document.createElement("section");
        columns.append(first, second);
        scrollIntoView.mockClear();
        scrollPaneIntoViewAtOnce(columns, 1);
        expect(scrollIntoView.mock.contexts).toEqual([second]);
        expect(scrollIntoView).toHaveBeenCalledWith({
            behavior: "instant",
            block: "nearest",
            inline: "nearest",
        });
    });

    test("scrolls nothing with no columns or no pane at the index", () => {
        scrollIntoView.mockClear();
        scrollPaneIntoViewAtOnce(null, 0);
        scrollPaneIntoViewAtOnce(document.createElement("div"), 0);
        expect(scrollIntoView).not.toHaveBeenCalled();
    });
});

//
// Lists the data-ids of the panes and strips the page draws, from left to right.
//
function paneIds(): (string | null)[] {
    return paneElements().map(pane => pane.getAttribute("data-id"));
}

describe("RepoExplorerPage collapse", () => {
    test("each pane's collapse button folds it into a strip with its title in its place and the strip's restore button restores it", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("changed-file-README.md"));
        expect(paneIds()).toEqual(["repo-details-pane", "commit-pane", "commit-details-pane", "file-pane"]);

        fireEvent.click(elementWithDataId("repo-details-pane-collapse"));
        fireEvent.click(elementWithDataId("commit-pane-collapse"));
        fireEvent.click(elementWithDataId("commit-details-pane-collapse"));
        fireEvent.click(elementWithDataId("file-pane-collapse"));
        expect(paneIds()).toEqual(["repo-details-pane-strip", "commit-pane-strip", "commit-details-pane-strip", "file-pane-strip"]);
        expect(elementWithDataId("repo-details-pane-strip-title").textContent).toBe("Repo repo");
        expect(elementWithDataId("commit-pane-strip-title").textContent).toBe("Commits");
        expect(elementWithDataId("commit-details-pane-strip-title").textContent).toBe("Commit 1111111");
        expect(elementWithDataId("file-pane-strip-title").textContent).toBe("README.md");

        fireEvent.click(elementWithDataId("commit-pane-restore"));
        expect(paneIds()).toEqual(["repo-details-pane-strip", "commit-pane", "commit-details-pane-strip", "file-pane-strip"]);
        expect(activePaneIds()).toEqual(["commit-pane"]);
        fireEvent.click(elementWithDataId("repo-details-pane-restore"));
        fireEvent.click(elementWithDataId("commit-details-pane-restore"));
        fireEvent.click(elementWithDataId("file-pane-restore"));
        expect(paneIds()).toEqual(["repo-details-pane", "commit-pane", "commit-details-pane", "file-pane"]);
        expect(elementWithDataId("file-diff-loading").textContent).toBe("Loading the diff.");
    });

    test("clicking a collapse button makes its pane active, so its strip has the active pane's border", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        expect(activePaneIds()).toEqual(["commit-pane"]);
        fireEvent.click(elementWithDataId("commit-details-pane-collapse"));
        expect(activePaneIds()).toEqual(["commit-details-pane-strip"]);
    });

    test("C collapses the active pane and C again restores it", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        expect(activePaneIds()).toEqual(["commit-pane"]);
        pressKey("c");
        expect(paneIds()).toEqual(["repo-details-pane", "commit-pane-strip", "commit-details-pane"]);
        expect(activePaneIds()).toEqual(["commit-pane-strip"]);
        pressKey("c");
        expect(paneIds()).toEqual(["repo-details-pane", "commit-pane", "commit-details-pane"]);
        expect(activePaneIds()).toEqual(["commit-pane"]);
    });

    test("C collapses and restores the repo details pane, the commit details pane and the file pane", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("changed-file-README.md"));
        pressKey("ArrowRight");
        pressKey("c");
        pressKey("ArrowLeft");
        pressKey("c");
        pressKey("ArrowLeft");
        pressKey("ArrowLeft");
        pressKey("C");
        expect(paneIds()).toEqual(["repo-details-pane-strip", "commit-pane", "commit-details-pane-strip", "file-pane-strip"]);
        pressKey("c");
        pressKey("ArrowRight");
        pressKey("ArrowRight");
        pressKey("c");
        pressKey("ArrowRight");
        pressKey("c");
        expect(paneIds()).toEqual(["repo-details-pane", "commit-pane", "commit-details-pane", "file-pane"]);
    });

    test("Left and Right move through a collapsed pane, whose strip has the active pane's border while it is active", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        pressKey("c");
        pressKey("ArrowRight");
        expect(activePaneIds()).toEqual(["commit-details-pane"]);
        pressKey("ArrowLeft");
        expect(activePaneIds()).toEqual(["commit-pane-strip"]);
        pressKey("ArrowLeft");
        expect(activePaneIds()).toEqual(["repo-details-pane"]);
        pressKey("ArrowRight");
        pressKey("ArrowRight");
        expect(activePaneIds()).toEqual(["commit-details-pane"]);
        expect(paneIds()).toEqual(["repo-details-pane", "commit-pane-strip", "commit-details-pane"]);
    });

    test("C collapses and restores the changes pane and a changed file's pane", async () => {
        const ziggy = installFakeTaskZiggy();
        await openChanges(ziggy);
        fireEvent.click(elementWithDataId("change-unstaged-notes.txt"));
        fireEvent.click(elementWithDataId("changes-pane-collapse"));
        fireEvent.click(elementWithDataId("file-pane-collapse"));
        expect(paneIds()).toEqual(["repo-details-pane", "changes-pane-strip", "file-pane-strip"]);
        expect(elementWithDataId("changes-pane-strip-title").textContent).toBe("Changes");
        expect(elementWithDataId("file-pane-strip-title").textContent).toBe("notes.txt");
        pressKey("c");
        pressKey("ArrowLeft");
        pressKey("c");
        expect(paneIds()).toEqual(["repo-details-pane", "changes-pane", "file-pane"]);
    });

    test("a pane that closes while collapsed opens again in full", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("commit-details-pane-collapse"));
        pressKey("Escape");
        expect(paneIds()).toEqual(["repo-details-pane", "commit-pane"]);
        pressKey("Enter");
        expect(paneIds()).toEqual(["repo-details-pane", "commit-pane", "commit-details-pane"]);
    });

    test("leaves C to a text box that has the focus", async () => {
        const ziggy = installFakeTaskZiggy();
        await openChanges(ziggy);
        act(() => {
            fireEvent.keyDown(elementWithDataId("commit-summary"), {
                key: "c",
            });
        });
        expect(paneIds()).toEqual(["repo-details-pane", "changes-pane"]);
    });

    test("does nothing for C held with Shift, Ctrl, Alt or Cmd", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        for (const modifier of ["shiftKey", "ctrlKey", "altKey", "metaKey"]) {
            act(() => {
                fireEvent.keyDown(document.activeElement ?? document.body, {
                    key: "C",
                    [modifier]: true,
                });
            });
        }
        expect(paneIds()).toEqual(["repo-details-pane", "commit-pane", "commit-details-pane"]);
    });

    test("Down in a collapsed commit pane still opens the next commit's details", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressKey("ArrowDown");
        pressKey("Enter");
        pressKey("ArrowLeft");
        pressKey("c");
        pressKey("ArrowDown");
        expect(paneTask(ziggy, 2).data).toEqual({
            repoPath: "/repo",
            hash: secondCommitJson.hash,
        });
        expect(activePaneIds()).toEqual(["commit-pane-strip"]);
    });
});

//
// Gives the column of the pane with the data-id the width given on screen, because jsdom lays out
// no page and a resize handle reads its pane's width from the column. It returns the mock, for the
// test to restore.
//
function setColumnWidth(dataId: string, width: number): jest.SpyInstance {
    return jest.spyOn(columnOf(dataId), "getBoundingClientRect").mockReturnValue(boxOfWidth(width));
}

//
// Lists the data-ids of the resize handles the page draws, from left to right.
//
function resizeHandleIds(): (string | null)[] {
    return Array.from(document.querySelectorAll("[role=separator][data-id$=\"-pane-resize-handle\"]")).map(handle => handle.getAttribute("data-id"));
}

//
// Reads the width the style of the element with the data-id gives it, or an empty string for none.
//
function styleWidth(dataId: string): string {
    const element = elementWithDataId(dataId);
    if (!(element instanceof HTMLElement)) {
        return "";
    }
    return element.style.width;
}

describe("RepoExplorerPage resize handles", () => {
    test("puts a handle in the gap to the right of each pane that has a pane to its right, and none after the file pane", async () => {
        const ziggy = installFakeTaskZiggy();
        renderRepoExplorerPage("/repo");
        await screen.findByText("Commits");
        expect(resizeHandleIds()).toEqual([]);
        await clickCommitsLink();
        expect(resizeHandleIds()).toEqual(["repo-details-pane-resize-handle"]);
        completeTaskAt(ziggy, 0, {
            commits: [commitJson],
        });
        fireEvent.click(await screen.findByText("The first commit"));
        expect(resizeHandleIds()).toEqual(["repo-details-pane-resize-handle", "commit-pane-resize-handle"]);
        completeTaskAt(ziggy, 1, {
            commit: commitJson,
            changedFiles: [{
                status: "A",
                path: "README.md",
                linesAdded: 1,
                linesDeleted: 0,
                isBinary: false,
            }],
        });
        fireEvent.click(elementWithDataId("changed-file-README.md"));
        expect(resizeHandleIds()).toEqual(["repo-details-pane-resize-handle", "commit-pane-resize-handle", "commit-details-pane-resize-handle"]);
        expect(columnOf("file-pane").querySelector("[role=separator]")).toBeNull();
        expect(columnOf("commit-pane").contains(elementWithDataId("commit-pane-resize-handle"))).toBe(true);
        expect(columnOf("commit-pane").className).toContain("relative");
        expect(columnOf("repo-details-pane").className).toContain("relative");
        expect(elementWithDataId("commit-pane-resize-handle").getAttribute("aria-label")).toBe("Resize the commit pane");
        expect(elementWithDataId("repo-details-pane-resize-handle").getAttribute("aria-label")).toBe("Resize the repo details pane");
        expect(elementWithDataId("commit-details-pane-resize-handle").getAttribute("aria-label")).toBe("Resize the commit details pane");
    });

    test("puts a handle after the changes pane only while a changed file's pane is open", async () => {
        const ziggy = installFakeTaskZiggy();
        await openChanges(ziggy);
        expect(resizeHandleIds()).toEqual(["repo-details-pane-resize-handle"]);
        fireEvent.click(elementWithDataId("change-unstaged-notes.txt"));
        expect(resizeHandleIds()).toEqual(["repo-details-pane-resize-handle", "changes-pane-resize-handle"]);
        expect(elementWithDataId("changes-pane-resize-handle").getAttribute("aria-label")).toBe("Resize the changes pane");
        expect(elementWithDataId("changes-pane-resize-handle").getAttribute("aria-valuemin")).toBe("300");
        expect(elementWithDataId("changes-pane-resize-handle").getAttribute("aria-valuemax")).toBe("800");
    });

    test("Right and Left on a focused handle widen and narrow the pane and save its width, and the repo explorer leaves those keys alone", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("changed-file-README.md"));
        expect(activePaneIds()).toEqual(["commit-details-pane"]);
        const columnWidth = setColumnWidth("commit-pane", 850);
        const handle = elementWithDataId("commit-pane-resize-handle");
        expect(handle).toBeInstanceOf(HTMLElement);
        act(() => {
            if (handle instanceof HTMLElement) {
                handle.focus();
            }
        });
        expect(document.activeElement).toBe(handle);
        pressKey("ArrowRight");
        expect(styleWidth("commit-pane")).toBe("866px");
        expect(ziggy.setState).toHaveBeenLastCalledWith("paneWidths.commits", 866);
        expect(activePaneIds()).toEqual(["commit-details-pane"]);
        columnWidth.mockReturnValue(boxOfWidth(866));
        pressKey("ArrowLeft");
        columnWidth.mockReturnValue(boxOfWidth(850));
        pressKey("ArrowLeft");
        expect(styleWidth("commit-pane")).toBe("834px");
        expect(ziggy.setState).toHaveBeenLastCalledWith("paneWidths.commits", 834);
        expect(activePaneIds()).toEqual(["commit-details-pane"]);
        expect(document.querySelector("[data-id=\"file-pane\"]")).not.toBeNull();
        columnWidth.mockRestore();
    });

    test("a double-click on a handle puts the pane back to its usual width and removes the saved width", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("changed-file-README.md"));
        const columnWidth = setColumnWidth("commit-details-pane", 450);
        fireEvent.keyDown(elementWithDataId("commit-details-pane-resize-handle"), {
            key: "ArrowRight",
        });
        expect(styleWidth("commit-details-pane")).toBe("466px");
        fireEvent.doubleClick(elementWithDataId("commit-details-pane-resize-handle"));
        expect(styleWidth("commit-details-pane")).toBe("");
        expect(ziggy.setState).toHaveBeenLastCalledWith("paneWidths.commitDetails", undefined);
        columnWidth.mockRestore();
    });

    test("a click on a handle makes no pane active", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("changed-file-README.md"));
        fireEvent.click(elementWithDataId("file-pane-path"));
        expect(activePaneIds()).toEqual(["file-pane"]);
        fireEvent.click(elementWithDataId("commit-pane-resize-handle"));
        expect(activePaneIds()).toEqual(["file-pane"]);
    });

    test("opens each pane at the width saved in the state file", async () => {
        const ziggy = installFakeTaskZiggy();
        const savedWidths = new Map<string, number>([
            ["paneWidths.repoDetails", 400],
            ["paneWidths.commits", 640],
            ["paneWidths.commitDetails", 500],
        ]);
        (ziggy.getState as jest.Mock).mockImplementation((path: string) => Promise.resolve(savedWidths.get(path)));
        await openCommitDetails(ziggy);
        expect(styleWidth("repo-details-pane")).toBe("400px");
        expect(styleWidth("commit-pane")).toBe("640px");
        expect(styleWidth("commit-details-pane")).toBe("500px");
        expect(ziggy.setState).not.toHaveBeenCalled();
    });
});

// The result of a branches task that read feature/x and main, with main checked out.
//
const twoBranchesResult: ITaskCompletedEvent["result"] = {
    taskId: "",
    status: "succeeded",
    outputs: {
        branches: [
            {
                name: "feature/x",
                isCheckedOut: false,
            },
            {
                name: "main",
                isCheckedOut: true,
            },
        ],
    },
    type: "branches",
    inputs: null,
};

//
// Shows the repo explorer page for /repo and clicks its Branches link, which opens the Branches
// pane.
//
async function openBranchesPane(): Promise<void> {
    renderRepoExplorerPage("/repo");
    fireEvent.click(await screen.findByText("Branches"));
}

//
// Shows the repo explorer page for /repo, opens its Branches pane and ends its branches task with
// feature/x and main.
//
async function listTwoBranches(ziggy: FakeTaskZiggy): Promise<void> {
    await openBranchesPane();
    await screen.findByText("Loading the branches.");
    completeBranchesTask(ziggy, 0, twoBranchesResult);
    await screen.findByText("feature/x");
}

describe("RepoExplorerPage branches", () => {
    test("reads the repo's branches as it opens, shows their number on the Branches link and lists them in the Branches pane", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoBranches(ziggy);
        const task: IAddTask = (ziggy.addTask as jest.Mock).mock.calls[branchesTaskIndexes(ziggy)[0]][0];
        expect(task.data).toEqual({
            repoPath: "/repo",
        });
        expect(elementWithDataId("repo-details-branches-count").textContent).toBe("2");
        expect(elementWithDataId("branches-pane-row-main").textContent).toBe("mainHEAD");
        expect(paneTaskCount(ziggy)).toBe(0);
    });

    test("shows why the branches could not be read when the task failed", async () => {
        const ziggy = installFakeTaskZiggy();
        await openBranchesPane();
        await screen.findByText("Loading the branches.");
        completeBranchesTask(ziggy, 0, {
            taskId: "",
            status: "failed",
            errorMessage: "Running git for-each-ref failed.",
            type: "branches",
            inputs: null,
        });
        expect((await screen.findByText("Running git for-each-ref failed.")).getAttribute("data-id")).toBe("branches-pane-error");
    });

    test("shows that there are no branches for a repo with none", async () => {
        const ziggy = installFakeTaskZiggy();
        await openBranchesPane();
        await screen.findByText("Loading the branches.");
        completeBranchesTask(ziggy, 0, {
            ...twoBranchesResult,
            outputs: {
                branches: [],
            },
        });
        expect((await screen.findByText("There are no branches.")).getAttribute("data-id")).toBe("branches-pane-empty");
        expect(elementWithDataId("repo-details-branches-count").textContent).toBe("0");
        expect(document.querySelector("[data-id=\"branches-pane-error\"]")).toBeNull();
    });

    test("the Branches link opens the Branches pane alone and makes it active and its close button closes it", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoBranches(ziggy);
        expect(paneElements().map(pane => pane.getAttribute("data-id"))).toEqual(["repo-details-pane", "branches-pane"]);
        expect(activePaneIds()).toEqual(["branches-pane"]);
        expect(isSelected("repo-details-branches")).toBe(true);
        expect(elementWithDataId("repo-details-branches").className).toContain(openRowClasses);
        expect(lastPaneStepIds()).toEqual(["breadcrumb-pane-branches"]);
        expect(document.querySelector("[data-id=\"branches-pane-resize-handle\"]")).toBeNull();
        expect(paneTaskCount(ziggy)).toBe(0);
        fireEvent.click(elementWithDataId("branches-pane-close"));
        expect(document.querySelector("[data-id=\"branches-pane\"]")).toBeNull();
        expect(activePaneIds()).toEqual(["repo-details-pane"]);
    });

    test("Right on the Branches pane's handle widens the pane and saves its width and the Branches pane keeps its place", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoBranches(ziggy);
        fireEvent.click(elementWithDataId("branches-pane-row-main"));
        setColumnWidth("branches-pane", 360);
        const handle = elementWithDataId("branches-pane-resize-handle");
        expect(handle.getAttribute("aria-label")).toBe("Resize the Branches pane");
        expect(handle.getAttribute("aria-valuemin")).toBe("300");
        expect(handle.getAttribute("aria-valuemax")).toBe("800");
        fireEvent.keyDown(handle, {
            key: "ArrowRight",
        });
        expect(styleWidth("branches-pane")).toBe("376px");
        expect(ziggy.setState).toHaveBeenCalledWith("paneWidths.branches", 376);
        expect(activePaneIds()).toEqual(["commit-pane"]);
    });

    test("the Branches pane maximises and collapses as the other panes do", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoBranches(ziggy);
        fireEvent.click(elementWithDataId("branches-pane-row-main"));
        expect(elementWithDataId("branches-pane-resize-handle")).not.toBeNull();
        fireEvent.click(elementWithDataId("branches-pane-maximise"));
        expect(elementWithDataId("branches-pane").className).toContain(maximisedPaneClasses);
        fireEvent.click(elementWithDataId("branches-pane-maximise"));
        expect(elementWithDataId("branches-pane").className).not.toContain(maximisedPaneClasses);
        fireEvent.click(elementWithDataId("branches-pane-collapse"));
        expect(document.querySelector("[data-id=\"branches-pane\"]")).toBeNull();
        expect(document.querySelector("[data-id=\"branches-pane-resize-handle\"]")).toBeNull();
        fireEvent.click(elementWithDataId("branches-pane-restore"));
        expect(elementWithDataId("branches-pane")).not.toBeNull();
    });

    test("clicking a branch opens the same commit pane, titled Commits and its branch, and reads its first page from the branch alone", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoBranches(ziggy);
        fireEvent.click(elementWithDataId("branches-pane-row-feature/x"));
        await findBusyCommitList();
        expect(taskTypeAt(ziggy, 0)).toBe("commits");
        expect(taskDataAt(ziggy, 0)).toEqual({
            repoPath: "/repo",
            pageSize: 50,
            start: null,
            refNames: ["refs/heads/feature/x"],
        });
        const paneIds = paneElements().map(pane => pane.getAttribute("data-id"));
        expect(paneIds).toEqual(["repo-details-pane", "branches-pane", "commit-pane"]);
        expect(activePaneIds()).toEqual(["commit-pane"]);
        expect(elementWithDataId("commit-pane-heading").textContent).toBe("Commits feature/x");
        expect(elementWithDataId("commit-pane").getAttribute("aria-label")).toBe("Commits feature/x");
        expect(isSelected("branches-pane-row-feature/x")).toBe(true);
        expect(elementWithDataId("branches-pane-row-feature/x").className).toContain(openRowClasses);
        expect(lastPaneStepIds()).toEqual(["breadcrumb-pane-branches", "breadcrumb-pane-branch"]);
        expect(paneTaskCount(ziggy)).toBe(1);
    });

    test("opening a commit in the branch pane opens the commit details pane and then the file pane", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoBranches(ziggy);
        fireEvent.click(elementWithDataId("branches-pane-row-feature/x"));
        completeTaskAt(ziggy, 0, {
            commits: [commitJson],
        });
        fireEvent.click(await screen.findByText("The first commit"));
        expect(taskTypeAt(ziggy, 1)).toBe("commit-details");
        completeCommitDetails(ziggy, 1);
        fireEvent.click(await screen.findByText("README.md"));
        const paneIds = paneElements().map(pane => pane.getAttribute("data-id"));
        expect(paneIds).toEqual(["repo-details-pane", "branches-pane", "commit-pane", "commit-details-pane", "file-pane"]);
        expect(lastPaneStepIds()).toEqual(["breadcrumb-pane-branches", "breadcrumb-pane-branch", "breadcrumb-pane-commit", "breadcrumb-pane-file"]);
    });

    test("reads the branch pane's later pages with the branch and how many commits it has read", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoBranches(ziggy);
        fireEvent.click(elementWithDataId("branches-pane-row-feature/x"));
        completeTaskAt(ziggy, 0, {
            commits: commitPageJson(0, 50),
        });
        await screen.findByText("Commit 0");
        scrollCommitListToEnd();
        expect(taskDataAt(ziggy, 1)).toEqual({
            repoPath: "/repo",
            pageSize: 50,
            start: {
                skipCount: 50,
            },
            refNames: ["refs/heads/feature/x"],
        });
    });

    test("opening another branch reads its commits afresh and drops the other branch's", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoBranches(ziggy);
        fireEvent.click(elementWithDataId("branches-pane-row-feature/x"));
        completeTaskAt(ziggy, 0, {
            commits: [commitJson],
        });
        await screen.findByText("The first commit");
        fireEvent.click(elementWithDataId("branches-pane-row-main"));
        expect(taskDataAt(ziggy, 1)).toMatchObject({
            refNames: ["refs/heads/main"],
        });
        expect((await findBusyCommitList()).children.length).toBe(0);
        expect(screen.queryByText("The first commit")).toBeNull();
        expect(elementWithDataId("commit-pane-heading").textContent).toBe("Commits main");
    });

    test("Down moves through the branches with the Branches pane active, Enter makes the branch pane active and Escape closes the panes one at a time", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoBranches(ziggy);
        pressKey("ArrowDown");
        expect(isSelected("branches-pane-row-feature/x")).toBe(true);
        pressKey("ArrowDown");
        expect(isSelected("branches-pane-row-main")).toBe(true);
        expect(activePaneIds()).toEqual(["branches-pane"]);
        const mainTask = paneTaskPositionsOfType(ziggy, "commits").at(-1) ?? -1;
        expect(taskDataAt(ziggy, mainTask)).toMatchObject({
            refNames: ["refs/heads/main"],
        });
        pressKey("Enter");
        expect(activePaneIds()).toEqual(["commit-pane"]);
        completeTaskAt(ziggy, mainTask, {
            commits: [commitJson, secondCommitJson],
        });
        await screen.findByText("The second commit");
        pressKey("ArrowDown");
        expect(isSelected(`commit-${commitJson.hash}`)).toBe(true);
        expect(elementWithDataId("commit-details-pane")).not.toBeNull();
        expect(activePaneIds()).toEqual(["commit-pane"]);
        pressKey("ArrowLeft");
        expect(activePaneIds()).toEqual(["branches-pane"]);
        pressKey("ArrowRight");
        expect(activePaneIds()).toEqual(["commit-pane"]);
        pressKey("Escape");
        expect(document.querySelector("[data-id=\"commit-details-pane\"]")).toBeNull();
        pressKey("Escape");
        expect(document.querySelector("[data-id=\"commit-pane\"]")).toBeNull();
        expect(activePaneIds()).toEqual(["branches-pane"]);
        expect(isSelected("branches-pane-row-main")).toBe(true);
        pressKey("Escape");
        expect(document.querySelector("[data-id=\"branches-pane\"]")).toBeNull();
        expect(activePaneIds()).toEqual(["repo-details-pane"]);
        expect(isSelected("repo-details-branches")).toBe(true);
    });
});

describe("RepoExplorerPage tags", () => {
    //
    // The tag details the mock of readTagDetails reads: the lightweight tag v1.0.
    //
    const tagDetails = {
        name: "v1.0",
        commitHash: commitJson.hash,
        commitTitle: "Add the notes",
        annotation: undefined,
    };

    beforeEach(() => {
        (readTags as jest.Mock).mockReset();
        (readTagDetails as jest.Mock).mockReset();
        (readTags as jest.Mock).mockImplementation((request, onRead) => onRead(ok(["v1.0"])));
        (readTagDetails as jest.Mock).mockImplementation((request, onRead) => onRead(ok(tagDetails)));
    });

    afterEach(() => {
        (readTags as jest.Mock).mockReset();
        (readTagDetails as jest.Mock).mockReset();
    });

    test("the tag pane's maximise and collapse buttons maximise and collapse it", async () => {
        installFakeTaskZiggy();
        renderRepoExplorerPage("/repos/graft");
        await screen.findByText("v1.0");
        fireEvent.click(elementWithDataId("repo-details-tag-v1.0"));
        fireEvent.click(elementWithDataId("tag-pane-collapse"));
        expect(document.querySelector("[data-id=\"tag-pane-strip\"]")).not.toBeNull();
        fireEvent.click(elementWithDataId("tag-pane-restore"));
        fireEvent.click(elementWithDataId("tag-maximise"));
        expect(elementWithDataId("tag-maximise").getAttribute("aria-label")).toBe("Restore the pane");
    });

    test("reads the repo's tags when it opens and lists them under the Tags heading", async () => {
        installFakeTaskZiggy();
        renderRepoExplorerPage("/repos/graft");
        await screen.findByText("v1.0");
        expect(readTags).toHaveBeenCalledTimes(1);
        expect((readTags as jest.Mock).mock.calls[0][0].repoPath).toBe("/repos/graft");
        expect(elementWithDataId("repo-details-tag-v1.0").textContent).toBe("v1.0");
    });

    test("a click on a tag opens the tag pane in place of the commit pane, with the tag's details", async () => {
        const ziggy = installFakeTaskZiggy();
        renderRepoExplorerPage("/repos/graft");
        await clickCommitsLink();
        expect(document.querySelector("[data-id=\"commit-pane\"]")).not.toBeNull();
        fireEvent.click(elementWithDataId("repo-details-tag-v1.0"));
        expect(document.querySelector("[data-id=\"commit-pane\"]")).toBeNull();
        expect(paneElements().map(pane => pane.getAttribute("data-id"))).toEqual(["repo-details-pane", "tag-pane"]);
        expect((readTagDetails as jest.Mock).mock.calls[0][0]).toMatchObject({
            repoPath: "/repos/graft",
            name: "v1.0",
        });
        expect(elementWithDataId("tag-heading").textContent).toBe("Tagv1.0");
        expect(elementWithDataId("tag-commit").textContent).toBe("1111111 Add the notes");
        expect(isSelected("repo-details-tag-v1.0")).toBe(true);
        expect(activePaneIds()).toEqual(["repo-details-pane"]);
        expect(lastPaneStepIds()).toEqual(["breadcrumb-pane-tag"]);
        expect(paneTaskCount(ziggy)).toBe(1);
    });

    test("Down moves to the tag, Enter opens its pane active, Left and Right move between the panes and Escape closes it", async () => {
        installFakeTaskZiggy();
        renderRepoExplorerPage("/repos/graft");
        await screen.findByText("v1.0");
        pressKey("ArrowDown");
        pressKey("ArrowDown");
        pressKey("ArrowDown");
        expect(isSelected("repo-details-branches")).toBe(true);
        expect(elementWithDataId("branches-pane")).not.toBeNull();
        expect(activePaneIds()).toEqual(["repo-details-pane"]);
        pressKey("ArrowDown");
        expect(isSelected("repo-details-tag-v1.0")).toBe(true);
        expect(elementWithDataId("tag-pane")).not.toBeNull();
        expect(activePaneIds()).toEqual(["repo-details-pane"]);
        pressKey("Enter");
        expect(activePaneIds()).toEqual(["tag-pane"]);
        pressKey("ArrowLeft");
        expect(activePaneIds()).toEqual(["repo-details-pane"]);
        pressKey("ArrowRight");
        expect(activePaneIds()).toEqual(["tag-pane"]);
        pressKey("ArrowDown");
        expect(activePaneIds()).toEqual(["tag-pane"]);
        pressKey("Escape");
        expect(document.querySelector("[data-id=\"tag-pane\"]")).toBeNull();
        expect(activePaneIds()).toEqual(["repo-details-pane"]);
        expect(isSelected("repo-details-tag-v1.0")).toBe(true);
    });

    test("the tag pane's close button closes it", async () => {
        installFakeTaskZiggy();
        renderRepoExplorerPage("/repos/graft");
        fireEvent.click(await screen.findByText("v1.0"));
        fireEvent.click(elementWithDataId("tag-close"));
        expect(document.querySelector("[data-id=\"tag-pane\"]")).toBeNull();
        expect(activePaneIds()).toEqual(["repo-details-pane"]);
    });

    test("shows why the tags could not be read", async () => {
        (readTags as jest.Mock).mockImplementation((request, onRead) => onRead(err({
            name: "TaskFailed",
            message: "Running git for-each-ref failed.",
        })));
        installFakeTaskZiggy();
        renderRepoExplorerPage("/repos/graft");
        expect((await screen.findByText("Running git for-each-ref failed.")).getAttribute("data-id")).toBe("repo-details-tags-error");
        expect(elementWithDataId("repo-details-tags").children.length).toBe(0);
    });
});

//
// Shows the repo explorer page, opens the commit pane and lists the commit, then opens the commit
// pane's options drop-down and ends its branch refs task with main and other.
//
async function openBranchOptions(ziggy: FakeTaskZiggy): Promise<void> {
    renderRepoExplorerPage("/repo");
    await clickCommitsLink();
    await findBusyCommitList();
    completeTaskAt(ziggy, 0, {
        commits: [commitJson],
    });
    await screen.findByText("The first commit");
    fireEvent.click(elementWithDataId("commit-pane-options"));
    expect(taskTypeAt(ziggy, 1)).toBe("branch-refs");
    expect(taskDataAt(ziggy, 1)).toEqual({
        repoPath: "/repo",
    });
    completeTaskAt(ziggy, 1, {
        refNames: ["refs/heads/main", "refs/heads/other"],
    });
    await waitFor(() => expect(document.querySelector("[data-id=\"commit-pane-options-toggle-refs/heads/other\"]")).not.toBeNull());
}

//
// Returns the input of the options drop-down's toggle for the branch, which shows whether it is
// visible.
//
function branchToggleOf(refName: string): HTMLInputElement {
    const toggle = elementWithDataId(`commit-pane-options-toggle-${refName}`);
    expect(toggle).toBeInstanceOf(HTMLInputElement);
    //
    // Jest's expect does not narrow the type, and the check above has already failed the test when
    // the toggle is not an input.
    //
    return toggle as HTMLInputElement;
}

describe("RepoExplorerPage commit list options", () => {
    test("hiding a branch reads the list afresh from the visible branches, and showing them all reads every branch", async () => {
        const ziggy = installFakeTaskZiggy();
        await openBranchOptions(ziggy);
        fireEvent.click(elementWithDataId("commit-pane-options-toggle-refs/heads/other"));
        await waitFor(() => expect(paneTaskCount(ziggy)).toBe(3));
        expect(taskTypeAt(ziggy, 2)).toBe("commits");
        expect(taskDataAt(ziggy, 2)).toEqual({
            repoPath: "/repo",
            pageSize: 50,
            start: null,
            refNames: ["refs/heads/main"],
        });

        fireEvent.click(elementWithDataId("commit-pane-options-show-all"));
        await waitFor(() => expect(paneTaskCount(ziggy)).toBe(4));
        expect(taskDataAt(ziggy, 3)).toEqual({
            repoPath: "/repo",
            pageSize: 50,
            start: null,
            refNames: null,
        });
    });

    test("Show only this branch reads the list from the selected branch alone", async () => {
        const ziggy = installFakeTaskZiggy();
        await openBranchOptions(ziggy);
        fireEvent.click(elementWithDataId("commit-pane-options-branch-refs/heads/other"));
        fireEvent.click(elementWithDataId("commit-pane-options-show-only"));
        await waitFor(() => expect(paneTaskCount(ziggy)).toBe(3));
        expect(taskDataAt(ziggy, 2)).toEqual({
            repoPath: "/repo",
            pageSize: 50,
            start: null,
            refNames: ["refs/heads/other"],
        });
    });

    test("opening the drop-down again reads the branches afresh and keeps the ones read before listed", async () => {
        const ziggy = installFakeTaskZiggy();
        await openBranchOptions(ziggy);
        fireEvent.keyDown(screen.getByRole("dialog"), {
            key: "Escape",
        });
        await waitFor(() => expect(document.querySelector("[data-id=\"commit-pane-options-menu\"]")).toBeNull());
        fireEvent.click(elementWithDataId("commit-pane-options"));
        expect(taskTypeAt(ziggy, 2)).toBe("branch-refs");
        expect(document.querySelector("[data-id=\"commit-pane-options-toggle-refs/heads/main\"]")).not.toBeNull();
    });

    test("shows why the branches could not be read", async () => {
        const ziggy = installFakeTaskZiggy();
        renderRepoExplorerPage("/repo");
        await clickCommitsLink();
        await findBusyCommitList();
        fireEvent.click(elementWithDataId("commit-pane-options"));
        expect(taskTypeAt(ziggy, 1)).toBe("branch-refs");
        const task = paneTask(ziggy, 1);
        act(() => {
            paneTaskListener(ziggy, 1)({
                taskId: task.taskId,
                result: {
                    taskId: task.taskId,
                    status: "failed",
                    errorMessage: "Running git for-each-ref failed.",
                    type: "branch-refs",
                    inputs: null,
                },
            });
        });
        expect((await screen.findByText("Running git for-each-ref failed.")).getAttribute("data-id")).toBe("commit-pane-options-error");
    });

    test("closing the commit pane shows every branch again when it opens next", async () => {
        const ziggy = installFakeTaskZiggy();
        await openBranchOptions(ziggy);
        fireEvent.click(elementWithDataId("commit-pane-options-toggle-refs/heads/other"));
        await waitFor(() => expect(paneTaskCount(ziggy)).toBe(3));
        fireEvent.keyDown(screen.getByRole("dialog"), {
            key: "Escape",
        });
        await waitFor(() => expect(document.querySelector("[data-id=\"commit-pane-options-menu\"]")).toBeNull());
        fireEvent.click(elementWithDataId("commit-pane-close"));
        await waitFor(() => expect(document.querySelector("[data-id=\"commit-pane\"]")).toBeNull());
        await clickCommitsLink();
        await waitFor(() => expect(paneTaskCount(ziggy)).toBe(4));
        expect(taskDataAt(ziggy, 3)).toEqual({
            repoPath: "/repo",
            pageSize: 50,
            start: null,
            refNames: null,
        });
    });

    test("the branch pane has the commit pane's options button, showing only its branch, and Show all branches reads every branch", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoBranches(ziggy);
        fireEvent.click(elementWithDataId("branches-pane-row-feature/x"));
        await findBusyCommitList();
        fireEvent.click(elementWithDataId("commit-pane-options"));
        expect(taskTypeAt(ziggy, 1)).toBe("branch-refs");
        completeTaskAt(ziggy, 1, {
            refNames: ["refs/heads/feature/x", "refs/heads/main"],
        });
        await waitFor(() => expect(document.querySelector("[data-id=\"commit-pane-options-toggle-refs/heads/main\"]")).not.toBeNull());
        const branchToggle = branchToggleOf("refs/heads/feature/x");
        const mainToggle = branchToggleOf("refs/heads/main");
        expect(branchToggle.checked).toBe(true);
        expect(branchToggle.disabled).toBe(true);
        expect(mainToggle.checked).toBe(false);
        expect(elementWithDataId("commit-pane-options-branch-refs/heads/feature/x").classList.contains("Mui-selected")).toBe(true);

        fireEvent.click(elementWithDataId("commit-pane-options-show-all"));
        await waitFor(() => expect(paneTaskCount(ziggy)).toBe(3));
        expect(taskDataAt(ziggy, 2)).toEqual({
            repoPath: "/repo",
            pageSize: 50,
            start: null,
            refNames: null,
        });
        expect(elementWithDataId("commit-pane-heading").textContent).toBe("Commits feature/x");
    });

    test("a branch opened after the commit pane hid a branch reads only its own branch", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoBranches(ziggy);
        await clickCommitsLink();
        fireEvent.click(elementWithDataId("commit-pane-options"));
        completeTaskAt(ziggy, 1, {
            refNames: ["refs/heads/feature/x", "refs/heads/main"],
        });
        await waitFor(() => expect(document.querySelector("[data-id=\"commit-pane-options-toggle-refs/heads/main\"]")).not.toBeNull());
        fireEvent.click(elementWithDataId("commit-pane-options-toggle-refs/heads/main"));
        await waitFor(() => expect(paneTaskCount(ziggy)).toBe(3));
        fireEvent.keyDown(screen.getByRole("dialog"), {
            key: "Escape",
        });
        await waitFor(() => expect(document.querySelector("[data-id=\"commit-pane-options-menu\"]")).toBeNull());
        fireEvent.click(elementWithDataId("repo-details-branches"));
        fireEvent.click(elementWithDataId("branches-pane-row-main"));
        await waitFor(() => expect(paneTaskCount(ziggy)).toBe(4));
        expect(taskDataAt(ziggy, 3)).toEqual({
            repoPath: "/repo",
            pageSize: 50,
            start: null,
            refNames: ["refs/heads/main"],
        });
        expect(paneTaskCount(ziggy)).toBe(4);
    });
});

//
// The listing of /repos, the directory the directory browser tests browse: a repo and a directory
// that is not one.
//
const reposListing: IDirectoryListing = {
    path: "/repos",
    parentPath: "/",
    directories: [
        {
            name: "graft",
            path: "/repos/graft",
            isRepo: true,
        },
        {
            name: "notes",
            path: "/repos/notes",
            isRepo: false,
        },
    ],
};

//
// The mock of listDirectory, which Jest makes of lib/directories.
//
const listDirectoryMock = listDirectory as jest.MockedFunction<typeof listDirectory>;

//
// Ends the directory browser's latest read with the result.
//
function endDirectoryRead(result: Result<IDirectoryListing, IListDirectoryError>): void {
    const calls = listDirectoryMock.mock.calls;
    act(() => {
        calls[calls.length - 1][1](result);
    });
}

//
// Shows the page with no repo open, waits for the directory browser to start reading and ends the
// read with /repos.
//
async function browseRepos(): Promise<FakeTaskZiggy> {
    listDirectoryMock.mockClear();
    const ziggy = installFakeTaskZiggy();
    renderRepoExplorerPage(undefined);
    await waitFor(() => expect(listDirectoryMock).toHaveBeenCalled());
    endDirectoryRead({
        ok: true,
        value: reposListing,
    });
    await screen.findByText("graft");
    return ziggy;
}

//
// Returns true when the directory browser pane shows the active pane's border.
//
function isBrowserActive(): boolean {
    return elementWithDataId("directory-browser-pane").className.includes(activePaneClasses);
}

describe("RepoExplorerPage directory browser", () => {
    test("a click on a repo opens it with the Commits link selected, the commit pane open and active and its commits read", async () => {
        const ziggy = await browseRepos();
        fireEvent.click(elementWithDataId("directory-tree-row-graft"));
        expect(await screen.findByText("/repos/graft")).not.toBeNull();
        expect(isSelected("repo-details-commits")).toBe(true);
        expect(activePaneIds()).toEqual(["commit-pane"]);
        expect(isBrowserActive()).toBe(false);
        expect(paneTask(ziggy, 0).taskType).toBe("commits");
        expect(lastPaneStepIds()).toEqual(["breadcrumb-pane-commits"]);
        expect(setActivePane).toHaveBeenLastCalledWith("commit-pane");
        expect(listDirectoryMock).toHaveBeenCalledTimes(1);
    });

    test("a click on a repo gives the keys to the page, so Down moves through its commit pane", async () => {
        await browseRepos();
        expect(document.activeElement).toBe(elementWithDataId("directory-tree"));
        fireEvent.mouseDown(elementWithDataId("directory-tree-row-graft"));
        fireEvent.click(elementWithDataId("directory-tree-row-graft"));
        await screen.findByText("/repos/graft");
        expect(isBrowserActive()).toBe(false);
        expect(document.activeElement).toBe(elementWithDataId("repo-explorer-page"));
    });

    test("Down onto a repo opens it with its repo details pane alone, while the directory browser pane stays active and keeps the keys", async () => {
        const ziggy = await browseRepos();
        expect(document.activeElement).toBe(elementWithDataId("directory-tree"));
        pressKey("ArrowDown");
        expect(isSelected("directory-tree-row-graft")).toBe(true);
        expect(await screen.findByText("/repos/graft")).not.toBeNull();
        expect(isBrowserActive()).toBe(true);
        expect(activePaneIds()).toEqual([]);
        expect(document.activeElement).toBe(elementWithDataId("directory-tree"));
        expect(paneElements().map(pane => pane.getAttribute("data-id"))).toEqual(["repo-details-pane"]);
        expect(isSelected("repo-details-commits")).toBe(false);
        expect(paneTaskPositionsOfType(ziggy, "commits")).toEqual([]);
        expect(setActivePane).toHaveBeenLastCalledWith("directory-browser-pane");
    });

    test("Down onto a directory that is not a repo leaves the open repo as it is and Up back onto that repo keeps it as it is", async () => {
        const ziggy = await browseRepos();
        pressKey("ArrowDown");
        await screen.findByText("/repos/graft");
        const tasksOnRepo = (ziggy.addTask as jest.Mock).mock.calls.length;
        pressKey("ArrowDown");
        expect(isSelected("directory-tree-row-notes")).toBe(true);
        expect(screen.getByText("/repos/graft")).not.toBeNull();
        expect(isBrowserActive()).toBe(true);
        pressKey("ArrowUp");
        expect(isSelected("directory-tree-row-graft")).toBe(true);
        expect(screen.getByText("/repos/graft")).not.toBeNull();
        expect((ziggy.addTask as jest.Mock).mock.calls.length).toBe(tasksOnRepo);
        expect(document.activeElement).toBe(elementWithDataId("directory-tree"));
    });

    test("Enter on the repo Down opened opens it with its commits and makes the commit pane active", async () => {
        const ziggy = await browseRepos();
        pressKey("ArrowDown");
        await screen.findByText("/repos/graft");
        pressKey("Enter");
        await waitFor(() => expect(activePaneIds()).toEqual(["commit-pane"]));
        expect(isBrowserActive()).toBe(false);
        expect(paneTaskPositionsOfType(ziggy, "commits")).toHaveLength(1);
        expect(document.activeElement).toBe(elementWithDataId("repo-explorer-page"));
    });

    test("a click on a directory that is not a repo opens no repo", async () => {
        await browseRepos();
        fireEvent.click(elementWithDataId("directory-tree-row-notes"));
        expect(document.querySelector("[data-id=\"repo-explorer-columns\"]")).toBeNull();
        expect(isBrowserActive()).toBe(true);
    });

    test("a click on the repo open opens it afresh with its commits", async () => {
        await browseRepos();
        fireEvent.click(elementWithDataId("directory-tree-row-graft"));
        await screen.findByText("/repos/graft");
        pressKey("Escape");
        expect(document.querySelector("[data-id=\"commit-pane\"]")).toBeNull();
        fireEvent.click(elementWithDataId("directory-tree-row-graft"));
        expect(activePaneIds()).toEqual(["commit-pane"]);
    });

    test("Open in new window starts a new window on the repo and leaves this one as it was", async () => {
        const ziggy = await browseRepos();
        const newWindow = jest.fn().mockResolvedValue(undefined);
        Object.assign(ziggy, {
            newWindow,
        });
        fireEvent.click(elementWithDataId("directory-tree-menu-graft"));
        fireEvent.click(screen.getByText("Open in new window"));
        expect(newWindow).toHaveBeenCalledWith(["--open-repo", "/repos/graft"]);
        expect(document.querySelector("[data-id=\"repo-explorer-columns\"]")).toBeNull();
    });

    test("shows why a new window could not be started in an error toast", async () => {
        const ziggy = await browseRepos();
        Object.assign(ziggy, {
            newWindow: jest.fn().mockRejectedValue(new Error("NewWindowUnavailable")),
        });
        fireEvent.click(elementWithDataId("directory-tree-menu-graft"));
        fireEvent.click(screen.getByText("Open in new window"));
        expect((await screen.findByText(/could not open a new window/)).textContent).toBe("Graft could not open a new window on the repo /repos/graft: Error: NewWindowUnavailable. Try again, or open the repo in this window.");
    });

    test("Left moves from the repo details pane to the directory browser pane, which keeps every key but Right, and Right moves back", async () => {
        await browseRepos();
        fireEvent.click(elementWithDataId("directory-tree-row-graft"));
        await screen.findByText("/repos/graft");
        pressKey("ArrowLeft");
        expect(activePaneIds()).toEqual(["repo-details-pane"]);
        pressKey("ArrowLeft");
        expect(activePaneIds()).toEqual([]);
        expect(isBrowserActive()).toBe(true);
        expect(setActivePane).toHaveBeenLastCalledWith("directory-browser-pane");
        expect(document.activeElement).toBe(elementWithDataId("directory-tree"));
        pressKey("ArrowDown");
        pressKey("m");
        expect(isSelected("repo-details-commits")).toBe(true);
        expect(isSelected("directory-tree-row-notes")).toBe(true);
        expect(isPaneHidden("repo-details-pane")).toBe(false);
        act(() => {
            fireEvent.keyDown(document.activeElement ?? document.body, {
                key: "ArrowRight",
                ctrlKey: true,
            });
        });
        expect(isBrowserActive()).toBe(true);
        pressKey("ArrowRight");
        expect(activePaneIds()).toEqual(["repo-details-pane"]);
        expect(document.activeElement).toBe(elementWithDataId("repo-explorer-page"));
    });

    test("Right is left to a button in the directory browser pane", async () => {
        await browseRepos();
        fireEvent.click(elementWithDataId("directory-tree-row-graft"));
        await screen.findByText("/repos/graft");
        pressKey("ArrowLeft");
        pressKey("ArrowLeft");
        act(() => {
            //
            // elementWithDataId returns an Element, which has no focus, and the Home directory
            // button is an HTMLElement, so the cast gives the test its focus.
            //
            (elementWithDataId("directory-browser-home") as HTMLElement).focus();
        });
        pressKey("ArrowRight");
        expect(isBrowserActive()).toBe(true);
    });

    test("Escape in the commit pane closes it, and Escape in the repo details pane closes the repo and makes the directory browser pane active", async () => {
        await browseRepos();
        fireEvent.click(elementWithDataId("directory-tree-row-graft"));
        await screen.findByText("/repos/graft");
        pressKey("Escape");
        expect(activePaneIds()).toEqual(["repo-details-pane"]);
        pressKey("Escape");
        expect(document.querySelector("[data-id=\"repo-explorer-columns\"]")).toBeNull();
        expect(isBrowserActive()).toBe(true);
        expect(setActivePane).toHaveBeenLastCalledWith("directory-browser-pane");
        expect(screen.getByText("notes")).not.toBeNull();
    });

    test("the repo details pane's close button closes the repo", async () => {
        await browseRepos();
        fireEvent.click(elementWithDataId("directory-tree-row-graft"));
        await screen.findByText("/repos/graft");
        fireEvent.click(elementWithDataId("repo-details-close"));
        expect(document.querySelector("[data-id=\"repo-explorer-columns\"]")).toBeNull();
        expect(isBrowserActive()).toBe(true);
    });

    test("a click in the directory browser pane makes it active, and a click in a pane of the repo makes that pane active", async () => {
        await browseRepos();
        fireEvent.click(elementWithDataId("directory-tree-row-graft"));
        await screen.findByText("/repos/graft");
        fireEvent.mouseDown(elementWithDataId("directory-browser-heading"));
        expect(isBrowserActive()).toBe(true);
        expect(activePaneIds()).toEqual([]);
        fireEvent.click(elementWithDataId("repo-details-name"));
        expect(isBrowserActive()).toBe(false);
        expect(activePaneIds()).toEqual(["repo-details-pane"]);
    });

    test("hides the directory browser pane while a pane of the repo is maximised, and shows it again when the repo closes", async () => {
        await browseRepos();
        fireEvent.click(elementWithDataId("directory-tree-row-graft"));
        await screen.findByText("/repos/graft");
        pressKey("m");
        const browserColumn = elementWithDataId("directory-browser-pane").parentElement;
        expect(browserColumn?.className.split(" ")).toContain("hidden");
        expect(elementWithDataId("repo-explorer-page").className).toContain(pageWidthClass(true));
        pressKey("m");
        expect(browserColumn?.className.split(" ")).not.toContain("hidden");
        pressKey("m");
        fireEvent.click(elementWithDataId("repo-details-close"));
        expect(elementWithDataId("directory-browser-pane").parentElement?.className.split(" ")).not.toContain("hidden");
    });

    test("opening another repo with File, then Open repo, opens it with the repo details pane alone and keeps the directory browser as it was", async () => {
        await browseRepos();
        fireEvent.click(elementWithDataId("directory-tree-row-graft"));
        await screen.findByText("/repos/graft");
        fireEvent.click(screen.getByText("Open the other repo"));
        expect(await screen.findByText("/other-repo")).not.toBeNull();
        expect(activePaneIds()).toEqual(["repo-details-pane"]);
        expect(document.querySelector("[data-id=\"commit-pane\"]")).toBeNull();
        expect(screen.getByText("notes")).not.toBeNull();
        expect(listDirectoryMock).toHaveBeenCalledTimes(1);
    });
});

describe("startingExplorerState", () => {
    test("opens the repo details pane alone for a repo opened with File, then Open repo", () => {
        expect(startingExplorerState(false)).toBe(initialRepoExplorerState);
    });

    test("opens the commit pane, active, with the Commits link selected for a repo opened with its commits", () => {
        expect(startingExplorerState(true)).toEqual({
            ...selectLink(COMMITS_LINK),
            activePaneIndex: 1,
        });
    });
});

describe("browserColumnClass", () => {
    test("hides the directory browser pane's column while a pane is maximised and shows it otherwise", () => {
        expect(browserColumnClass(true)).toBe("hidden");
        expect(browserColumnClass(false)).toBe("flex");
    });
});

//
// Presses Ctrl+F with the focus where it is, as a user does to start the active pane's search.
//
function pressSearchKey(): void {
    act(() => {
        fireEvent.keyDown(document.activeElement ?? document.body, {
            key: "f",
            ctrlKey: true,
        });
    });
}

//
// Types `text` into the search box whose data-id starts with `boxDataId` and presses Enter, which
// applies the search at once.
//
function searchFor(boxDataId: string, text: string): void {
    const input = elementWithDataId(`${boxDataId}-input`);
    fireEvent.change(input, {
        target: {
            value: text,
        },
    });
    fireEvent.keyDown(input, {
        key: "Enter",
    });
}

//
// Gives the keys back to the repo explorer page, as clicking a row of a pane does, so a test can
// press the explorer's keys after typing a search.
//
function focusPage(): void {
    act(() => {
        //
        // elementWithDataId returns an Element, which has no focus method. The cast is safe because
        // the page's element is a main element, which is an HTMLElement.
        //
        (elementWithDataId("repo-explorer-page") as HTMLElement).focus();
    });
}

describe("RepoExplorerPage search", () => {
    test("Ctrl+F in the commit pane shows its search box with the keys in it, and a search lists only the matching commits", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressSearchKey();
        expect(document.activeElement).toBe(elementWithDataId("commit-search-input"));
        searchFor("commit-search", "second");
        expect(document.querySelector("[data-id=\"commit-1111111111111111111111111111111111111111\"]")).toBeNull();
        expect(elementWithDataId("commit-2222222222222222222222222222222222222222")).toBeTruthy();
        expect(elementWithDataId("commit-search-result").textContent).toBe("1 of 2");
        expect(activePaneIds()).toEqual(["commit-pane"]);
    });

    test("Up, Down and Enter move through and open the matching commits only, and a hidden selection is dropped", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressKey("ArrowDown");
        expect(isSelected("commit-1111111111111111111111111111111111111111")).toBe(true);
        pressSearchKey();
        searchFor("commit-search", "second");
        focusPage();
        pressKey("Enter");
        expect(activePaneIds()).toEqual(["commit-pane"]);
        pressKey("ArrowUp");
        expect(isSelected("commit-2222222222222222222222222222222222222222")).toBe(true);
        pressKey("ArrowDown");
        expect(isSelected("commit-2222222222222222222222222222222222222222")).toBe(true);
        pressKey("Enter");
        expect(activePaneIds()).toEqual(["commit-details-pane"]);
        expect(paneTask(ziggy, paneTaskCount(ziggy) - 1).data).toEqual({
            repoPath: "/repo",
            hash: "2222222222222222222222222222222222222222",
        });
    });

    test("a search that keeps the selected commit leaves it selected", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressKey("ArrowDown");
        pressSearchKey();
        searchFor("commit-search", "first");
        expect(isSelected("commit-1111111111111111111111111111111111111111")).toBe(true);
    });

    test("shows a message when no commit read so far matches", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressSearchKey();
        searchFor("commit-search", "nothing here");
        expect(elementWithDataId("commits-no-matches").textContent).toBe("No commits read so far match the search.");
        expect(elementWithDataId("commit-search-result").textContent).toBe("No matches");
    });

    test("Escape ends the search, lists every commit again and gives the keys back to the page with the commit pane active", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressSearchKey();
        searchFor("commit-search", "second");
        fireEvent.keyDown(elementWithDataId("commit-search-input"), {
            key: "Escape",
        });
        expect(document.querySelector("[data-id=\"commit-search\"]")).toBeNull();
        expect(elementWithDataId("commit-1111111111111111111111111111111111111111")).toBeTruthy();
        expect(document.activeElement).toBe(elementWithDataId("repo-explorer-page"));
        expect(activePaneIds()).toEqual(["commit-pane"]);
        pressKey("ArrowDown");
        expect(isSelected("commit-1111111111111111111111111111111111111111")).toBe(true);
    });

    test("the search button starts the search and its close button ends it", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        fireEvent.click(elementWithDataId("commit-pane-search"));
        expect(document.activeElement).toBe(elementWithDataId("commit-search-input"));
        searchFor("commit-search", "second");
        fireEvent.click(elementWithDataId("commit-search-close"));
        expect(document.querySelector("[data-id=\"commit-search\"]")).toBeNull();
        expect(elementWithDataId("commit-1111111111111111111111111111111111111111")).toBeTruthy();
    });

    test("reads no further page of commits while a search is applied, and reads on once it ends", async () => {
        const ziggy = installFakeTaskZiggy();
        await listFirstPage(ziggy);
        fireEvent.click(elementWithDataId("commit-pane-search"));
        searchFor("commit-search", "Commit 4");
        scrollCommitListToEnd();
        expect(paneTaskCount(ziggy)).toBe(1);
        fireEvent.click(elementWithDataId("commit-search-close"));
        scrollCommitListToEnd();
        expect(paneTaskCount(ziggy)).toBe(2);
    });

    test("opening another link's pane ends the commit search", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressSearchKey();
        searchFor("commit-search", "second");
        fireEvent.click(screen.getByText("Changes"));
        fireEvent.click(screen.getByText("Commits"));
        completeTaskAt(ziggy, 2, {
            commits: [commitJson, secondCommitJson],
        });
        await screen.findByText("The first commit");
        expect(document.querySelector("[data-id=\"commit-search\"]")).toBeNull();
    });

    test("Ctrl+F in the commit details pane searches the changed files, without the Commit details row", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressKey("ArrowDown");
        pressKey("Enter");
        completeCommitDetails(ziggy, 1);
        await screen.findByText("notes.txt");
        expect(isSelected("changed-file-notes.txt")).toBe(true);
        pressSearchKey();
        expect(document.activeElement).toBe(elementWithDataId("changed-files-search-input"));
        searchFor("changed-files-search", "notes");
        expect(document.querySelector("[data-id=\"changed-file-README.md\"]")).toBeNull();
        expect(document.querySelector("[data-id=\"commit-details-row\"]")).toBeNull();
        expect(elementWithDataId("changed-files-search-result").textContent).toBe("1 of 2");
        focusPage();
        pressKey("ArrowDown");
        expect(isSelected("changed-file-notes.txt")).toBe(true);
        pressKey("Enter");
        expect(elementWithDataId("file-pane-path").textContent).toBe("notes.txt");
    });

    test("shows a message when no changed file matches, and closing the commit details pane ends the file search", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressKey("ArrowDown");
        pressKey("Enter");
        completeCommitDetails(ziggy, 1);
        await screen.findByText("notes.txt");
        pressSearchKey();
        searchFor("changed-files-search", "nothing here");
        expect(elementWithDataId("changed-files-no-matches").textContent).toBe("No changed file matches the search.");
        fireEvent.click(elementWithDataId("commit-details-close"));
        pressKey("Enter");
        completeCommitDetails(ziggy, 2);
        await screen.findByText("notes.txt");
        expect(document.querySelector("[data-id=\"changed-files-search\"]")).toBeNull();
        expect(elementWithDataId("commit-details-row")).toBeTruthy();
    });

    test("Ctrl+F in the changes pane searches both lists, and the keys move through and open the matching files only", async () => {
        const ziggy = installFakeTaskZiggy();
        await openChanges(ziggy);
        pressKey("ArrowRight");
        expect(activePaneIds()).toEqual(["changes-pane"]);
        pressSearchKey();
        expect(document.activeElement).toBe(elementWithDataId("changes-search-box-input"));
        searchFor("changes-search-box", "old");
        expect(elementWithDataId("changes-unstaged-empty").textContent).toBe("No unstaged file matches the search.");
        expect(elementWithDataId("change-staged-old.txt")).toBeTruthy();
        expect(elementWithDataId("changes-search-box-result").textContent).toBe("1 of 2");
        focusPage();
        pressKey("ArrowDown");
        expect(isSelected("change-staged-old.txt")).toBe(true);
        pressKey("Enter");
        expect(elementWithDataId("file-pane-path").textContent).toBe("old.txt");
    });

    test("a changes search that hides the selected file unselects it", async () => {
        const ziggy = installFakeTaskZiggy();
        await openChanges(ziggy);
        pressKey("ArrowRight");
        pressKey("ArrowDown");
        expect(isSelected("change-unstaged-notes.txt")).toBe(true);
        pressSearchKey();
        searchFor("changes-search-box", "old");
        expect(elementWithDataId("change-staged-old.txt").className).not.toContain("Mui-selected");
        expect(elementWithDataId("changes-staged-heading").textContent).toBe("Staged (1)");
    });

    test("Ctrl+F does nothing in a pane with no search, in a collapsed pane or in a text box", async () => {
        const ziggy = installFakeTaskZiggy();
        await openChanges(ziggy);
        pressSearchKey();
        expect(document.querySelector("[data-id=\"changes-search-box\"]")).toBeNull();
        pressKey("ArrowRight");
        pressKey("c");
        pressSearchKey();
        expect(document.querySelector("[data-id=\"changes-search-box\"]")).toBeNull();
        pressKey("c");
        act(() => {
            (elementWithDataId("commit-summary") as HTMLElement).focus();
        });
        pressSearchKey();
        expect(document.querySelector("[data-id=\"changes-search-box\"]")).toBeNull();
    });

    test("Ctrl+F does nothing in the file pane", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        fireEvent.click(elementWithDataId("changed-file-README.md"));
        pressKey("ArrowRight");
        expect(activePaneIds()).toEqual(["file-pane"]);
        pressSearchKey();
        expect(document.querySelector("[data-id=\"changed-files-search\"]")).toBeNull();
        expect(document.querySelector("[data-id=\"commit-search\"]")).toBeNull();
    });
});

describe("RepoExplorerPage file list views", () => {
    //
    // Ends the commit details task the page queued at the index among the panes' tasks, with
    // docs/guide.md and README.md as the commit's changed files, so the tree view draws a
    // directory row.
    //
    function completeCommitDetailsNested(ziggy: FakeTaskZiggy, index: number): void {
        completeTaskAt(ziggy, index, {
            commit: commitJson,
            changedFiles: [
                {
                    status: "A",
                    path: "docs/guide.md",
                    linesAdded: 1,
                    linesDeleted: 0,
                    isBinary: false,
                },
                {
                    status: "A",
                    path: "README.md",
                    linesAdded: 1,
                    linesDeleted: 0,
                    isBinary: false,
                },
            ],
        });
    }

    //
    // Shows the repo explorer page, clicks its Changes link and ends the working changes task with
    // docs/guide.md unstaged and old.txt staged, so the tree view draws a directory row.
    //
    async function openChangesNested(ziggy: FakeTaskZiggy): Promise<void> {
        renderRepoExplorerPage("/repo");
        fireEvent.click(await screen.findByText("Changes"));
        await screen.findByText("Loading the changes.");
        completeTaskAt(ziggy, 0, {
            unstaged: [
                {
                    status: "M",
                    path: "docs/guide.md",
                },
            ],
            staged: [
                {
                    status: "D",
                    path: "old.txt",
                },
            ],
        });
        await screen.findByText("Unstaged (1)");
    }

    test("moves the changed files through the views in order with T in the commit details pane and saves each view", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressKey("ArrowDown");
        pressKey("Enter");
        completeCommitDetailsNested(ziggy, 1);
        expect(elementWithDataId("commit-details-files-row-docs")).toBeTruthy();
        pressKey("t");
        expect(document.querySelector("[data-id=\"commit-details-files-row-docs\"]")).toBeNull();
        expect(elementWithDataId("changed-file-docs/guide.md-path")?.firstElementChild?.className).toContain("whitespace-nowrap");
        pressKey("t");
        expect(elementWithDataId("changed-file-docs/guide.md-path")?.firstElementChild?.className).toContain("grid-cols-");
        pressKey("t");
        expect(elementWithDataId("commit-details-files-row-docs")).toBeTruthy();
        expect((ziggy.setState as jest.Mock).mock.calls).toEqual([
            ["fileList.view", "paths"],
            ["fileList.view", "columns"],
            ["fileList.view", "tree"],
        ]);
    });

    test("moves both lists through the views in order with T in the changes pane and saves each view", async () => {
        const ziggy = installFakeTaskZiggy();
        await openChangesNested(ziggy);
        pressKey("ArrowRight");
        expect(elementWithDataId("changes-unstaged-files-row-docs")).toBeTruthy();
        pressKey("t");
        expect(document.querySelector("[data-id=\"changes-unstaged-files-row-docs\"]")).toBeNull();
        expect(elementWithDataId("change-unstaged-docs/guide.md-path")?.firstElementChild?.className).toContain("whitespace-nowrap");
        pressKey("t");
        expect(elementWithDataId("change-unstaged-docs/guide.md-path")?.firstElementChild?.className).toContain("grid-cols-");
        pressKey("t");
        expect(elementWithDataId("changes-unstaged-files-row-docs")).toBeTruthy();
        expect((ziggy.setState as jest.Mock).mock.calls).toEqual([
            ["fileList.view", "paths"],
            ["fileList.view", "columns"],
            ["fileList.view", "tree"],
        ]);
    });

    test("keeps the selected file and the open file's pane when the view changes in the commit details pane", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressKey("ArrowDown");
        pressKey("Enter");
        completeCommitDetails(ziggy, 1);
        pressKey("ArrowDown");
        expect(isSelected("changed-file-README.md")).toBe(true);
        expect(elementWithDataId("file-pane-path").textContent).toBe("README.md");
        pressKey("t");
        pressKey("t");
        expect(isSelected("changed-file-README.md")).toBe(true);
        expect(elementWithDataId("file-pane-path").textContent).toBe("README.md");
    });

    test("keeps the selected file and the open file's pane when the view changes in the changes pane", async () => {
        const ziggy = installFakeTaskZiggy();
        await openChangesNested(ziggy);
        pressKey("ArrowRight");
        pressKey("ArrowDown");
        expect(isSelected("change-unstaged-docs/guide.md")).toBe(true);
        expect(elementWithDataId("file-pane-path").textContent).toBe("guide.md");
        pressKey("t");
        expect(isSelected("change-unstaged-docs/guide.md")).toBe(true);
        expect(elementWithDataId("file-pane-path").textContent).toBe("guide.md");
    });

    test("starts with the view saved in the state file", async () => {
        const ziggy = installFakeTaskZiggy();
        (ziggy.getState as jest.Mock).mockResolvedValue("columns");
        await listTwoCommits(ziggy);
        pressKey("ArrowDown");
        pressKey("Enter");
        completeCommitDetails(ziggy, 1);
        expect(elementWithDataId("changed-file-notes.txt-path")?.firstElementChild?.children.length).toBe(2);
    });

    test("leaves the views as they are when T is pressed in a pane with no file list", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressKey("ArrowDown");
        pressKey("t");
        expect((ziggy.setState as jest.Mock).mock.calls).toEqual([]);
    });

    test("leaves T to a text box and changes no view", async () => {
        const ziggy = installFakeTaskZiggy();
        await openCommitDetails(ziggy);
        const textBox = document.createElement("input");
        elementWithDataId("repo-explorer-page").appendChild(textBox);
        const event = new KeyboardEvent("keydown", {
            key: "t",
            bubbles: true,
            cancelable: true,
        });
        act(() => {
            textBox.dispatchEvent(event);
        });
        expect(event.defaultPrevented).toBe(false);
        expect((ziggy.setState as jest.Mock).mock.calls).toEqual([]);
        textBox.remove();
    });

    test("changes no view when T is held with Shift, Ctrl, Alt or Cmd", async () => {
        const ziggy = installFakeTaskZiggy();
        await listTwoCommits(ziggy);
        pressKey("ArrowDown");
        pressKey("Enter");
        completeCommitDetails(ziggy, 1);
        const presses: KeyboardEventInit[] = [
            {
                key: "T",
                shiftKey: true,
            },
            {
                key: "t",
                ctrlKey: true,
            },
            {
                key: "t",
                altKey: true,
            },
            {
                key: "t",
                metaKey: true,
            },
        ];
        for (const init of presses) {
            const event = new KeyboardEvent("keydown", {
                bubbles: true,
                cancelable: true,
                ...init,
            });
            act(() => {
                document.body.dispatchEvent(event);
            });
        }
        expect((ziggy.setState as jest.Mock).mock.calls).toEqual([]);
    });
});

describe("repo explorer page performance marks", () => {
    afterEach(() => {
        leaveTestMode();
    });

    test("records repo-explorer:key-pressed each time the page takes a key, in test mode", async () => {
        const fake = installFakePerformance(true);
        const ziggy = installFakeTaskZiggy();
        //
        // Down and Enter open the commit pane, each taken by the page, so the mark is recorded
        // for each of them.
        //
        await listTwoCommits(ziggy);
        expect(fake.marks.filter(mark => mark.name === "repo-explorer:key-pressed")).toHaveLength(2);
        pressKey("ArrowDown");
        expect(fake.marks.filter(mark => mark.name === "repo-explorer:key-pressed")).toHaveLength(3);
    });
});
