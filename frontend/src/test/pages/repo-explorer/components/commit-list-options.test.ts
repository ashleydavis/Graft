//
// Tests the commit list options: renders the options button with a set of branches and checks
// that a click opens the drop-down and reports it opened, that it lists each branch by name with a
// toggle showing whether it is visible, that a toggle and a row report the visibility they change
// it to, that "Show only this branch" is disabled with no row selected and hides the others with
// one, that "Show all branches" shows them all, that it shows the loading text and the error, and
// that Escape and a click outside close it. It checks the Columns group lists each column's switch
// with its name and what the column shows, that a switch reports the column and whether it shows,
// and that each switch has a data-id.
//

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createElement } from "react";
import { allBranchesVisible, IBranchVisibility } from "../../../../lib/branch-visibility";
import { commitTableColumns, defaultColumnChoices } from "../../../../lib/table-columns";
import { CommitListOptions } from "../../../../pages/repo-explorer/components/commit-list-options";

//
// The branches of a repo with main, other and the remote-tracking branch origin/main.
//
const refNames = ["refs/heads/main", "refs/heads/other", "refs/remotes/origin/main"];

//
// Returns the element with the data-id, searching the whole page because the drop-down draws
// outside the pane, and fails the test when there is none.
//
function elementWithDataId(dataId: string): HTMLElement {
    const element = document.querySelector<HTMLElement>(`[data-id="${dataId}"]`);
    expect(element).toBeInstanceOf(HTMLElement);
    //
    // Jest's expect does not narrow the type, and the check above has already failed the test when
    // the element is missing.
    //
    return element as HTMLElement;
}

//
// Returns whether the page has an element with the data-id.
//
function hasElementWithDataId(dataId: string): boolean {
    return document.querySelector(`[data-id="${dataId}"]`) !== null;
}

//
// Reads a branch's toggle, the switch's input.
//
function toggleOf(refName: string): HTMLInputElement {
    const toggle = elementWithDataId(`commit-pane-options-toggle-${refName}`);
    expect(toggle).toBeInstanceOf(HTMLInputElement);
    //
    // The check above has already failed the test when the toggle is not an input.
    //
    return toggle as HTMLInputElement;
}

//
// The callbacks the options were rendered with, so a test checks what they were called with.
//
interface IOptionsCallbacks {
    // Called when the drop-down opens.
    onOpen: jest.Mock;

    // Called with the visibility the drop-down changed it to.
    onChangeVisibility: jest.Mock;
}

//
// Renders the options with the branches, the error and the visibility, clicks the button to open
// the drop-down and returns the callbacks.
//
function renderOpenOptions(names: string[] | undefined, error: string | undefined, visibility: IBranchVisibility): IOptionsCallbacks {
    const onOpen = jest.fn();
    const onChangeVisibility = jest.fn();
    render(createElement(CommitListOptions, {
        refNames: names,
        error,
        visibility,
        columns: commitTableColumns,
        choices: defaultColumnChoices(commitTableColumns),
        onOpen,
        onChangeVisibility,
        onChangeColumn: jest.fn(),
        onResetColumns: jest.fn(),
    }));
    fireEvent.click(elementWithDataId("commit-pane-options"));
    return {
        onOpen,
        onChangeVisibility,
    };
}

describe("CommitListOptions", () => {
    test("the button is named for what it does and opens the drop-down under it", () => {
        const onOpen = jest.fn();
        render(createElement(CommitListOptions, {
            refNames,
            error: undefined,
            visibility: allBranchesVisible,
            columns: commitTableColumns,
            choices: defaultColumnChoices(commitTableColumns),
            onOpen,
            onChangeVisibility: jest.fn(),
            onChangeColumn: jest.fn(),
            onResetColumns: jest.fn(),
        }));
        const button = elementWithDataId("commit-pane-options");
        expect(button.getAttribute("aria-label")).toBe("Commit list options");
        expect(button.getAttribute("aria-expanded")).toBe("false");
        expect(button.querySelector("svg.fa-sliders")).not.toBeNull();
        expect(hasElementWithDataId("commit-pane-options-menu")).toBe(false);

        fireEvent.click(button);
        expect(onOpen).toHaveBeenCalledTimes(1);
        expect(button.getAttribute("aria-expanded")).toBe("true");
        expect(screen.getByRole("dialog").getAttribute("aria-label")).toBe("Commit list options");
        expect(elementWithDataId("commit-pane-options-branches-heading").textContent).toBe("Branches");
    });

    test("lists each branch by name with its toggle on, as every branch starts visible", () => {
        renderOpenOptions(refNames, undefined, allBranchesVisible);
        expect(elementWithDataId("commit-pane-options-branch-refs/heads/main").textContent).toBe("main");
        expect(elementWithDataId("commit-pane-options-branch-refs/heads/other").textContent).toBe("other");
        expect(elementWithDataId("commit-pane-options-branch-refs/remotes/origin/main").textContent).toBe("origin/main");
        for (const refName of refNames) {
            expect(toggleOf(refName).checked).toBe(true);
            expect(toggleOf(refName).disabled).toBe(false);
        }
        expect(toggleOf("refs/heads/other").getAttribute("aria-label")).toBe("Show the other branch");
    });

    test("a toggle reports the branch hidden, and a hidden branch's toggle reports it shown", () => {
        const { onChangeVisibility } = renderOpenOptions(refNames, undefined, {
            shownRefNames: ["refs/heads/other", "refs/remotes/origin/main"],
            selectedRefName: undefined,
        });
        expect(toggleOf("refs/heads/main").checked).toBe(false);
        fireEvent.click(toggleOf("refs/heads/other"));
        expect(onChangeVisibility).toHaveBeenLastCalledWith({
            shownRefNames: ["refs/remotes/origin/main"],
            selectedRefName: undefined,
        });
        fireEvent.click(toggleOf("refs/heads/main"));
        expect(onChangeVisibility).toHaveBeenLastCalledWith({
            shownRefNames: undefined,
            selectedRefName: undefined,
        });
    });

    test("disables the toggle of the only visible branch", () => {
        renderOpenOptions(refNames, undefined, {
            shownRefNames: ["refs/remotes/origin/main"],
            selectedRefName: undefined,
        });
        expect(toggleOf("refs/remotes/origin/main").disabled).toBe(true);
        expect(toggleOf("refs/heads/main").disabled).toBe(false);
    });

    test("clicking a row reports the branch selected and marks the selected row", () => {
        const { onChangeVisibility } = renderOpenOptions(refNames, undefined, {
            shownRefNames: undefined,
            selectedRefName: "refs/heads/main",
        });
        expect(elementWithDataId("commit-pane-options-branch-refs/heads/main").classList.contains("Mui-selected")).toBe(true);
        expect(elementWithDataId("commit-pane-options-branch-refs/heads/other").classList.contains("Mui-selected")).toBe(false);
        fireEvent.click(elementWithDataId("commit-pane-options-branch-refs/heads/other"));
        expect(onChangeVisibility).toHaveBeenCalledWith({
            shownRefNames: undefined,
            selectedRefName: "refs/heads/other",
        });
    });

    test("Show only this branch is disabled while no row is selected", () => {
        const { onChangeVisibility } = renderOpenOptions(refNames, undefined, allBranchesVisible);
        const showOnly = elementWithDataId("commit-pane-options-show-only");
        expect(showOnly.textContent).toBe("Show only this branch");
        expect(showOnly.hasAttribute("disabled")).toBe(true);
        fireEvent.click(showOnly);
        expect(onChangeVisibility).not.toHaveBeenCalled();
    });

    test("Show only this branch hides every other branch", () => {
        const { onChangeVisibility } = renderOpenOptions(refNames, undefined, {
            shownRefNames: undefined,
            selectedRefName: "refs/heads/other",
        });
        fireEvent.click(elementWithDataId("commit-pane-options-show-only"));
        expect(onChangeVisibility).toHaveBeenCalledWith({
            shownRefNames: ["refs/heads/other"],
            selectedRefName: "refs/heads/other",
        });
    });

    test("Show only this branch shows only the selected branch while the branches are read", () => {
        const visibility: IBranchVisibility = {
            shownRefNames: undefined,
            selectedRefName: "refs/heads/other",
        };
        const { onChangeVisibility } = renderOpenOptions(undefined, undefined, visibility);
        fireEvent.click(elementWithDataId("commit-pane-options-show-only"));
        expect(onChangeVisibility).toHaveBeenCalledWith({
            shownRefNames: ["refs/heads/other"],
            selectedRefName: "refs/heads/other",
        });
    });

    test("Show all branches shows every branch", () => {
        const { onChangeVisibility } = renderOpenOptions(refNames, undefined, {
            shownRefNames: ["refs/heads/other", "refs/remotes/origin/main"],
            selectedRefName: undefined,
        });
        const showAll = elementWithDataId("commit-pane-options-show-all");
        expect(showAll.textContent).toBe("Show all branches");
        fireEvent.click(showAll);
        expect(onChangeVisibility).toHaveBeenCalledWith({
            shownRefNames: undefined,
            selectedRefName: undefined,
        });
    });

    test("shows that the branches are loading until they are read", () => {
        renderOpenOptions(undefined, undefined, allBranchesVisible);
        expect(elementWithDataId("commit-pane-options-loading").textContent).toBe("Loading the branches.");
        expect(hasElementWithDataId("commit-pane-options-branches")).toBe(false);
    });

    test("shows why the branches could not be read", () => {
        renderOpenOptions(refNames, "Running git for-each-ref failed.", allBranchesVisible);
        expect(elementWithDataId("commit-pane-options-error").textContent).toBe("Running git for-each-ref failed.");
        expect(hasElementWithDataId("commit-pane-options-branches")).toBe(false);
    });

    test("closes the drop-down on Escape", async () => {
        renderOpenOptions(refNames, undefined, allBranchesVisible);
        fireEvent.keyDown(screen.getByRole("dialog"), {
            key: "Escape",
        });
        await waitFor(() => expect(hasElementWithDataId("commit-pane-options-menu")).toBe(false));
    });

    test("closes the drop-down on a click outside it", async () => {
        renderOpenOptions(refNames, undefined, allBranchesVisible);
        fireEvent.click(elementWithDataId("commit-pane-options-backdrop"));
        await waitFor(() => expect(hasElementWithDataId("commit-pane-options-menu")).toBe(false));
    });
});

describe("CommitListOptions columns", () => {
    //
    // Reads a column's switch, the MUI Switch's input, by its data-id.
    //
    function columnToggleOf(column: string): HTMLInputElement {
        const toggle = document.querySelector<HTMLElement>(`[data-id="commit-pane-options-toggle-column-${column}"]`);
        expect(toggle).toBeInstanceOf(HTMLElement);
        expect(toggle).toBeInstanceOf(HTMLInputElement);
        //
        // The checks above have already failed the test when the toggle is missing or not an input.
        //
        return toggle as HTMLInputElement;
    }

    test("lists each column under a Columns heading with its name, what it shows and its switch", () => {
        renderOpenOptions(refNames, undefined, allBranchesVisible);
        expect(elementWithDataId("commit-pane-options-columns-heading").textContent).toBe("Columns");
        for (const { id, label, detail } of commitTableColumns) {
            const toggle = columnToggleOf(id);
            expect(toggle.getAttribute("aria-label")).toBe(`Show the ${label.toLowerCase()} column`);
            const row = toggle.closest("div.grid");
            expect(row?.textContent).toBe(`${label}${detail}`);
        }
    });

    test("shows each switch as its column shows, with no saved choice the message and the badges on and the rest off", () => {
        renderOpenOptions(refNames, undefined, allBranchesVisible);
        expect(columnToggleOf("message").checked).toBe(true);
        expect(columnToggleOf("badges").checked).toBe(true);
        expect(columnToggleOf("author").checked).toBe(false);
        expect(columnToggleOf("date").checked).toBe(false);
        expect(columnToggleOf("hash").checked).toBe(false);
    });

    test("has a Reset columns button under the switches that reports the click", () => {
        const onResetColumns = jest.fn();
        render(createElement(CommitListOptions, {
            refNames,
            error: undefined,
            visibility: allBranchesVisible,
            columns: commitTableColumns,
            choices: defaultColumnChoices(commitTableColumns),
            onOpen: jest.fn(),
            onChangeVisibility: jest.fn(),
            onChangeColumn: jest.fn(),
            onResetColumns,
        }));
        fireEvent.click(elementWithDataId("commit-pane-options"));
        const button = elementWithDataId("commit-pane-options-reset-columns");
        expect(button.textContent).toBe("Reset columns");
        fireEvent.click(button);
        expect(onResetColumns).toHaveBeenCalledTimes(1);
    });

    test("a switch reports the column and whether it shows", () => {
        const onChangeColumn = jest.fn();
        render(createElement(CommitListOptions, {
            refNames,
            error: undefined,
            visibility: allBranchesVisible,
            columns: commitTableColumns,
            choices: defaultColumnChoices(commitTableColumns),
            onOpen: jest.fn(),
            onChangeVisibility: jest.fn(),
            onChangeColumn,
            onResetColumns: jest.fn(),
        }));
        fireEvent.click(elementWithDataId("commit-pane-options"));
        fireEvent.click(columnToggleOf("author"));
        expect(onChangeColumn).toHaveBeenLastCalledWith("author", true);
        fireEvent.click(columnToggleOf("badges"));
        expect(onChangeColumn).toHaveBeenLastCalledWith("badges", false);
    });
});
