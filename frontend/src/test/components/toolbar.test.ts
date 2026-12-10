//
// Tests the toolbar: renders it inside the open repo's context and the error toasts, with a fake
// window.ziggy that keeps the action handlers it registers, lists the actions and records the
// tasks it queues. It checks the toolbar is hidden while no repo is open, where the Pull and Push
// keys queue no task, and that with a repo open it shows the Pull and Push buttons with their
// icons and tooltips naming each with its keys, or its name alone when the keys are not known or
// the action list cannot be read. It checks a click and a key each queue their task in the open
// repo under the source the Git commands panel shows, that the button shows the spinner and is
// disabled while the task runs and a second press queues no second task, that the sync is counted
// when the task ends, that a failure shows git's error text in an error toast and that a cancel
// shows none.
//

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createElement, JSX } from "react";
import type { IActionInfo, ITaskCompletedEvent, ITaskResult } from "ziggy";
import { RepoProvider, useRepo } from "../../components/repo-context";
import { ToastProvider } from "../../components/toasts";
import { reportActionListFailure, Toolbar } from "../../components/toolbar";
import { IFakeActionZiggy, makeFakeActionZiggy } from "../fake-action-ziggy";
import { installFakeZiggy } from "../fake-ziggy";
import { RepoOpener } from "../repo-opener";

//
// The actions Ziggy lists in the tests, as it shows them on Linux and Windows.
//
const actionList: IActionInfo[] = [
    {
        name: "pull",
        label: "Pull",
        shortcut: "Ctrl+Shift+L",
    },
    {
        name: "push",
        label: "Push",
        shortcut: "Ctrl+Shift+K",
    },
];

//
// The fake window.ziggy a test renders the toolbar with: the action calls and the task calls the
// toolbar makes.
//
interface IToolbarZiggy extends IFakeActionZiggy {
    // Records each task the toolbar queues.
    addTask: jest.Mock;

    // Records each listener the toolbar adds for a task's end.
    onTaskCompleted: jest.Mock;

    // Records each listener the toolbar removes.
    removeTaskCompletedListener: jest.Mock;
}

//
// Shows how many pulls and pushes have ended, so a test checks the toolbar counts each.
//
function SyncCountReader(): JSX.Element {
    const { syncCount } = useRepo();
    return createElement("p", {
        "data-id": "sync-count",
    }, String(syncCount));
}

//
// Renders the toolbar with the repo open, or none for undefined, queuing its tasks under
// "commit-pane", inside RepoProvider and ToastProvider, as the layout does, with a fake
// window.ziggy that lists the actions, or fails to with the error. Returns the fake.
//
async function renderToolbar(repoPath: string | undefined, actions: IActionInfo[] | Error): Promise<IToolbarZiggy> {
    const ziggy = installFakeZiggy({
        ...makeFakeActionZiggy(actions),
        addTask: jest.fn(),
        onTaskCompleted: jest.fn(),
        removeTaskCompletedListener: jest.fn(),
    });
    await act(async () => {
        render(createElement(RepoProvider, {
            children: createElement(ToastProvider, {
                children: [
                    createElement(RepoOpener, {
                        key: "opener",
                        repoPath,
                    }),
                    createElement(Toolbar, {
                        key: "toolbar",
                        gitCommandsSource: "commit-pane",
                    }),
                    createElement(SyncCountReader, {
                        key: "sync-count",
                    }),
                ],
            }),
        }));
    });
    return ziggy;
}

//
// The element with the data-id, or undefined when there is none.
//
function elementWithDataId(dataId: string): HTMLElement | undefined {
    return document.querySelector<HTMLElement>(`[data-id="${dataId}"]`) ?? undefined;
}

//
// The button with the data-id.
//
function buttonWithDataId(dataId: string): HTMLButtonElement {
    const button = elementWithDataId(dataId);
    expect(button).toBeInstanceOf(HTMLButtonElement);

    //
    // The cast is safe because the expect above fails the test for any other element, and a type
    // guard cannot narrow it because Jest's expect does not narrow the type.
    //
    return button as HTMLButtonElement;
}

//
// Ends the queued task with the id as the result says, through the listener the toolbar added, as
// Ziggy does when a task ends.
//
function completeTask(ziggy: IToolbarZiggy, taskId: string, result: Omit<ITaskResult, "taskId" | "type" | "inputs">): void {
    act(() => {
        for (const call of ziggy.onTaskCompleted.mock.calls) {
            const listener: (event: ITaskCompletedEvent) => void = call[0];
            listener({
                taskId,
                result: {
                    ...result,
                    taskId,
                    type: "pull",
                    inputs: null,
                },
            });
        }
    });
}

//
// The id of the task the toolbar queued at the index.
//
function queuedTaskId(ziggy: IToolbarZiggy, index: number): string {
    return ziggy.addTask.mock.calls[index][0].taskId;
}

afterEach(() => {
    cleanup();
});

describe("Toolbar", () => {
    test("is hidden while no repo is open, where the Pull and Push keys queue no task", async () => {
        const ziggy = await renderToolbar(undefined, actionList);
        expect(elementWithDataId("toolbar")).toBeUndefined();
        expect(ziggy.hasRegisteredAction("pull")).toBe(true);
        expect(ziggy.hasRegisteredAction("push")).toBe(true);
        await act(async () => {
            await ziggy.runRegisteredAction("pull");
            await ziggy.runRegisteredAction("push");
        });
        expect(ziggy.addTask).not.toHaveBeenCalled();
    });

    test("shows a toolbar with the Pull and Push buttons and their arrows while a repo is open", async () => {
        await renderToolbar("/repos/graft", actionList);
        const toolbar = elementWithDataId("toolbar");
        const row = toolbar?.querySelector("[role=\"toolbar\"]");
        expect(row?.getAttribute("aria-label")).toBe("Repository actions");
        expect(row?.classList.contains("MuiToolbar-dense")).toBe(true);
        expect(toolbar?.classList.contains("MuiPaper-outlined")).toBe(true);
        const pull = buttonWithDataId("toolbar-pull");
        const push = buttonWithDataId("toolbar-push");
        expect(pull.getAttribute("aria-label")).toBe("Pull");
        expect(push.getAttribute("aria-label")).toBe("Push");
        expect(pull.querySelector("svg[data-icon=\"arrow-down\"]")).not.toBeNull();
        expect(push.querySelector("svg[data-icon=\"arrow-up\"]")).not.toBeNull();
        expect(pull.disabled).toBe(false);
        expect(push.disabled).toBe(false);
    });

    test("names Pull and its keys in the Pull button's tooltip and Push and its keys in the Push button's", async () => {
        await renderToolbar("/repos/graft", actionList);
        fireEvent.mouseOver(buttonWithDataId("toolbar-pull"));
        const pullTip = await screen.findByRole("tooltip");
        expect(pullTip.querySelector("[data-id=\"toolbar-pull-tooltip\"]")?.textContent).toBe("PullCtrl+Shift+L");
        fireEvent.mouseLeave(buttonWithDataId("toolbar-pull"));
        fireEvent.mouseOver(buttonWithDataId("toolbar-push"));
        expect((await screen.findByText("Ctrl+Shift+K")).parentElement?.getAttribute("data-id")).toBe("toolbar-push-tooltip");
        expect(elementWithDataId("toolbar-push-tooltip")?.textContent).toBe("PushCtrl+Shift+K");
    });

    test("names the button alone in its tooltip when the action list has no keys for it", async () => {
        await renderToolbar("/repos/graft", []);
        fireEvent.mouseOver(buttonWithDataId("toolbar-pull"));
        const tooltip = await screen.findByRole("tooltip");
        expect(tooltip.textContent).toBe("Pull");
        expect(elementWithDataId("toolbar-pull-tooltip")).toBeUndefined();
    });

    test("logs why the action list could not be read and names the buttons alone in their tooltips", async () => {
        const consoleError = jest.spyOn(console, "error").mockImplementation(() => {
        });
        await renderToolbar("/repos/graft", new Error("the list is gone"));
        expect(consoleError).toHaveBeenCalledWith("Graft could not read its action list for the toolbar's tooltips: Error: the list is gone. The tooltips show each button's name without its key, and the keys still pull and push.");
        consoleError.mockRestore();
        fireEvent.mouseOver(buttonWithDataId("toolbar-push"));
        expect((await screen.findByRole("tooltip")).textContent).toBe("Push");
    });

    test("a click on Pull queues the pull task in the open repo and shows the spinner until it ends", async () => {
        const ziggy = await renderToolbar("/repos/graft", actionList);
        act(() => {
            buttonWithDataId("toolbar-pull").click();
        });
        expect(ziggy.addTask).toHaveBeenCalledTimes(1);
        expect(ziggy.addTask.mock.calls[0][0]).toMatchObject({
            taskType: "pull",
            source: "commit-pane",
            data: {
                repoPath: "/repos/graft",
            },
            priority: "interactive",
        });
        const running = buttonWithDataId("toolbar-pull");
        expect(running.disabled).toBe(true);
        expect(running.getAttribute("aria-label")).toBe("Pulling");
        expect(elementWithDataId("toolbar-pull-spinner")?.getAttribute("aria-label")).toBe("Pulling");
        expect(buttonWithDataId("toolbar-push").disabled).toBe(false);
        expect(elementWithDataId("sync-count")?.textContent).toBe("0");

        completeTask(ziggy, queuedTaskId(ziggy, 0), {
            status: "succeeded",
            outputs: {
                repoPath: "/repos/graft",
            },
        });
        expect(elementWithDataId("toolbar-pull-spinner")).toBeUndefined();
        expect(buttonWithDataId("toolbar-pull").disabled).toBe(false);
        expect(elementWithDataId("sync-count")?.textContent).toBe("1");
        expect(elementWithDataId("error-toast")).toBeUndefined();
    });

    test("the Push key queues the push task, which a second press while it runs does not queue again", async () => {
        const ziggy = await renderToolbar("/repos/graft", actionList);
        await act(async () => {
            await ziggy.runRegisteredAction("push");
        });
        expect(ziggy.addTask).toHaveBeenCalledTimes(1);
        expect(ziggy.addTask.mock.calls[0][0]).toMatchObject({
            taskType: "push",
            source: "commit-pane",
            data: {
                repoPath: "/repos/graft",
            },
        });
        expect(buttonWithDataId("toolbar-push").getAttribute("aria-label")).toBe("Pushing");
        expect(elementWithDataId("toolbar-push-spinner")).not.toBeUndefined();
        await act(async () => {
            await ziggy.runRegisteredAction("push");
        });
        expect(ziggy.addTask).toHaveBeenCalledTimes(1);

        completeTask(ziggy, queuedTaskId(ziggy, 0), {
            status: "succeeded",
        });
        expect(elementWithDataId("toolbar-push-spinner")).toBeUndefined();
        expect(elementWithDataId("sync-count")?.textContent).toBe("1");
    });

    test("the Pull key does the same as a click on Pull", async () => {
        const ziggy = await renderToolbar("/repos/graft", actionList);
        await act(async () => {
            await ziggy.runRegisteredAction("pull");
        });
        expect(ziggy.addTask.mock.calls[0][0].taskType).toBe("pull");
        expect(elementWithDataId("toolbar-pull-spinner")).not.toBeUndefined();
    });

    test("a click on Push queues the push task", async () => {
        const ziggy = await renderToolbar("/repos/graft", actionList);
        act(() => {
            buttonWithDataId("toolbar-push").click();
        });
        expect(ziggy.addTask.mock.calls[0][0].taskType).toBe("push");
    });

    test("a failed pull shows git's error text in an error toast and counts the sync", async () => {
        const ziggy = await renderToolbar("/repos/graft", actionList);
        act(() => {
            buttonWithDataId("toolbar-pull").click();
        });
        completeTask(ziggy, queuedTaskId(ziggy, 0), {
            status: "failed",
            errorMessage: "Git did not pull:\nThere is no tracking information for the current branch.",
        });
        expect(elementWithDataId("error-toast-text")?.textContent).toBe("Git did not pull:\nThere is no tracking information for the current branch.");
        expect(elementWithDataId("toolbar-pull-spinner")).toBeUndefined();
        expect(elementWithDataId("sync-count")?.textContent).toBe("1");
    });

    test("a cancelled push shows no error toast", async () => {
        const ziggy = await renderToolbar("/repos/graft", actionList);
        act(() => {
            buttonWithDataId("toolbar-push").click();
        });
        completeTask(ziggy, queuedTaskId(ziggy, 0), {
            status: "failed",
            errorMessage: "Cancelled",
        });
        expect(elementWithDataId("error-toast")).toBeUndefined();
        expect(elementWithDataId("toolbar-push-spinner")).toBeUndefined();
    });
});

describe("reportActionListFailure", () => {
    test("logs the error with what still works", () => {
        const consoleError = jest.spyOn(console, "error").mockImplementation(() => {
        });
        reportActionListFailure("the list is gone");
        expect(consoleError).toHaveBeenCalledWith("Graft could not read its action list for the toolbar's tooltips: the list is gone. The tooltips show each button's name without its key, and the keys still pull and push.");
        consoleError.mockRestore();
    });
});
