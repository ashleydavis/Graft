//
// Tests the working file pane: renders it with a fake window.ziggy made of Jest mocks and checks
// that it queues the working file diff task for the file and its list, shows the file's name alone
// and that it is loading, then the diff or why it could not be read, in the card and in an error
// toast, and that the close button reports it.
// It checks the maximise button reports a click and the card fills the repo explorer while
// maximised.
// It checks the collapse button and the strip drawn while the pane is collapsed.
// It checks the title's pinnable file tooltip for a staged, an unstaged and an untracked file.
//

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createElement } from "react";
import type { IAddTask, ITaskCompletedEvent } from "ziggy";
import { IWorkingFile } from "../../../../lib/working-changes";
import { maximisedPaneClasses } from "../../../../pages/repo-explorer/components/pane-width";
import { shownChangeText, WorkingFilePane, workingStatusTip } from "../../../../pages/repo-explorer/components/working-file-pane";
import { FakeTaskZiggy, installFakeTaskZiggy } from "../../../fake-ziggy";
import { ToastProvider } from "../../../../components/toasts";

//
// Ends the task the pane queued, as the backend does, with the result.
//
function completeTask(ziggy: FakeTaskZiggy, result: ITaskCompletedEvent["result"]): void {
    const task: IAddTask = (ziggy.addTask as jest.Mock).mock.calls[0][0];
    const onTaskCompleted = (ziggy.onTaskCompleted as jest.Mock).mock.calls[0][0];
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
// Renders the pane for the untracked file docs/new.txt in the unstaged list, with the close
// callback, inside a ToastProvider as in the app, so a failed read shows its error toast.
//
function renderPane(onClose: jest.Mock): void {
    render(createElement(ToastProvider, {
        children: createElement(WorkingFilePane, {
            repoPath: "/repo",
            file: {
                status: "?",
                path: "docs/new.txt",
            },
            isStaged: false,
            isActive: true,
            isMaximised: false,
            onToggleMaximise: jest.fn(),
            isCollapsed: false,
            onToggleCollapse: jest.fn(),
            onClose,
        }),
    }));
}

describe("WorkingFilePane", () => {
    test("queues the working file diff task for the file and its list and shows the file's name alone and that it is loading", () => {
        const ziggy = installFakeTaskZiggy();
        renderPane(jest.fn());
        expect(document.querySelector("[data-id=\"file-pane-path\"]")?.textContent).toBe("new.txt");
        expect(screen.getByText("Loading the diff.").getAttribute("data-id")).toBe("file-diff-loading");
        const task: IAddTask = (ziggy.addTask as jest.Mock).mock.calls[0][0];
        expect(task.taskType).toBe("working-file-diff");
        expect(task.data).toEqual({
            repoPath: "/repo",
            path: "docs/new.txt",
            isStaged: false,
            status: "?",
        });
    });

    test("shows the diff once the task has read it", () => {
        const ziggy = installFakeTaskZiggy();
        renderPane(jest.fn());
        completeTask(ziggy, {
            taskId: "",
            status: "succeeded",
            outputs: {
                diff: "--- /dev/null\n+++ b/docs/new.txt\n@@ -0,0 +1 @@\n+A new file.\n",
            },
            type: "working-file-diff",
            inputs: null,
        });
        expect(document.querySelector("[data-id=\"file-diff\"]")?.textContent).toContain("A new file.");
        expect(document.querySelector("[data-line=\"added\"]")).not.toBeNull();
    });

    test("says why the diff could not be read when the task failed, in the card and in an error toast", () => {
        const ziggy = installFakeTaskZiggy();
        renderPane(jest.fn());
        completeTask(ziggy, {
            taskId: "",
            status: "failed",
            errorMessage: "Running git diff failed.",
            type: "working-file-diff",
            inputs: null,
        });
        expect(document.querySelector("[data-id=\"file-diff-error\"]")?.textContent).toBe("Running git diff failed.");
        expect(document.querySelector("[data-id=\"error-toast-text\"]")?.textContent).toBe("Running git diff failed.");
    });

    test("stays drawn when the file is staged and drops the unstaged diff it was still reading", () => {
        const ziggy = installFakeTaskZiggy();
        const props = {
            repoPath: "/repo",
            file: {
                status: "M",
                path: "notes.txt",
            },
            isStaged: false,
            isActive: true,
            isMaximised: false,
            onToggleMaximise: jest.fn(),
            isCollapsed: false,
            onToggleCollapse: jest.fn(),
            onClose: jest.fn(),
        };
        const { rerender } = render(createElement(WorkingFilePane, props));
        rerender(createElement(WorkingFilePane, {
            ...props,
            isStaged: true,
        }));
        expect(ziggy.addTask).toHaveBeenCalledTimes(2);
        completeTask(ziggy, {
            taskId: "",
            status: "succeeded",
            outputs: {
                diff: "@@ -0,0 +1 @@\n+The unstaged note.\n",
            },
            type: "working-file-diff",
            inputs: null,
        });
        expect(screen.getByText("Loading the diff.").getAttribute("data-id")).toBe("file-diff-loading");
    });

    test("reports a click on its close button", () => {
        installFakeTaskZiggy();
        const onClose = jest.fn();
        renderPane(onClose);
        fireEvent.click(screen.getByLabelText("Close file diff"));
        expect(onClose).toHaveBeenCalledTimes(1);
    });
});

describe("WorkingFilePane maximise button", () => {
    test("reports a click and fills the repo explorer while the pane is maximised", () => {
        installFakeTaskZiggy();
        const onToggleMaximise = jest.fn();
        render(createElement(WorkingFilePane, {
            repoPath: "/repo",
            file: {
                status: "M",
                path: "notes.txt",
            },
            isStaged: true,
            isActive: true,
            isMaximised: true,
            onToggleMaximise,
            isCollapsed: false,
            onToggleCollapse: jest.fn(),
            onClose: jest.fn(),
        }));
        expect(document.querySelector("[data-id=\"file-pane\"]")?.className).toContain(maximisedPaneClasses);
        const button = screen.getByLabelText("Restore the pane");
        expect(button.getAttribute("data-id")).toBe("file-pane-maximise");
        fireEvent.click(button);
        expect(onToggleMaximise).toHaveBeenCalledTimes(1);
    });
});

describe("WorkingFilePane collapse", () => {
    test("draws the strip with the file's name down it while it is collapsed and reports a click on its restore button", () => {
        installFakeTaskZiggy();
        const onToggleCollapse = jest.fn();
        render(createElement(WorkingFilePane, {
            repoPath: "/repo",
            file: {
                status: "?",
                path: "docs/new.txt",
            },
            isStaged: false,
            isActive: true,
            isMaximised: false,
            onToggleMaximise: jest.fn(),
            isCollapsed: true,
            onToggleCollapse,
            onClose: jest.fn(),
        }));
        expect(document.querySelector("[data-id=\"file-pane-strip-title\"]")?.textContent).toBe("new.txt");
        fireEvent.click(screen.getByLabelText("Restore file diff"));
        expect(onToggleCollapse).toHaveBeenCalledTimes(1);
    });
});

describe("WorkingFilePane title tooltip", () => {
    //
    // Renders the pane for the file in the staged or the unstaged list, rests the pointer on its
    // title and returns the text of the tooltip once it shows.
    //
    async function titleTipText(file: IWorkingFile, isStaged: boolean, fileName: string): Promise<string | undefined> {
        installFakeTaskZiggy();
        render(createElement(WorkingFilePane, {
            repoPath: "/repo",
            file,
            isStaged,
            isActive: true,
            isMaximised: false,
            onToggleMaximise: jest.fn(),
            isCollapsed: false,
            onToggleCollapse: jest.fn(),
            onClose: jest.fn(),
        }));
        fireEvent.mouseOver(screen.getByText(fileName, {
            selector: "[data-id=\"file-pane-path\"]",
        }));
        await waitFor(() => {
            expect(document.querySelector("[data-id=\"file-pane-path-tip\"]")).not.toBeNull();
        });
        return document.querySelector("[data-id=\"file-pane-path-tip\"]")?.textContent ?? undefined;
    }

    test("shows a staged file's change type, that the diff is the staged change and the path with its copy button", async () => {
        const text = await titleTipText({
            status: "M",
            path: "docs/notes.txt",
        }, true, "notes.txt");
        expect(text).toBe("MModifiedThe file's lines changed.The diff shows the staged change.Pathdocs/notes.txt");
        expect(screen.getByText("M", {
            selector: "[data-id=\"file-pane-path-tip\"] span",
        }).className).toContain("text-[var(--color-warning)]");
        expect(screen.getByLabelText("Copy path")).toBeTruthy();
    });

    test("shows an unstaged file's change type in its colour and that the diff is the unstaged change", async () => {
        const text = await titleTipText({
            status: "D",
            path: "README.md",
        }, false, "README.md");
        expect(text).toBe("DDeletedThe file was removed.The diff shows the unstaged change.PathREADME.md");
        expect(screen.getByText("D", {
            selector: "[data-id=\"file-pane-path-tip\"] span",
        }).className).toContain("text-[var(--color-danger)]");
    });

    test("shows \"Untracked\" for an untracked file", async () => {
        const text = await titleTipText({
            status: "?",
            path: "docs/new.txt",
        }, false, "new.txt");
        expect(text).toBe("?UntrackedGit does not track the file yet.The diff shows the unstaged change.Pathdocs/new.txt");
    });

    test("pins with P, leaves Escape to the page and closes with P", async () => {
        await titleTipText({
            status: "A",
            path: "docs/new.txt",
        }, true, "new.txt");
        fireEvent.keyDown(document.body, {
            key: "p",
        });
        expect(document.querySelector("[data-id=\"file-pane-path-tip-pin\"]")?.getAttribute("aria-pressed")).toBe("true");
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
});

describe("workingStatusTip", () => {
    test("names an untracked file \"Untracked\" and any other change as a commit's changed file names it", () => {
        expect(workingStatusTip("?")).toEqual({
            title: "Untracked",
            detail: "Git does not track the file yet.",
        });
        expect(workingStatusTip("A")).toEqual({
            title: "Added",
            detail: "The file is new.",
        });
    });
});

describe("shownChangeText", () => {
    test("returns whether the diff shows the staged or the unstaged change", () => {
        expect(shownChangeText(true)).toBe("The diff shows the staged change.");
        expect(shownChangeText(false)).toBe("The diff shows the unstaged change.");
    });
});
