//
// Tests the file pane: renders it with a fake window.ziggy made of Jest mocks and checks that it
// queues the file diff task for the file, shows only the file's name in its title, shows that it
// is loading, then shows the diff's lines numbered and coloured by kind, each hunk's lines in a
// group of their own, or says why it could not be read, in the card and in an error toast. Given
// another file, it stays drawn, reads that file's diff and drops the diff read for the file before.
// It checks that the close button reports it and that the pane's border is in the style guide's
// active pane colour while it is active, with the card kept to its border.
// It checks the maximise button reports a click, sits before the close button and the card fills
// the repo explorer while maximised.
// It checks the collapse button and the strip drawn while the pane is collapsed.
// It checks the title's pinnable file tooltip for a modified, an added, a deleted and a binary
// file, and that P pins it and closes it, its close button closes it and Escape leaves it to the page.
//

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createElement } from "react";
import type { IAddTask, ITaskCompletedEvent } from "ziggy";
import { IChangedFile } from "../../../../lib/commit-details";
import { activeFlatPaneClasses } from "../../../../pages/repo-explorer/components/active-pane-style";
import { maximisedPaneClasses } from "../../../../pages/repo-explorer/components/pane-width";
import { FilePane } from "../../../../pages/repo-explorer/components/file-pane";
import { FakeTaskZiggy, installFakeTaskZiggy } from "../../../fake-ziggy";
import { installFakePerformance, leaveTestMode } from "../../../fake-performance";
import { ToastProvider } from "../../../../components/toasts";

//
// The hash of the commit that changed the file.
//
const commitHash = "1111111111111111111111111111111111111111";

//
// Returns a modified text file at the path, with one line added and one deleted.
//
function modifiedFile(path: string): IChangedFile {
    return {
        status: "M",
        path,
        linesAdded: 1,
        linesDeleted: 1,
        isBinary: false,
    };
}

//
// Renders the pane for the changed file in the commit.
//
function renderPaneForFile(file: IChangedFile): void {
    render(createElement(FilePane, {
        repoPath: "/repo",
        hash: commitHash,
        file,
        isActive: false,
        isMaximised: false,
        onToggleMaximise: jest.fn(),
        isCollapsed: false,
        onToggleCollapse: jest.fn(),
        onClose: jest.fn(),
    }));
}

//
// Rests the pointer on the pane's title and waits for its tooltip, returning the tooltip's text.
//
async function hoverTitle(fileName: string): Promise<string | undefined> {
    fireEvent.mouseOver(screen.getByText(fileName, {
        selector: "[data-id=\"file-pane-path\"]",
    }));
    await waitFor(() => {
        expect(document.querySelector("[data-id=\"file-pane-path-tip\"]")).not.toBeNull();
    });
    return document.querySelector("[data-id=\"file-pane-path-tip\"]")?.textContent ?? undefined;
}

//
// Ends the task the pane queued, as the backend does, with the result.
//
function completeTask(ziggy: FakeTaskZiggy, result: ITaskCompletedEvent["result"]): void {
    completeTaskAt(ziggy, 0, result);
}

//
// Ends the task the pane queued at the index of window.ziggy's addTask calls, as the backend does,
// with the result.
//
function completeTaskAt(ziggy: FakeTaskZiggy, index: number, result: ITaskCompletedEvent["result"]): void {
    const task: IAddTask = (ziggy.addTask as jest.Mock).mock.calls[index][0];
    const onTaskCompleted = (ziggy.onTaskCompleted as jest.Mock).mock.calls[index][0];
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
// Makes the result of a file diff task that read the diff.
//
function diffResult(diff: string): ITaskCompletedEvent["result"] {
    return {
        taskId: "",
        status: "succeeded",
        outputs: {
            diff,
        },
        type: "file-diff",
        inputs: null,
    };
}

//
// Renders the pane for notes.txt in the commit, active or not, with the close callback, inside a
// ToastProvider as in the app, so a failed read shows its error toast.
//
function renderPane(onClose: jest.Mock, isActive: boolean): void {
    render(createElement(ToastProvider, {
        children: createElement(FilePane, {
            repoPath: "/repo",
            hash: commitHash,
            file: modifiedFile("notes.txt"),
            isActive,
            isMaximised: false,
            onToggleMaximise: jest.fn(),
            isCollapsed: false,
            onToggleCollapse: jest.fn(),
            onClose,
        }),
    }));
}

//
// Reports whether the pane's card carries the active pane's border classes.
//
function isPaneMarkedActive(): boolean {
    return document.querySelector<HTMLElement>("[data-id=\"file-pane\"]")?.className.includes(activeFlatPaneClasses) ?? false;
}

describe("FilePane", () => {
    test("shows only the last part of a nested path in its title, with the full path and its copy button in its tooltip", async () => {
        installFakeTaskZiggy();
        renderPaneForFile(modifiedFile("docs/guide/setup.md"));
        const title = document.querySelector("[data-id=\"file-pane-path\"]");
        expect(title?.textContent).toBe("setup.md");
        expect(title?.parentElement?.hasAttribute("title")).toBe(false);
        const tip = await hoverTitle("setup.md");
        expect(tip).toContain("Pathdocs/guide/setup.md");
        expect(screen.getByLabelText("Copy path")).toBeTruthy();
    });

    test("shows a modified file's change type, its line counts and what the change means in its title's tooltip", async () => {
        installFakeTaskZiggy();
        renderPaneForFile(modifiedFile("notes.txt"));
        const tip = await hoverTitle("notes.txt");
        expect(tip).toBe("MModified+1 −1The file's lines changed.Pathnotes.txt");
        expect(screen.getByText("M", {
            selector: "[data-id=\"file-pane-path-tip\"] span",
        }).className).toContain("text-[var(--color-warning)]");
    });

    test("shows an added file's change type in its colour in its title's tooltip", async () => {
        installFakeTaskZiggy();
        renderPaneForFile({
            status: "A",
            path: "docs/new.md",
            linesAdded: 3,
            linesDeleted: 0,
            isBinary: false,
        });
        const tip = await hoverTitle("new.md");
        expect(tip).toBe("AAdded+3 −0The file is new.Pathdocs/new.md");
        expect(screen.getByText("A", {
            selector: "[data-id=\"file-pane-path-tip\"] span",
        }).className).toContain("text-[var(--color-success)]");
    });

    test("shows a deleted file's change type in its colour in its title's tooltip", async () => {
        installFakeTaskZiggy();
        renderPaneForFile({
            status: "D",
            path: "old.txt",
            linesAdded: 0,
            linesDeleted: 4,
            isBinary: false,
        });
        const tip = await hoverTitle("old.txt");
        expect(tip).toBe("DDeleted+0 −4The file was removed.Pathold.txt");
        expect(screen.getByText("D", {
            selector: "[data-id=\"file-pane-path-tip\"] span",
        }).className).toContain("text-[var(--color-danger)]");
    });

    test("shows \"Binary file\" for a binary file in its title's tooltip", async () => {
        installFakeTaskZiggy();
        renderPaneForFile({
            status: "M",
            path: "assets/logo.png",
            linesAdded: 0,
            linesDeleted: 0,
            isBinary: true,
        });
        const tip = await hoverTitle("logo.png");
        expect(tip).toBe("MModifiedBinary fileThe file's lines changed.Pathassets/logo.png");
    });

    test("pins its title's tooltip with P, closes it with the close button, leaves Escape to the page and closes it with P", async () => {
        installFakeTaskZiggy();
        renderPaneForFile(modifiedFile("notes.txt"));
        await hoverTitle("notes.txt");
        fireEvent.keyDown(document.body, {
            key: "p",
        });
        expect(document.querySelector("[data-id=\"file-pane-path-tip-pin\"]")?.getAttribute("aria-pressed")).toBe("true");
        fireEvent.mouseLeave(screen.getByText("notes.txt", {
            selector: "[data-id=\"file-pane-path\"]",
        }));
        expect(document.querySelector("[data-id=\"file-pane-path-tip\"]")).not.toBeNull();
        fireEvent.click(screen.getByLabelText("Close the tooltip (P)"));
        await waitFor(() => {
            expect(document.querySelector("[data-id=\"file-pane-path-tip\"]")).toBeNull();
        });

        await hoverTitle("notes.txt");
        fireEvent.keyDown(document.body, {
            key: "p",
        });
        fireEvent.keyDown(document.body, {
            key: "Escape",
        });
        expect(document.querySelector("[data-id=\"file-pane-path-tip\"]")).not.toBeNull();
        fireEvent.keyDown(document.body, {
            key: "p",
        });
        await waitFor(() => {
            expect(document.querySelector("[data-id=\"file-pane-path-tip\"]")).toBeNull();
        });
    });

    test("queues the file diff task for the file and shows its name and that it is loading", () => {
        const ziggy = installFakeTaskZiggy();
        renderPane(jest.fn(), false);
        expect(document.querySelector("[data-id=\"file-pane-path\"]")?.textContent).toBe("notes.txt");
        expect(screen.getByText("Loading the diff.").getAttribute("data-id")).toBe("file-diff-loading");
        const task: IAddTask = (ziggy.addTask as jest.Mock).mock.calls[0][0];
        expect(task.taskType).toBe("file-diff");
        expect(task.data).toEqual({
            repoPath: "/repo",
            hash: commitHash,
            path: "notes.txt",
        });
    });

    test("shows each line of the diff as a row numbered and coloured by its kind once the task has read it", () => {
        const ziggy = installFakeTaskZiggy();
        renderPane(jest.fn(), false);
        completeTask(ziggy, {
            taskId: "",
            status: "succeeded",
            outputs: {
                diff: "--- a/notes.txt\n+++ b/notes.txt\n@@ -1,2 +1,2 @@\n-The first note.\n+The second note.\n Kept.\n",
            },
            type: "file-diff",
            inputs: null,
        });
        const rows = Array.from(document.querySelectorAll("[data-id=\"file-diff\"] [role=\"row\"]"));
        expect(rows.map(row => row.getAttribute("data-line"))).toEqual(["meta", "meta", "hunk", "deleted", "added", "context"]);
        expect(rows.map(row => row.textContent)).toEqual([
            "--- a/notes.txt",
            "+++ b/notes.txt",
            "@@ -1,2 +1,2 @@",
            "1−The first note.",
            "1+The second note.",
            "22Kept.",
        ]);
        expect(rows[3].className).toContain("bg-[image:linear-gradient(var(--color-diff-removed),var(--color-diff-removed))]");
        expect(rows[4].className).toContain("bg-[image:linear-gradient(var(--color-diff-added),var(--color-diff-added))]");
        expect(rows[4].className).toContain("bg-[position:var(--space-1)_0]");
        expect(rows[2].className).toContain("bg-[var(--color-raised)]");
        const hunkGroups = Array.from(document.querySelectorAll("[data-id=\"file-diff\"] [role=\"rowgroup\"]"));
        expect(hunkGroups.length).toBe(1);
        expect(hunkGroups[0].className).toContain("py-[var(--space-2)]");
        expect(Array.from(hunkGroups[0].children).map(row => row.getAttribute("data-line"))).toEqual(["deleted", "added", "context"]);
    });

    test("says why the diff could not be read when the task failed, in the card and in an error toast", () => {
        const ziggy = installFakeTaskZiggy();
        renderPane(jest.fn(), false);
        completeTask(ziggy, {
            taskId: "",
            status: "failed",
            errorMessage: "Running git diff-tree failed.",
            type: "file-diff",
            inputs: null,
        });
        expect(document.querySelector("[data-id=\"file-diff-error\"]")?.textContent).toBe("Running git diff-tree failed.");
        expect(document.querySelector("[data-id=\"error-toast-text\"]")?.textContent).toBe("Running git diff-tree failed.");
    });

    test("stays drawn when given another file, reads its diff and drops the diff read for the file before", () => {
        const ziggy = installFakeTaskZiggy();
        const props = {
            repoPath: "/repo",
            hash: commitHash,
            file: modifiedFile("notes.txt"),
            isActive: false,
            isMaximised: false,
            onToggleMaximise: jest.fn(),
            isCollapsed: false,
            onToggleCollapse: jest.fn(),
            onClose: jest.fn(),
        };
        const { rerender } = render(createElement(FilePane, props));
        completeTask(ziggy, diffResult("+The second note.\n"));
        const pane = document.querySelector("[data-id=\"file-pane\"]");
        rerender(createElement(FilePane, {
            ...props,
            file: modifiedFile("README.md"),
        }));
        expect(document.querySelector("[data-id=\"file-pane\"]")).toBe(pane);
        expect(document.querySelector("[data-id=\"file-pane-path\"]")?.textContent).toBe("README.md");
        expect(screen.getByText("Loading the diff.").getAttribute("data-id")).toBe("file-diff-loading");
        const task: IAddTask = (ziggy.addTask as jest.Mock).mock.calls[1][0];
        expect(task.data).toEqual({
            repoPath: "/repo",
            hash: commitHash,
            path: "README.md",
        });
        rerender(createElement(FilePane, {
            ...props,
            file: modifiedFile("docs/guide.md"),
        }));
        completeTaskAt(ziggy, 1, diffResult("+# Test repo\n"));
        expect(screen.getByText("Loading the diff.").getAttribute("data-id")).toBe("file-diff-loading");
        completeTaskAt(ziggy, 2, diffResult("+The guide.\n"));
        expect(document.querySelector("[data-id=\"file-diff\"]")?.textContent).toContain("The guide.");
        expect(document.querySelector("[data-id=\"file-pane\"]")).toBe(pane);
    });

    test("reports that the user closed it", () => {
        const onClose = jest.fn();
        installFakeTaskZiggy();
        renderPane(onClose, false);
        const close = screen.getByLabelText("Close file diff");
        expect(close.getAttribute("data-id")).toBe("file-pane-close");
        fireEvent.click(close);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test("draws its border in the style guide's active pane colour while it is active", () => {
        installFakeTaskZiggy();
        renderPane(jest.fn(), true);
        expect(isPaneMarkedActive()).toBe(true);
    });

    test("has no shadow, active or not", () => {
        installFakeTaskZiggy();
        renderPane(jest.fn(), true);
        renderPane(jest.fn(), false);
        const panes = Array.from(document.querySelectorAll<HTMLElement>("[data-id=\"file-pane\"]"));
        expect(panes.length).toBe(2);
        expect(panes.map(pane => pane.className.includes("--shadow-raised"))).toEqual([false, false]);
    });

    test("starts at 840 pixels wide, or the page's visible area less its margins, and grows to fill its column", () => {
        installFakeTaskZiggy();
        renderPane(jest.fn(), false);
        const classes = document.querySelector<HTMLElement>("[data-id=\"file-pane\"]")?.className.split(" ");
        expect(classes).toContain("w-[min(840px,calc(100cqw-var(--space-6)*2))]");
        expect(classes).toContain("flex-[1_0_auto]");
        expect(classes).not.toContain("flex-none");
    });

    test("keeps its grey border while it is not active", () => {
        installFakeTaskZiggy();
        renderPane(jest.fn(), false);
        expect(isPaneMarkedActive()).toBe(false);
    });
});

describe("FilePane maximise button", () => {
    test("reports a click, sits before the close button and fills the repo explorer while the pane is maximised", () => {
        installFakeTaskZiggy();
        const onToggleMaximise = jest.fn();
        render(createElement(FilePane, {
            repoPath: "/repo",
            hash: commitHash,
            file: modifiedFile("notes.txt"),
            isActive: true,
            isMaximised: true,
            onToggleMaximise,
            isCollapsed: false,
            onToggleCollapse: jest.fn(),
            onClose: jest.fn(),
        }));
        expect(document.querySelector("[data-id=\"file-pane\"]")?.className).toContain(maximisedPaneClasses);
        expect(document.querySelector("[data-id=\"file-pane-maximise\"] + [data-id=\"file-pane-close\"]")).not.toBeNull();
        const button = screen.getByLabelText("Restore the pane");
        expect(button.getAttribute("data-id")).toBe("file-pane-maximise");
        fireEvent.click(button);
        expect(onToggleMaximise).toHaveBeenCalledTimes(1);
    });
});

describe("FilePane collapse", () => {
    //
    // Renders the pane for docs/guide/setup.md in the commit, collapsed or not, with the collapse
    // callback.
    //
    function renderCollapsiblePane(isCollapsed: boolean, onToggleCollapse: jest.Mock): void {
        render(createElement(FilePane, {
            repoPath: "/repo",
            hash: commitHash,
            file: modifiedFile("docs/guide/setup.md"),
            isActive: false,
            isMaximised: false,
            onToggleMaximise: jest.fn(),
            isCollapsed,
            onToggleCollapse,
            onClose: jest.fn(),
        }));
    }

    test("shows its collapse button before its maximise button and reports a click on it", () => {
        installFakeTaskZiggy();
        const onToggleCollapse = jest.fn();
        renderCollapsiblePane(false, onToggleCollapse);
        const collapse = document.querySelector<HTMLElement>("[data-id=\"file-pane-collapse\"]");
        expect(collapse?.nextElementSibling?.getAttribute("data-id")).toBe("file-pane-maximise");

        //
        // The cast is safe because the expect above fails the test when the button is not drawn, and a
        // type guard cannot narrow it because Jest's expect does not narrow the type.
        //
        fireEvent.click(collapse as HTMLElement);
        expect(onToggleCollapse).toHaveBeenCalledTimes(1);
    });

    test("draws the strip with the file's name down it in its place while it is collapsed, and reports a click on its restore button", () => {
        installFakeTaskZiggy();
        const onToggleCollapse = jest.fn();
        renderCollapsiblePane(true, onToggleCollapse);
        expect(document.querySelector("[data-id=\"file-pane\"]")).toBeNull();
        expect(document.querySelector("[data-id=\"file-pane-strip\"]")?.getAttribute("aria-label")).toBe("File diff");
        expect(document.querySelector("[data-id=\"file-pane-strip-title\"]")?.textContent).toBe("setup.md");
        fireEvent.click(screen.getByLabelText("Restore file diff"));
        expect(onToggleCollapse).toHaveBeenCalledTimes(1);
    });
});

describe("FilePane performance marks", () => {
    afterEach(() => {
        leaveTestMode();
    });

    test("records file-pane:diff-shown once the diff is read and drawn, in test mode", () => {
        const fake = installFakePerformance(true);
        const ziggy = installFakeTaskZiggy();
        renderPane(jest.fn(), false);
        expect(fake.marks.map(mark => mark.name)).not.toContain("file-pane:diff-shown");
        completeTask(ziggy, diffResult("--- a/notes.txt\n+++ b/notes.txt\n@@ -1 +1 @@\n-old\n+new\n"));
        expect(fake.marks.map(mark => mark.name)).toContain("file-pane:diff-shown");
    });
});
