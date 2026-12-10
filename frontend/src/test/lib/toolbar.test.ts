//
// Tests pulling and pushing in the frontend: the pull and push tasks queued through a fake
// window.ziggy made of Jest mocks, how each task's result is turned into nothing or into why the
// pull or push did not finish, including git's own error text and a cancel, and how the toolbar
// finds an action's keys in Ziggy's action list.
//

import type { ITaskCompletedEvent, ITaskResult } from "ziggy";
import { findShortcutKeys, runToolbarTask, toolbarTaskResult } from "../../lib/toolbar";
import { installFakeTaskZiggy } from "../fake-ziggy";

//
// Makes the result of a pull task that succeeded.
//
function succeededResult(): ITaskResult {
    return {
        taskId: "t1",
        status: "succeeded",
        outputs: {
            repoPath: "/repo",
        },
        type: "pull",
        inputs: null,
    };
}

//
// Makes the result of a pull task that failed with the error message, or with none for undefined.
//
function failedResult(errorMessage: string | undefined): ITaskResult {
    return {
        taskId: "t1",
        status: "failed",
        errorMessage,
        type: "pull",
        inputs: null,
    };
}

describe("runToolbarTask", () => {
    test("queues the pull task in the repo under the source and gives nothing when it ends", () => {
        const ziggy = installFakeTaskZiggy();
        const onDone = jest.fn();
        runToolbarTask({
            taskId: "t1",
            taskType: "pull",
            repoPath: "/repo",
            source: "commit-pane",
        }, onDone);
        expect(ziggy.addTask).toHaveBeenCalledWith({
            taskId: "t1",
            taskType: "pull",
            source: "commit-pane",
            data: {
                repoPath: "/repo",
            },
            priority: "interactive",
        });

        const callback: (event: ITaskCompletedEvent) => void = (ziggy.onTaskCompleted as jest.Mock).mock.calls[0][0];
        callback({
            taskId: "other",
            result: succeededResult(),
        });
        expect(onDone).not.toHaveBeenCalled();

        callback({
            taskId: "t1",
            result: succeededResult(),
        });
        expect(ziggy.removeTaskCompletedListener).toHaveBeenCalledWith(callback);
        expect(onDone).toHaveBeenCalledWith({
            ok: true,
            value: undefined,
        });
    });

    test("queues the push task and gives git's error text when it fails", () => {
        const ziggy = installFakeTaskZiggy();
        const onDone = jest.fn();
        runToolbarTask({
            taskId: "t2",
            taskType: "push",
            repoPath: "/repo",
            source: "/about",
        }, onDone);
        expect(ziggy.addTask).toHaveBeenCalledWith({
            taskId: "t2",
            taskType: "push",
            source: "/about",
            data: {
                repoPath: "/repo",
            },
            priority: "interactive",
        });

        const callback: (event: ITaskCompletedEvent) => void = (ziggy.onTaskCompleted as jest.Mock).mock.calls[0][0];
        callback({
            taskId: "t2",
            result: failedResult("Git did not push:\nfatal: The current branch main has no upstream branch."),
        });
        expect(onDone).toHaveBeenCalledWith({
            ok: false,
            error: {
                name: "TaskFailed",
                message: "Git did not push:\nfatal: The current branch main has no upstream branch.",
            },
        });
    });
});

describe("toolbarTaskResult", () => {
    test("gives nothing when the task succeeded", () => {
        expect(toolbarTaskResult("pull", succeededResult())).toEqual({
            ok: true,
            value: undefined,
        });
    });

    test("gives a Cancelled error naming the task when the task was cancelled", () => {
        expect(toolbarTaskResult("pull", failedResult("Cancelled"))).toEqual({
            ok: false,
            error: {
                name: "Cancelled",
                message: "The pull was cancelled before it finished.",
            },
        });
    });

    test("gives a TaskFailed error with the task's error text when the task failed", () => {
        expect(toolbarTaskResult("pull", failedResult("Git did not pull:\nThere is no tracking information for the current branch."))).toEqual({
            ok: false,
            error: {
                name: "TaskFailed",
                message: "Git did not pull:\nThere is no tracking information for the current branch.",
            },
        });
    });

    test("gives a TaskFailed error naming the task when the task failed with no error text", () => {
        expect(toolbarTaskResult("push", failedResult(undefined))).toEqual({
            ok: false,
            error: {
                name: "TaskFailed",
                message: "The push failed with no description of the error. Graft's log has the details.",
            },
        });
    });
});

describe("findShortcutKeys", () => {
    const actions = [
        {
            name: "pull",
            label: "Pull",
            shortcut: "Ctrl+Shift+L",
        },
        {
            name: "toggle-shortcuts-overlay",
            label: "Keyboard Shortcuts",
            shortcut: null,
        },
    ];

    test("gives the keys of the action with the name", () => {
        expect(findShortcutKeys(actions, "pull")).toBe("Ctrl+Shift+L");
    });

    test("gives undefined for an action with no shortcut", () => {
        expect(findShortcutKeys(actions, "toggle-shortcuts-overlay")).toBeUndefined();
    });

    test("gives undefined when no action has the name", () => {
        expect(findShortcutKeys(actions, "push")).toBeUndefined();
    });
});
