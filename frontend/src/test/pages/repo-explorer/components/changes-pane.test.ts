//
// Tests the changes pane: renders it with changes and checks that it shows the header's summary,
// the unstaged list above the staged list with their counts and rows, the stage and unstage
// buttons, what it shows while the changes load, when they could not be read and when there are
// none, that each row and button reports its file, that a button's click does not select its row
// and that the pane marks the selected and open rows and its active border. It
// checks the collapse button and the strip drawn while the pane is collapsed. It checks the stage
// button's tooltip shows what the button does and what that means and a row's path shows the full
// path in a tooltip. It checks the commit section under the lists: the Summary box above the
// Description box, each reporting its changes, the Commit button counts the staged files, is
// disabled while the summary is empty or no file is staged, with a tooltip that names what is
// missing, and reports its click once enabled, and while a commit runs it becomes the Cancel
// Commit button, in the danger button style and filling the section's width, with a spinner named
// "Committing", which reports its click.
// It checks the maximise button reports a click and the card fills the repo explorer while
// maximised, and keeps its own width otherwise. It checks the close button with its Close tooltip
// at the right of the header reports a close.
//

import { fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { FileListView } from "../../../../lib/file-list-view";
import { changeKey } from "../../../../lib/repo-explorer";
import { changesTableColumns, TableColumnChoices } from "../../../../lib/table-columns";
import { IWorkingChanges } from "../../../../lib/working-changes";
import { maximisedPaneClasses } from "../../../../pages/repo-explorer/components/pane-width";
import { activePaneClasses } from "../../../../pages/repo-explorer/components/active-pane-style";
import { changeColumnsInsetClasses, changeRowCount, ChangesPane, changesSummary, fileStatusClasses, matchingChanges, stageButtonClasses, unstageButtonClasses } from "../../../../pages/repo-explorer/components/changes-pane";
import { openRowClasses } from "../../../../pages/repo-explorer/components/commit-list";
import { IFakeListLayout, installFakeListLayout } from "../../../fake-list-layout";
import { fakeSearchMode } from "../../../fake-search-mode";
import { installFakePerformance, leaveTestMode } from "../../../fake-performance";

//
// The fake layout each test runs with, so the lists of files have a height to draw rows in.
//
let layout: IFakeListLayout;

beforeEach(() => {
    layout = installFakeListLayout();
});

afterEach(() => {
    layout.uninstall();
});

//
// A working tree with a modified file and an untracked file unstaged, a deleted file staged, and
// the modified file's other changes staged.
//
const changes: IWorkingChanges = {
    unstaged: [
        {
            status: "M",
            path: "notes.txt",
        },
        {
            status: "?",
            path: "docs/new.txt",
        },
    ],
    staged: [
        {
            status: "D",
            path: "old.txt",
        },
        {
            status: "M",
            path: "notes.txt",
        },
    ],
};

//
// What a test renders the pane with, each left out taking a value of nothing selected or open,
// no errors, an inactive pane, an empty summary and description and no commit being made.
//
interface IRenderOptions {
    changes: IWorkingChanges | undefined;
    error?: string;
    selectedKey?: string;
    openKey?: string;
    isActive?: boolean;
    isCollapsed?: boolean;
    onToggleCollapse?: jest.Mock;
    onSelectChange?: jest.Mock;
    onToggleStaged?: jest.Mock;
    commitSummary?: string;
    commitDescription?: string;
    isCommitting?: boolean;
    onCommitSummaryChange?: jest.Mock;
    onCommitDescriptionChange?: jest.Mock;
    onCommit?: jest.Mock;
    onCancelCommit?: jest.Mock;
    isMaximised?: boolean;
    onToggleMaximise?: jest.Mock;
    onClose?: jest.Mock;
    view?: FileListView;
    onChangeView?: jest.Mock;
    onChangeColumn?: jest.Mock;
    onResetColumns?: jest.Mock;
    choices?: TableColumnChoices;
}

//
// Makes what the file lists' columns are set to with the columns named shown and every width left
// to the column's own.
//
function choicesWith(shownColumnIds: string[]): TableColumnChoices {
    const choices: TableColumnChoices = {};
    for (const column of changesTableColumns) {
        choices[column.id] = {
            shown: shownColumnIds.includes(column.id),
            widthPx: undefined,
        };
    }
    return choices;
}

//
// The props of the pane rendered with the options.
//
function paneProps(options: IRenderOptions): Parameters<typeof ChangesPane>[0] {
    return {
        repoPath: "/repo",
        changes: options.changes,
        error: options.error,
        selectedKey: options.selectedKey,
        openKey: options.openKey,
        isActive: options.isActive ?? false,
        isMaximised: options.isMaximised ?? false,
        onToggleMaximise: options.onToggleMaximise ?? jest.fn(),
        isCollapsed: options.isCollapsed ?? false,
        onToggleCollapse: options.onToggleCollapse ?? jest.fn(),
        onSelectChange: options.onSelectChange ?? jest.fn(),
        onToggleStaged: options.onToggleStaged ?? jest.fn(),
        commitSummary: options.commitSummary ?? "",
        commitDescription: options.commitDescription ?? "",
        isCommitting: options.isCommitting ?? false,
        onCommitSummaryChange: options.onCommitSummaryChange ?? jest.fn(),
        onCommitDescriptionChange: options.onCommitDescriptionChange ?? jest.fn(),
        onCommit: options.onCommit ?? jest.fn(),
        onClose: options.onClose ?? jest.fn(),
        onCancelCommit: options.onCancelCommit ?? jest.fn(),
        width: undefined,
        search: fakeSearchMode(undefined),
        view: options.view ?? "paths",
        onChangeView: options.onChangeView ?? jest.fn(),
        choices: options.choices ?? choicesWith(["file"]),
        onChangeColumn: options.onChangeColumn ?? jest.fn(),
        onResizeColumn: jest.fn(),
        onResetColumns: options.onResetColumns ?? jest.fn(),
    };
}

//
// Renders the pane with the options.
//
function renderPane(options: IRenderOptions): void {
    render(createElement(ChangesPane, paneProps(options)));
}

//
// Finds the element with the data-id, failing the test when the pane does not show it.
//
function elementWithDataId(dataId: string): HTMLElement {
    const element = document.querySelector<HTMLElement>(`[data-id="${dataId}"]`);
    expect(element).not.toBeNull();

    //
    // The cast is safe because the expect above fails the test on null, and a type guard cannot
    // narrow it because Jest's expect does not narrow the type.
    //
    return element as HTMLElement;
}

//
// Reads the data-ids of the rows in the list, in order.
//
function rowIds(listDataId: string): (string | null)[] {
    return Array.from(elementWithDataId(listDataId).children).map(row => row.getAttribute("data-id"));
}

describe("ChangesPane", () => {
    test("shows the unstaged list above the staged list, each with its count and rows", () => {
        renderPane({
            changes,
        });
        expect(elementWithDataId("changes-heading").textContent).toBe("Changes3 files, 2 staged");
        expect(elementWithDataId("changes-pane").getAttribute("aria-label")).toBe("Changes");
        expect(elementWithDataId("changes-unstaged-heading").textContent).toBe("Unstaged (2)");
        expect(elementWithDataId("changes-staged-heading").textContent).toBe("Staged (2)");
        const sections = Array.from(document.querySelectorAll("section section")).map(section => section.getAttribute("data-id"));
        expect(sections).toEqual(["changes-unstaged", "changes-staged", "commit-section"]);
        expect(rowIds("changes-unstaged-list")).toEqual(["change-unstaged-notes.txt", "change-unstaged-docs/new.txt"]);
        expect(rowIds("changes-staged-list")).toEqual(["change-staged-old.txt", "change-staged-notes.txt"]);
        expect(elementWithDataId("change-unstaged-docs/new.txt").textContent).toBe("docs/new.txt");
    });

    test("gives unstaged rows a stage button and staged rows an unstage button, in their colours", () => {
        renderPane({
            changes,
        });
        const stage = elementWithDataId("stage-notes.txt");
        expect(stage.getAttribute("aria-label")).toBe("Stage this file");
        expect(stage.className).toContain(stageButtonClasses);
        expect(stage.querySelector("svg[data-icon=\"angles-right\"]")).not.toBeNull();
        const unstage = elementWithDataId("unstage-old.txt");
        expect(unstage.getAttribute("aria-label")).toBe("Unstage this file");
        expect(unstage.className).toContain(unstageButtonClasses);
        expect(unstage.querySelector("svg[data-icon=\"angles-left\"]")).not.toBeNull();
    });

    test("reports the file and its list when a button is clicked, without selecting the row", () => {
        const onToggleStaged = jest.fn();
        const onSelectChange = jest.fn();
        renderPane({
            changes,
            onToggleStaged,
            onSelectChange,
        });
        fireEvent.click(elementWithDataId("stage-docs/new.txt"));
        expect(onToggleStaged).toHaveBeenCalledWith(changes.unstaged[1], false);
        fireEvent.click(elementWithDataId("unstage-notes.txt"));
        expect(onToggleStaged).toHaveBeenCalledWith(changes.staged[1], true);
        expect(onSelectChange).not.toHaveBeenCalled();
    });

    test("reports the row's key when a row is clicked", () => {
        const onSelectChange = jest.fn();
        renderPane({
            changes,
            onSelectChange,
        });
        fireEvent.click(elementWithDataId("change-staged-notes.txt"));
        expect(onSelectChange).toHaveBeenCalledWith(changeKey(true, "notes.txt"));
    });

    test("marks the selected row and the open row, which may be in different lists", () => {
        renderPane({
            changes,
            selectedKey: changeKey(true, "notes.txt"),
            openKey: changeKey(false, "notes.txt"),
        });
        const staged = elementWithDataId("change-staged-notes.txt");
        expect(staged.className).toContain("Mui-selected");
        expect(staged.getAttribute("aria-current")).toBeNull();
        const unstaged = elementWithDataId("change-unstaged-notes.txt");
        expect(unstaged.className).not.toContain("Mui-selected");
        expect(unstaged.className).toContain(openRowClasses);
        expect(unstaged.getAttribute("aria-current")).toBe("true");
    });

    test("scrolls the selected row's list by the least amount that shows the row", () => {
        const edges: Record<string, number[]> = {
            "changes-staged-scroll": [100, 200],

            // The rows start 4 pixels down the list, and notes.txt is the second, each 34 pixels tall,
            // so it ends at 240.
            "changes-staged-list": [168, 244],
        };
        const bounds = jest.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function placedRect(this: Element): DOMRect {
            const [top, bottom] = edges[this.getAttribute("data-id") ?? ""] ?? [0, 0];
            return {
                x: 0,
                y: top,
                width: 0,
                height: bottom - top,
                top,
                right: 0,
                bottom,
                left: 0,
                toJSON: () => ({}),
            };
        });
        const scrollTop = jest.spyOn(Element.prototype, "scrollTop", "set");
        renderPane({
            changes,
            selectedKey: changeKey(true, "notes.txt"),
        });

        // The virtual lists write 0 to both areas as they find them, so only the last write is the
        // scroll to the row.
        expect(scrollTop).toHaveBeenLastCalledWith(40);
        expect(scrollTop.mock.contexts.at(-1)).toBe(elementWithDataId("changes-staged-scroll"));
        scrollTop.mockRestore();
        bounds.mockRestore();
    });

    test("says what an empty list means", () => {
        renderPane({
            changes: {
                unstaged: [],
                staged: changes.staged,
            },
        });
        expect(elementWithDataId("changes-unstaged-empty").textContent).toBe("Everything is staged.");
        renderPane({
            changes: {
                unstaged: changes.unstaged,
                staged: [],
            },
        });
        expect(elementWithDataId("changes-staged-empty").textContent).toBe("Nothing staged yet.");
    });

    test("says the working tree has no changes when both lists are empty", () => {
        renderPane({
            changes: {
                unstaged: [],
                staged: [],
            },
        });
        expect(elementWithDataId("changes-none").textContent).toBe("No changes. The working tree matches the last commit.");
        expect(elementWithDataId("changes-summary").textContent).toBe("none");
    });

    test("shows that the changes are loading until they are read", () => {
        renderPane({
            changes: undefined,
        });
        expect(screen.getByText("Loading the changes.").getAttribute("data-id")).toBe("changes-loading");
        expect(elementWithDataId("changes-summary").textContent).toBe("");
    });

    test("shows why the changes could not be read", () => {
        renderPane({
            changes: undefined,
            error: "Running git status failed.",
        });
        expect(elementWithDataId("changes-error").textContent).toBe("Running git status failed.");
    });

    test("shows a close button with a Close tooltip at the right of its header that reports a close", async () => {
        const onClose = jest.fn();
        renderPane({
            changes,
            onClose,
        });
        const header = elementWithDataId("changes-heading").parentElement;
        const closeButton = elementWithDataId("changes-close");
        expect(header?.lastElementChild).toBe(closeButton);
        expect(closeButton.getAttribute("aria-label")).toBe("Close changes");
        fireEvent.mouseOver(screen.getByLabelText("Close changes"));
        expect((await screen.findByRole("tooltip")).textContent).toBe("Close");
        fireEvent.click(screen.getByLabelText("Close changes"));
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test("draws its border in the style guide's active pane colour only while it is active", () => {
        renderPane({
            changes,
            isActive: true,
        });
        expect(elementWithDataId("changes-pane").className).toContain(activePaneClasses);
    });
});

describe("ChangesPane collapse", () => {
    test("reports a click on its collapse button in its header", () => {
        const onToggleCollapse = jest.fn();
        renderPane({
            changes,
            onToggleCollapse,
        });
        fireEvent.click(elementWithDataId("changes-pane-collapse"));
        expect(onToggleCollapse).toHaveBeenCalledTimes(1);
    });

    test("draws the strip with Changes down it in its place while it is collapsed, and reports a click on its restore button", () => {
        const onToggleCollapse = jest.fn();
        renderPane({
            changes,
            isCollapsed: true,
            onToggleCollapse,
        });
        expect(document.querySelector("[data-id=\"changes-pane\"]")).toBeNull();
        expect(document.querySelector("[data-id=\"commit-section\"]")).toBeNull();
        expect(elementWithDataId("changes-pane-strip").getAttribute("aria-label")).toBe("Changes");
        expect(elementWithDataId("changes-pane-strip-title").textContent).toBe("Changes");
        fireEvent.click(elementWithDataId("changes-pane-restore"));
        expect(onToggleCollapse).toHaveBeenCalledTimes(1);
    });
});

//
// Reads the Commit button, failing the test when the pane does not show it.
//
function commitButton(): HTMLButtonElement {
    const button = elementWithDataId("commit-button");
    expect(button).toBeInstanceOf(HTMLButtonElement);

    //
    // The cast is safe because the expect above fails the test for any other element, and a type
    // guard cannot narrow it because Jest's expect does not narrow the type.
    //
    return button as HTMLButtonElement;
}

//
// Moves the pointer over the Commit button's wrapper, which holds the tooltip because a disabled
// button gets no pointer events, and returns the tooltip once it shows.
//
async function hoverCommitButton(): Promise<HTMLElement> {
    const wrapper = commitButton().parentElement;
    expect(wrapper).not.toBeNull();
    if (wrapper) {
        fireEvent.mouseOver(wrapper);
    }
    return screen.findByRole("tooltip");
}

describe("ChangesPane commit section", () => {
    test("shows a one-line Summary box above a multi-line Description box and the Commit button under the lists", () => {
        renderPane({
            changes,
            commitSummary: "Add the notes",
            commitDescription: "The notes say what is next.",
        });
        const pane = elementWithDataId("changes-pane");
        expect(pane.lastElementChild?.getAttribute("data-id")).toBe("commit-section");
        const summary = elementWithDataId("commit-summary");
        const description = elementWithDataId("commit-description");
        expect(screen.getByLabelText("Summary")).toBe(summary);
        expect(screen.getByLabelText("Description")).toBe(description);
        expect(summary.tagName).toBe("INPUT");
        expect(description.tagName).toBe("TEXTAREA");
        expect(summary).toHaveProperty("value", "Add the notes");
        expect(description).toHaveProperty("value", "The notes say what is next.");
        expect(summary.compareDocumentPosition(description) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(description.compareDocumentPosition(commitButton()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(document.querySelector("[data-id=\"commit-message\"]")).toBeNull();
        expect(commitButton().textContent).toBe("Commit 2 files");
        expect(commitButton().disabled).toBe(false);
    });

    test("reports each change to the summary and to the description", () => {
        const onCommitSummaryChange = jest.fn();
        const onCommitDescriptionChange = jest.fn();
        renderPane({
            changes,
            onCommitSummaryChange,
            onCommitDescriptionChange,
        });
        fireEvent.change(elementWithDataId("commit-summary"), {
            target: {
                value: "Fix the notes",
            },
        });
        expect(onCommitSummaryChange).toHaveBeenCalledWith("Fix the notes");
        expect(onCommitDescriptionChange).not.toHaveBeenCalled();
        fireEvent.change(elementWithDataId("commit-description"), {
            target: {
                value: "The notes had a typo.\nIt is fixed.",
            },
        });
        expect(onCommitDescriptionChange).toHaveBeenCalledWith("The notes had a typo.\nIt is fixed.");
        expect(onCommitSummaryChange).toHaveBeenCalledTimes(1);
    });

    test("reports a click on the Commit button once it is enabled, with no description", () => {
        const onCommit = jest.fn();
        renderPane({
            changes,
            commitSummary: "Add the notes",
            onCommit,
        });
        expect(commitButton().disabled).toBe(false);
        fireEvent.click(commitButton());
        expect(onCommit).toHaveBeenCalledTimes(1);
    });

    test("disables the Commit button while the summary is empty or only white space, whatever the description holds", () => {
        renderPane({
            changes,
            commitSummary: "  ",
            commitDescription: "The notes say what is next.",
        });
        expect(commitButton().disabled).toBe(true);
        expect(commitButton().textContent).toBe("Commit 2 files");
    });

    test("disables the Commit button and shows 'Nothing to commit' while no file is staged", () => {
        renderPane({
            changes: {
                unstaged: changes.unstaged,
                staged: [],
            },
            commitSummary: "Add the notes",
        });
        expect(commitButton().disabled).toBe(true);
        expect(commitButton().textContent).toBe("Nothing to commit");
    });

    test("disables the Commit button while the changes are read", () => {
        renderPane({
            changes: undefined,
            commitSummary: "Add the notes",
        });
        expect(commitButton().disabled).toBe(true);
        expect(commitButton().textContent).toBe("Nothing to commit");
    });

    test("shows a spinner named Committing in the Cancel Commit button while a commit is being made", () => {
        renderPane({
            changes,
            commitSummary: "Add the notes",
            isCommitting: true,
        });
        expect(elementWithDataId("commit-cancel").querySelector("[data-id=\"commit-cancel-spinner\"]")?.getAttribute("aria-label")).toBe("Committing");
    });

    test("shows no spinner while no commit is being made", () => {
        renderPane({
            changes,
            commitSummary: "Add the notes",
        });
        expect(document.querySelector("[data-id=\"commit-cancel-spinner\"]")).toBeNull();
    });

    test("shows in the Commit button's tooltip that a summary is missing", async () => {
        renderPane({
            changes,
            commitDescription: "The notes say what is next.",
        });
        const tooltip = await hoverCommitButton();
        expect(tooltip.textContent).toBe("Nothing to commit yetWrite a summary.");
    });

    test("turns the Commit button into the Cancel Commit button while a commit runs and reports its click", () => {
        const onCancelCommit = jest.fn();
        renderPane({
            changes,
            commitSummary: "Add the notes",
            isCommitting: true,
            onCancelCommit,
        });
        expect(document.querySelector("[data-id=\"commit-button\"]")).toBeNull();
        const cancel = elementWithDataId("commit-cancel");
        expect(cancel.textContent).toBe("Cancel Commit");
        fireEvent.click(cancel);
        expect(onCancelCommit).toHaveBeenCalledTimes(1);
    });

    test("draws the Cancel Commit button in the danger button style, filling the section's width as the Commit button does", () => {
        renderPane({
            changes,
            commitSummary: "Add the notes",
            isCommitting: true,
        });
        const cancel = elementWithDataId("commit-cancel");
        expect(cancel.className).toContain("MuiButton-outlined");
        expect(cancel.className).toContain("MuiButton-colorError");
        expect(cancel.className).toContain("MuiButton-fullWidth");
        expect(elementWithDataId("commit-section").lastElementChild?.contains(cancel)).toBe(true);
    });

    test("draws the Commit button filling the section's width", () => {
        renderPane({
            changes,
            commitSummary: "Add the notes",
        });
        expect(commitButton().className).toContain("MuiButton-fullWidth");
        expect(elementWithDataId("commit-section").lastElementChild?.contains(commitButton())).toBe(true);
    });

    test("hides the Cancel Commit button while no commit runs", () => {
        renderPane({
            changes,
            commitSummary: "Add the notes",
        });
        expect(document.querySelector("[data-id=\"commit-cancel\"]")).toBeNull();
    });

    test("shows what the Cancel Commit button does in its tooltip", async () => {
        renderPane({
            changes,
            commitSummary: "Add the notes",
            isCommitting: true,
        });
        fireEvent.mouseOver(elementWithDataId("commit-cancel"));
        expect(await screen.findByText("Cancel the commit")).not.toBeNull();
        expect(screen.getByText("Stops the commit and the hooks it runs, such as a slow pre-commit hook. No commit is made and the staged files stay staged.")).not.toBeNull();
    });

    test("shows in the Commit button's tooltip that no file is staged", async () => {
        renderPane({
            changes: {
                unstaged: changes.unstaged,
                staged: [],
            },
            commitSummary: "Add the notes",
        });
        const tooltip = await hoverCommitButton();
        expect(tooltip.textContent).toBe("Nothing to commit yetStage a file to commit it.");
    });

    test("shows in the Commit button's tooltip that it commits the staged changes once it is enabled", async () => {
        renderPane({
            changes,
            commitSummary: "Add the notes",
        });
        const tooltip = await hoverCommitButton();
        expect(tooltip.textContent).toBe("Commit the staged changesMakes a commit of the staged files with this summary and description.");
    });

});

describe("changesSummary", () => {
    test("counts the files and the staged files, naming one file in the singular", () => {
        expect(changesSummary({
            unstaged: [{
                status: "M",
                path: "notes.txt",
            }],
            staged: [],
        })).toBe("1 file, 0 staged");
        expect(changesSummary(changes)).toBe("3 files, 2 staged");
    });
});

describe("ChangesPane maximise button", () => {
    test("reports a click and fills the repo explorer while the pane is maximised", () => {
        const onToggleMaximise = jest.fn();
        renderPane({
            changes: undefined,
            isMaximised: true,
            onToggleMaximise,
        });
        expect(elementWithDataId("changes-pane").className).toContain(maximisedPaneClasses);
        fireEvent.click(elementWithDataId("changes-maximise"));
        expect(onToggleMaximise).toHaveBeenCalledTimes(1);
        expect(screen.getByLabelText("Restore the pane").getAttribute("data-id")).toBe("changes-maximise");
        expect(document.querySelector("[data-id=\"changes-pane-collapse\"]")).toBeNull();
    });

    test("keeps its own width and offers to maximise while the pane is at its usual size", () => {
        renderPane({
            changes: undefined,
        });
        expect(elementWithDataId("changes-pane").className).not.toContain(maximisedPaneClasses);
        expect(screen.getByLabelText("Maximise the pane").getAttribute("data-id")).toBe("changes-maximise");
    });
});

describe("ChangeRow's tooltip", () => {
    test("shows the file's full path when the pointer rests on its path", async () => {
        renderPane({
            changes,
        });
        fireEvent.mouseOver(screen.getByText("new.txt"));
        const tip = await screen.findByText("docs/new.txt", {
            selector: "[data-id=\"change-unstaged-docs/new.txt-tip\"]",
        });
        expect(tip.textContent).toBe("docs/new.txt");
    });

    test("shows what the stage button does in bold above what that means for the file", async () => {
        renderPane({
            changes,
        });
        fireEvent.mouseOver(elementWithDataId("stage-notes.txt"));
        const tooltip = await screen.findByRole("tooltip");
        const lines = tooltip.querySelector(".flex-col")?.children;
        expect(lines?.[0].textContent).toBe("Stage this file");
        expect(lines?.[0].className).toContain("font-[var(--weight-bold)]");
        expect(lines?.[1].textContent).toBe("Adds the file's changes to the next commit.");
    });
});

describe("matchingChanges", () => {
    test("keeps the files of each list whose path holds the search, and none while the changes are read", () => {
        const changes: IWorkingChanges = {
            unstaged: [{
                status: "M",
                path: "docs/notes.txt",
            }, {
                status: "M",
                path: "src/main.ts",
            }],
            staged: [{
                status: "A",
                path: "docs/new.md",
            }],
        };
        expect(matchingChanges(changes, "DOCS")).toEqual({
            unstaged: [changes.unstaged[0]],
            staged: [changes.staged[0]],
        });
        expect(matchingChanges(changes, "")).toEqual(changes);
        expect(matchingChanges(undefined, "docs")).toEqual({
            unstaged: [],
            staged: [],
        });
    });
});

describe("changeRowCount", () => {
    test("counts a file with staged and unstaged changes once in each list", () => {
        expect(changeRowCount({
            unstaged: [{
                status: "M",
                path: "notes.txt",
            }],
            staged: [{
                status: "M",
                path: "notes.txt",
            }],
        })).toBe(2);
    });
});

describe("ChangesPane columns", () => {
    test("gives each list a header row naming the columns that show, and a border with a resize handle after each", () => {
        renderPane({
            changes,
            choices: choicesWith(["status", "file"]),
        });
        const header = elementWithDataId("changes-unstaged-header");
        expect(header.firstElementChild?.children[0].getAttribute("data-id")).toBe("changes-unstaged-header-status");
        expect(header.firstElementChild?.children[0].textContent).toContain("Status");
        expect(header.firstElementChild?.children[1].getAttribute("data-id")).toBe("changes-unstaged-header-file");
        expect(header.firstElementChild?.children[1].textContent).toContain("File");
        const borders = elementWithDataId("changes-unstaged-borders");
        expect(borders.querySelector("[data-id=\"changes-unstaged-resize-status\"]")).not.toBeNull();
        expect(borders.querySelector("[data-id=\"changes-unstaged-resize-file\"]")).not.toBeNull();
        expect(header.firstElementChild?.className).toContain(changeColumnsInsetClasses);
        expect(borders.firstElementChild?.className).toContain(changeColumnsInsetClasses);
        expect(elementWithDataId("changes-staged-header").firstElementChild?.children.length).toBe(2);
    });

    test("shows a row's git status in the status column at the column's width", () => {
        renderPane({
            changes,
            choices: choicesWith(["status", "file"]),
        });
        const status = elementWithDataId("change-unstaged-notes.txt-status");
        expect(status.textContent).toBe("M");
        expect(status.getAttribute("style")).toContain("width: 64px");
        expect(status.className).toContain(fileStatusClasses);
    });

    test("hides the status column with no saved choice and shows every row's file", () => {
        renderPane({
            changes,
        });
        expect(document.querySelector("[data-id=\"change-unstaged-notes.txt-status\"]")).toBeNull();
        expect(elementWithDataId("change-unstaged-notes.txt").textContent).toContain("notes.txt");
    });

    test("draws no file cell for a row when the file column is hidden", () => {
        renderPane({
            changes,
            choices: choicesWith(["status"]),
        });
        expect(screen.queryByText("notes.txt")).toBeNull();
        expect(elementWithDataId("change-unstaged-notes.txt-status").textContent).toBe("M");
    });

    test("the config drop-down's column switches report the column and whether it shows", () => {
        const onChangeColumn = jest.fn();
        renderPane({
            changes,
            onChangeColumn,
        });
        fireEvent.click(elementWithDataId("changes-config"));
        const statusToggle = document.querySelector<HTMLInputElement>("[data-id=\"changes-pane-options-toggle-column-status\"]");
        expect(statusToggle?.checked).toBe(false);
        //
        // The cast is safe because the expect above fails the test on null, and a type guard cannot
        // narrow it because Jest's expect does not narrow the type.
        //
        fireEvent.click(statusToggle as HTMLInputElement);
        expect(onChangeColumn).toHaveBeenCalledWith("status", true);
    });

    test("the config drop-down's Reset columns button reports its click", () => {
        const onResetColumns = jest.fn();
        renderPane({
            changes,
            onResetColumns,
        });
        fireEvent.click(elementWithDataId("changes-config"));
        fireEvent.click(elementWithDataId("changes-pane-options-reset-columns"));
        expect(onResetColumns).toHaveBeenCalledTimes(1);
    });
});

describe("ChangesPane search", () => {
    test("shows the search button and, while a search is applied, only the matching files with a message for a list with none", () => {
        render(createElement(ChangesPane, {
            repoPath: "/repo",
            changes: {
                unstaged: [{
                    status: "M",
                    path: "notes.txt",
                }],
                staged: [{
                    status: "D",
                    path: "old.txt",
                }],
            },
            error: undefined,
            selectedKey: undefined,
            openKey: undefined,
            isActive: true,
            isMaximised: false,
            onToggleMaximise: jest.fn(),
            isCollapsed: false,
            onToggleCollapse: jest.fn(),
            onSelectChange: jest.fn(),
            onToggleStaged: jest.fn(),
            commitSummary: "",
            commitDescription: "",
            isCommitting: false,
            onCommitSummaryChange: jest.fn(),
            onCommitDescriptionChange: jest.fn(),
            onCommit: jest.fn(),
            onClose: jest.fn(),
            onCancelCommit: jest.fn(),
            width: undefined,
            search: fakeSearchMode("notes"),
            view: "paths",
            onChangeView: jest.fn(),
            choices: choicesWith(["file"]),
            onChangeColumn: jest.fn(),
            onResizeColumn: jest.fn(),
            onResetColumns: jest.fn(),
        }));
        expect(elementWithDataId("changes-search").getAttribute("aria-pressed")).toBe("true");
        expect(screen.getByText("notes.txt")).toBeTruthy();
        expect(screen.queryByText("old.txt")).toBeNull();
        expect(screen.getByText("No staged file matches the search.")).toBeTruthy();
        expect(elementWithDataId("changes-search-box-result").textContent).toBe("1 of 2");
    });
});

describe("ChangesPane file views", () => {
    const nestedChanges: IWorkingChanges = {
        unstaged: [
            {
                status: "M",
                path: "docs/guide.md",
            },
            {
                status: "M",
                path: "README.md",
            },
        ],
        staged: [],
    };

    test("shows the files as a tree in the tree view, each directory's row before the rows of its files and each file by its name", () => {
        renderPane({
            changes: nestedChanges,
            view: "tree",
        });
        expect(elementWithDataId("changes-unstaged-files-row-docs")).toBeTruthy();
        const list = elementWithDataId("changes-unstaged-list");
        const rows = Array.from(list.querySelectorAll("li")).map(row => row.getAttribute("data-id"));
        expect(rows).toEqual(["changes-unstaged-files-row-docs", "change-unstaged-docs/guide.md", "change-unstaged-README.md"]);
        expect(elementWithDataId("change-unstaged-docs/guide.md").textContent).toContain("guide.md");
        expect(elementWithDataId("change-unstaged-README.md").textContent).toContain("README.md");
    });

    test("reports a click on a file's row in the tree view with the row's key", () => {
        const onSelectChange = jest.fn();
        renderPane({
            changes: nestedChanges,
            view: "tree",
            onSelectChange,
        });
        fireEvent.click(elementWithDataId("change-unstaged-docs/guide.md"));
        expect(onSelectChange).toHaveBeenCalledWith("unstaged:docs/guide.md");
    });

    test("hides the rows inside a directory when its row is clicked in the tree view", () => {
        renderPane({
            changes: nestedChanges,
            view: "tree",
        });
        fireEvent.click(elementWithDataId("changes-unstaged-files-row-docs"));
        expect(document.querySelector("[data-id=\"change-unstaged-docs/guide.md\"]")).toBeNull();
        expect(document.querySelector("[data-id=\"change-unstaged-README.md\"]")).not.toBeNull();
    });

    test("shows the files as columns of file name and directory in the columns view", () => {
        renderPane({
            changes: nestedChanges,
            view: "columns",
        });
        expect(elementWithDataId("change-unstaged-docs/guide.md-path").firstElementChild?.className).toContain("grid-cols-");
    });

    test("shows the Config button in its header, whose drop-down reports the view the user picks", () => {
        const onChangeView = jest.fn();
        renderPane({
            changes: nestedChanges,
            view: "tree",
            onChangeView,
        });
        expect(elementWithDataId("changes-config")).toBeTruthy();
        fireEvent.click(elementWithDataId("changes-config"));
        fireEvent.click(screen.getByLabelText("Full paths"));
        expect(onChangeView).toHaveBeenCalledWith("paths");
    });

    test("draws the tree with no header row, no status and no column options, because a tree has no columns", () => {
        renderPane({
            changes: nestedChanges,
            view: "tree",
            choices: choicesWith(["status", "file"]),
        });
        expect(document.querySelector("[data-id=\"changes-unstaged-header\"]")).toBeNull();
        expect(document.querySelector("[data-id^=\"change-unstaged-\"][data-id$=\"-status\"]")).toBeNull();
        expect(elementWithDataId("changes-unstaged-scroll")).toBeTruthy();
        fireEvent.click(elementWithDataId("changes-config"));
        expect(elementWithDataId("changes-config-view-tree")).toBeTruthy();
        expect(document.querySelector("[data-id=\"changes-pane-options-columns-heading\"]")).toBeNull();
    });

    test("draws the file name and directory in the file column in the columns view", () => {
        renderPane({
            changes: nestedChanges,
            view: "columns",
            choices: choicesWith(["status", "file"]),
        });
        expect(elementWithDataId("changes-unstaged-header-file").textContent).toBe("File");
        const path = nestedChanges.unstaged[0].path;
        expect(elementWithDataId(`change-unstaged-${path}-status`).textContent).toBe(nestedChanges.unstaged[0].status);
        expect(elementWithDataId(`change-unstaged-${path}-path`).textContent).toBe(`${path.slice(path.lastIndexOf("/") + 1)}${path.slice(0, path.lastIndexOf("/"))}`);
    });
});

describe("ChangesPane performance marks", () => {
    afterEach(() => {
        leaveTestMode();
    });

    test("records changes-pane:lists-shown once the lists are drawn with the changes they first read, in test mode", () => {
        const fake = installFakePerformance(true);
        const { rerender } = render(createElement(ChangesPane, paneProps({
            changes: undefined,
        })));
        expect(fake.marks.map(mark => mark.name)).not.toContain("changes-pane:lists-shown");
        rerender(createElement(ChangesPane, paneProps({
            changes,
        })));
        expect(fake.marks.map(mark => mark.name)).toContain("changes-pane:lists-shown");
    });

    test("records changes-pane:lists-updated each time the lists are drawn again with changes read afresh, and lists-shown again after the changes go away, in test mode", () => {
        const fake = installFakePerformance(true);
        const { rerender } = render(createElement(ChangesPane, paneProps({
            changes,
        })));
        expect(fake.marks.map(mark => mark.name)).toContain("changes-pane:lists-shown");
        //
        // A read afresh gives the pane a new changes object, as a stage or an unstage does.
        //
        rerender(createElement(ChangesPane, paneProps({
            changes: {
                unstaged: [...changes.unstaged],
                staged: [...changes.staged],
            },
        })));
        expect(fake.marks.map(mark => mark.name)).toContain("changes-pane:lists-updated");
        //
        // Closing the pane takes the changes away, and opening it on them again shows the lists
        // for the first time.
        //
        rerender(createElement(ChangesPane, paneProps({
            changes: undefined,
        })));
        rerender(createElement(ChangesPane, paneProps({
            changes: {
                unstaged: [...changes.unstaged],
                staged: [...changes.staged],
            },
        })));
        const shownCount = fake.marks.filter(mark => mark.name === "changes-pane:lists-shown").length;
        expect(shownCount).toBe(2);
    });

    test("records changes-pane:stage-clicked when a row's stage button is clicked, in test mode", () => {
        const fake = installFakePerformance(true);
        const onToggleStaged = jest.fn();
        renderPane({
            changes,
            onToggleStaged,
        });
        fireEvent.click(elementWithDataId("stage-notes.txt"));
        expect(fake.marks.map(mark => mark.name)).toContain("changes-pane:stage-clicked");
        expect(onToggleStaged).toHaveBeenCalledWith(changes.unstaged[0], false);
    });
});
