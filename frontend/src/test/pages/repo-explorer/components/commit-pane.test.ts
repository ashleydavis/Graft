//
// Tests the commit pane: renders it with commits and checks that it holds the commit list in a
// card headed "Commits", or "Commits" and the branch's name as the branch pane, that never shrinks,
// passes the selected and open commits on to the list, marks the pane active with a border in the
// style guide's active pane colour, that clicking a commit reports its hash and that its close
// button reports a close.
// It checks the maximise button reports a click and the card fills the repo explorer while
// maximised.
// It checks the collapse button and the strip drawn while the pane is collapsed, and that the
// options button shows in its header before the maximise button, in the branch pane as in the
// commit pane.
//

import { fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { allBranchesVisible, initialBranchVisibility } from "../../../../lib/branch-visibility";
import { ICommit } from "../../../../lib/commits";
import { commitTableColumns, ITableColumnChoices } from "../../../../lib/table-columns";
import { maximisedPaneClasses } from "../../../../pages/repo-explorer/components/pane-width";
import { activePaneClasses } from "../../../../pages/repo-explorer/components/active-pane-style";
import { openRowClasses } from "../../../../pages/repo-explorer/components/commit-list";
import { CommitPane } from "../../../../pages/repo-explorer/components/commit-pane";
import { IFakeListLayout, installFakeListLayout } from "../../../fake-list-layout";
import { fakeSearchMode } from "../../../fake-search-mode";

//
// The fake layout each test runs with, so the commit list has a height to draw its rows in.
//
let layout: IFakeListLayout;

beforeEach(() => {
    layout = installFakeListLayout();
});

afterEach(() => {
    layout.uninstall();
});

//
// Makes what the commit list's columns are set to with the columns named shown and every width left
// to the column's own.
//
function choicesWith(shownColumnIds: string[]): ITableColumnChoices {
    const choices: ITableColumnChoices = {};
    for (const column of commitTableColumns) {
        choices[column.id] = {
            shown: shownColumnIds.includes(column.id),
            widthPx: undefined,
        };
    }
    return choices;
}

//
// Every column showing, so the rows show every part of a commit as the pane always could.
//
const allChoices: ITableColumnChoices = choicesWith(["message", "badges", "author", "date", "hash"]);

//
// A commit to list.
//
const commit: ICommit = {
    hash: "1111111111111111111111111111111111111111",
    parentHashes: [],
    refs: ["HEAD -> main"],
    authorName: "Ada Author",
    authorEmail: "ada@example.com",
    authorDate: new Date("2026-01-01T12:00:00Z"),
    committerName: "Ada Author",
    committerEmail: "ada@example.com",
    committerDate: new Date("2026-01-01T12:00:00Z"),
    title: "The first commit",
    description: "",
};

//
// Renders the pane with the commit selected and open, active or not, with the callbacks, in en-US
// and UTC.
//
function renderPane(isActive: boolean, onSelectCommit: jest.Mock, onClose: jest.Mock): HTMLElement {
    const { container } = render(createElement(CommitPane, {
        branch: undefined,
        commits: [commit],
        isLoading: false,
        error: undefined,
        hasReadLastPage: true,
        selectedHash: commit.hash,
        openHash: commit.hash,
        isActive,
        isMaximised: false,
        onToggleMaximise: jest.fn(),
        isCollapsed: false,
        onToggleCollapse: jest.fn(),
        dateFormat: {
            locale: "en-US",
            timeZone: "UTC",
        },
        onSelectCommit,
        onNearEnd: jest.fn(),
        onClose,
        width: undefined,
        search: fakeSearchMode(undefined),
        readCount: 1,
        branchRefNames: undefined,
        branchRefsError: undefined,
        branchVisibility: allBranchesVisible,
        onOpenOptions: jest.fn(),
        onChangeBranchVisibility: jest.fn(),
        choices: allChoices,
        onChangeColumn: jest.fn(),
        onResizeColumn: jest.fn(),
        onResetColumns: jest.fn(),
    }));
    return container;
}

describe("CommitPane", () => {
    test("holds the commit list in a card headed Commits that never shrinks", () => {
        const container = renderPane(false, jest.fn(), jest.fn());
        const pane = container.querySelector("[data-id=\"commit-pane\"]");
        expect(pane?.className).toContain("flex-none");
        expect(pane?.className).toContain("rounded-[var(--radius-lg)]");
        expect(pane?.querySelector("[data-id=\"commit-pane-heading\"]")?.textContent).toBe("Commits");
        //
        // The badge column holds a hidden copy of the badges it measures, so "main" is in it twice.
        //
        expect(pane?.querySelector("[data-id=\"commit-list\"]")?.textContent).toBe("The first commitmainmainAda AuthorJan 11111111");
    });

    test("is headed Commits and the branch's name, in the commit details pane's hash style, as the branch pane", () => {
        const { container } = render(createElement(CommitPane, {
            branch: "feature/x",
            commits: [commit],
            isLoading: false,
            error: undefined,
            hasReadLastPage: false,
            selectedHash: undefined,
            openHash: undefined,
            isActive: false,
            isMaximised: false,
            onToggleMaximise: jest.fn(),
            isCollapsed: false,
            onToggleCollapse: jest.fn(),
            width: undefined,
            search: fakeSearchMode(undefined),
            readCount: 1,
            branchRefNames: undefined,
            branchRefsError: undefined,
            branchVisibility: allBranchesVisible,
            onOpenOptions: jest.fn(),
            onChangeBranchVisibility: jest.fn(),
            choices: allChoices,
            onChangeColumn: jest.fn(),
            onResizeColumn: jest.fn(),
            onResetColumns: jest.fn(),
            dateFormat: {
                locale: "en-US",
                timeZone: "UTC",
            },
            onSelectCommit: jest.fn(),
            onNearEnd: jest.fn(),
            onClose: jest.fn(),
        }));
        const pane = container.querySelector("[data-id=\"commit-pane\"]");
        expect(pane?.getAttribute("aria-label")).toBe("Commits feature/x");
        const heading = pane?.querySelector("[data-id=\"commit-pane-heading\"]");
        expect(heading?.textContent).toBe("Commits feature/x");
        const title = heading?.querySelector("span");
        expect(title?.className).toContain("flex");
        expect(title?.className).toContain("items-baseline");
        expect(title?.className).toContain("gap-2");
        const branchName = title?.querySelector("code");
        expect(branchName?.textContent).toBe("feature/x");
        expect(branchName?.className).toBe("font-[family-name:var(--font-mono)] text-[length:var(--text-sm)] font-[var(--weight-normal)] text-[var(--color-text-muted)]");
    });

    test("shows the options button in its header, before the maximise button, in the commit pane and the branch pane alike", () => {
        for (const branch of [undefined, "feature/x"]) {
            const onOpenOptions = jest.fn();
            const { container, unmount } = render(createElement(CommitPane, {
                branch,
                commits: [commit],
                isLoading: false,
                error: undefined,
                hasReadLastPage: false,
                selectedHash: undefined,
                openHash: undefined,
                isActive: false,
                isMaximised: false,
                onToggleMaximise: jest.fn(),
                isCollapsed: false,
                onToggleCollapse: jest.fn(),
                width: undefined,
                search: fakeSearchMode(undefined),
                readCount: 1,
                branchRefNames: ["refs/heads/feature/x", "refs/heads/main"],
                branchRefsError: undefined,
                branchVisibility: initialBranchVisibility("feature/x"),
                onOpenOptions,
                onChangeBranchVisibility: jest.fn(),
                choices: allChoices,
                onChangeColumn: jest.fn(),
                onResizeColumn: jest.fn(),
                onResetColumns: jest.fn(),
                dateFormat: {
                    locale: "en-US",
                    timeZone: "UTC",
                },
                onSelectCommit: jest.fn(),
                onNearEnd: jest.fn(),
                onClose: jest.fn(),
            }));
            const options = screen.getByRole("button", {
                name: "Commit list options",
            });
            expect(container.contains(options)).toBe(true);
            expect(options.getAttribute("data-id")).toBe("commit-pane-options");
            expect(options.nextElementSibling?.getAttribute("data-id")).toBe("commit-pane-maximise");
            fireEvent.click(options);
            expect(onOpenOptions).toHaveBeenCalledTimes(1);
            expect(document.querySelector("[data-id=\"commit-pane-options-menu\"]")).not.toBeNull();
            unmount();
        }
    });

    test("shows the selected commit as selected and the open commit as open", () => {
        const container = renderPane(false, jest.fn(), jest.fn());
        expect(container.querySelector(`[data-id="commit-${commit.hash}"]`)?.className).toContain("Mui-selected");
        expect(container.querySelector(`[data-id="commit-${commit.hash}"]`)?.className).toContain(openRowClasses);
    });

    test("draws its border in the style guide's active pane colour while it is active", () => {
        const container = renderPane(true, jest.fn(), jest.fn());
        expect(container.querySelector<HTMLElement>("[data-id=\"commit-pane\"]")?.className).toContain(activePaneClasses);
    });

    test("keeps its grey border while it is not active", () => {
        const container = renderPane(false, jest.fn(), jest.fn());
        expect(container.querySelector<HTMLElement>("[data-id=\"commit-pane\"]")?.className).not.toContain(activePaneClasses);
    });

    test("passes on that the last page has been read, so the list shows the end of list row", () => {
        const container = renderPane(false, jest.fn(), jest.fn());
        expect(container.querySelector("[data-id=\"commits-end\"]")?.textContent).toBe("That is every commit.");
    });

    test("reports the hash of the commit the user clicks", () => {
        const onSelectCommit = jest.fn();
        renderPane(false, onSelectCommit, jest.fn());
        fireEvent.click(screen.getByText("The first commit"));
        expect(onSelectCommit).toHaveBeenCalledWith(commit.hash);
    });

    test("shows a close button with a Close tooltip at the right of its header that reports a close", async () => {
        const onClose = jest.fn();
        const container = renderPane(false, jest.fn(), onClose);
        const header = container.querySelector("[data-id=\"commit-pane-heading\"]")?.parentElement;
        const closeButton = container.querySelector<HTMLElement>("[data-id=\"commit-pane-close\"]");
        expect(header?.lastElementChild).toBe(closeButton);
        expect(closeButton?.getAttribute("aria-label")).toBe("Close commits");
        fireEvent.mouseOver(screen.getByLabelText("Close commits"));
        expect((await screen.findByRole("tooltip")).textContent).toBe("Close");
        fireEvent.click(screen.getByLabelText("Close commits"));
        expect(onClose).toHaveBeenCalledTimes(1);
    });
});

describe("CommitPane maximise button", () => {
    test("reports a click and fills the repo explorer while the pane is maximised", () => {
        const onToggleMaximise = jest.fn();
        const { container } = render(createElement(CommitPane, {
            branch: undefined,
            commits: [commit],
            isLoading: false,
            error: undefined,
            hasReadLastPage: false,
            selectedHash: undefined,
            openHash: undefined,
            isActive: true,
            isMaximised: true,
            onToggleMaximise,
            isCollapsed: false,
            onToggleCollapse: jest.fn(),
            dateFormat: {
                locale: "en-US",
                timeZone: "UTC",
            },
            onSelectCommit: jest.fn(),
            onNearEnd: jest.fn(),
            onClose: jest.fn(),
            width: undefined,
            search: fakeSearchMode(undefined),
            readCount: 1,
            branchRefNames: undefined,
            branchRefsError: undefined,
            branchVisibility: allBranchesVisible,
            onOpenOptions: jest.fn(),
            onChangeBranchVisibility: jest.fn(),
            choices: allChoices,
            onChangeColumn: jest.fn(),
            onResizeColumn: jest.fn(),
            onResetColumns: jest.fn(),
        }));
        expect(container.querySelector("[data-id=\"commit-pane\"]")?.className).toContain(maximisedPaneClasses);
        expect(container.querySelector("[data-id=\"commit-pane-collapse\"]")).toBeNull();
        const button = screen.getByLabelText("Restore the pane");
        expect(button.getAttribute("data-id")).toBe("commit-pane-maximise");
        fireEvent.click(button);
        expect(onToggleMaximise).toHaveBeenCalledTimes(1);
    });
});

describe("CommitPane collapse", () => {
    test("reports a click on its collapse button in its header", () => {
        const onToggleCollapse = jest.fn();
        const { container } = render(createElement(CommitPane, {
            branch: undefined,
            commits: [commit],
            isLoading: false,
            error: undefined,
            hasReadLastPage: false,
            selectedHash: undefined,
            openHash: undefined,
            isActive: false,
            isMaximised: false,
            onToggleMaximise: jest.fn(),
            isCollapsed: false,
            onToggleCollapse,
            dateFormat: {
                locale: "en-US",
                timeZone: "UTC",
            },
            onSelectCommit: jest.fn(),
            onNearEnd: jest.fn(),
            onClose: jest.fn(),
            width: undefined,
            search: fakeSearchMode(undefined),
            readCount: 1,
            branchRefNames: undefined,
            branchRefsError: undefined,
            branchVisibility: allBranchesVisible,
            onOpenOptions: jest.fn(),
            onChangeBranchVisibility: jest.fn(),
            choices: allChoices,
            onChangeColumn: jest.fn(),
            onResizeColumn: jest.fn(),
            onResetColumns: jest.fn(),
        }));
        const collapse = container.querySelector<HTMLElement>("[data-id=\"commit-pane-collapse\"]");
        expect(collapse).not.toBeNull();

        //
        // The cast is safe because the expect above fails the test on null, and a type guard cannot
        // narrow it because Jest's expect does not narrow the type.
        //
        fireEvent.click(collapse as HTMLElement);
        expect(onToggleCollapse).toHaveBeenCalledTimes(1);
    });

    test("draws the strip with Commits down it in its place while it is collapsed, and reports a click on its restore button", () => {
        const onToggleCollapse = jest.fn();
        const { container } = render(createElement(CommitPane, {
            branch: undefined,
            commits: [commit],
            isLoading: false,
            error: undefined,
            hasReadLastPage: false,
            selectedHash: undefined,
            openHash: undefined,
            isActive: false,
            isMaximised: false,
            onToggleMaximise: jest.fn(),
            isCollapsed: true,
            onToggleCollapse,
            dateFormat: {
                locale: "en-US",
                timeZone: "UTC",
            },
            onSelectCommit: jest.fn(),
            onNearEnd: jest.fn(),
            onClose: jest.fn(),
            width: undefined,
            search: fakeSearchMode(undefined),
            readCount: 1,
            branchRefNames: undefined,
            branchRefsError: undefined,
            branchVisibility: allBranchesVisible,
            onOpenOptions: jest.fn(),
            onChangeBranchVisibility: jest.fn(),
            choices: allChoices,
            onChangeColumn: jest.fn(),
            onResizeColumn: jest.fn(),
            onResetColumns: jest.fn(),
        }));
        expect(container.querySelector("[data-id=\"commit-pane\"]")).toBeNull();
        expect(container.querySelector("[data-id=\"commit-list\"]")).toBeNull();
        expect(container.querySelector("[data-id=\"commit-pane-strip\"]")?.getAttribute("aria-label")).toBe("Commits");
        expect(container.querySelector("[data-id=\"commit-pane-strip-title\"]")?.textContent).toBe("Commits");
        fireEvent.click(screen.getByLabelText("Restore commits"));
        expect(onToggleCollapse).toHaveBeenCalledTimes(1);
    });
});

describe("CommitPane columns", () => {
    test("shows or hides each column's parts in every row as the choices prop says", () => {
        const { container } = render(createElement(CommitPane, {
            branch: undefined,
            commits: [commit],
            isLoading: false,
            error: undefined,
            hasReadLastPage: true,
            selectedHash: undefined,
            openHash: undefined,
            isActive: false,
            isMaximised: false,
            onToggleMaximise: jest.fn(),
            isCollapsed: false,
            onToggleCollapse: jest.fn(),
            width: undefined,
            search: fakeSearchMode(undefined),
            readCount: 1,
            branchRefNames: undefined,
            branchRefsError: undefined,
            branchVisibility: allBranchesVisible,
            onOpenOptions: jest.fn(),
            onChangeBranchVisibility: jest.fn(),
            choices: choicesWith(["message", "date"]),
            onChangeColumn: jest.fn(),
            onResizeColumn: jest.fn(),
            onResetColumns: jest.fn(),
            dateFormat: {
                locale: "en-US",
                timeZone: "UTC",
            },
            onSelectCommit: jest.fn(),
            onNearEnd: jest.fn(),
            onClose: jest.fn(),
        }));
        const row = container.querySelector(`[data-id="commit-${commit.hash}"]`);
        expect(row?.textContent).toBe(`The first commitJan 1`);
        expect(container.querySelector(`[data-id="commit-refs-${commit.hash}"]`)).toBeNull();
        expect(container.querySelector("[data-id=\"commit-list-header-author\"]")).toBeNull();
        expect(container.querySelector("[data-id=\"commit-list-header-date\"]")).not.toBeNull();
        expect(container.querySelector("[data-id=\"commit-list-header-hash\"]")).toBeNull();
    });

    test("the options drop-down's column switches report the column and whether it shows", () => {
        const onChangeColumn = jest.fn();
        render(createElement(CommitPane, {
            branch: undefined,
            commits: [commit],
            isLoading: false,
            error: undefined,
            hasReadLastPage: true,
            selectedHash: undefined,
            openHash: undefined,
            isActive: false,
            isMaximised: false,
            onToggleMaximise: jest.fn(),
            isCollapsed: false,
            onToggleCollapse: jest.fn(),
            width: undefined,
            search: fakeSearchMode(undefined),
            readCount: 1,
            branchRefNames: undefined,
            branchRefsError: undefined,
            branchVisibility: allBranchesVisible,
            onOpenOptions: jest.fn(),
            onChangeBranchVisibility: jest.fn(),
            choices: choicesWith(["message", "badges"]),
            onChangeColumn,
            onResizeColumn: jest.fn(),
            onResetColumns: jest.fn(),
            dateFormat: {
                locale: "en-US",
                timeZone: "UTC",
            },
            onSelectCommit: jest.fn(),
            onNearEnd: jest.fn(),
            onClose: jest.fn(),
        }));
        fireEvent.click(screen.getByLabelText("Commit list options"));
        const authorToggle = document.querySelector<HTMLInputElement>("[data-id=\"commit-pane-options-toggle-column-author\"]");
        expect(authorToggle?.checked).toBe(false);
        //
        // The cast is safe because the expect above fails the test on null, and a type guard cannot
        // narrow it because Jest's expect does not narrow the type.
        //
        fireEvent.click(authorToggle as HTMLInputElement);
        expect(onChangeColumn).toHaveBeenCalledWith("author", true);
    });
});
