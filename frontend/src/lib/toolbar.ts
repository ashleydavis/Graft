//
// Pulls and pushes the open repo for the toolbar: queues the backend's pull or push task, which
// runs git pull --rebase or git push, works out how the task ended and finds the keys the
// toolbar's tooltips show.
//

import type { IActionInfo, IAddTask, ITaskCompletedEvent, ITaskResult } from "ziggy";
import { err, ok, Result } from "./result";

//
// The name of the backend's Pull action (backend/src/features/toolbar.zig), whose shortcut is
// CmdOrCtrl+Shift+L, and of the task it queues.
//
export const PULL_ACTION = "pull";

//
// The name of the backend's Push action (backend/src/features/toolbar.zig), whose shortcut is
// CmdOrCtrl+Shift+K, and of the task it queues.
//
export const PUSH_ACTION = "push";

//
// Which of the toolbar's tasks to run: the pull task or the push task, each named after the action
// that queues it.
//
export type ToolbarTaskType = "pull" | "push";

//
// Why a pull or a push did not finish: TaskFailed when the task failed, with git's own error text,
// and Cancelled when the task was cancelled.
//
export interface IToolbarTaskError {
    // Which of the reasons it is.
    name: "TaskFailed" | "Cancelled";

    // What went wrong and what to do, ready to show the user.
    message: string;
}

//
// The task to run, the repo to run it in, the id to queue it under and the source to queue it
// under.
//
export interface IToolbarTaskRequest {
    // The id of the task, which its task-completed event carries.
    taskId: string;

    // Whether to pull or to push.
    taskType: ToolbarTaskType;

    // The path of the repo whose current branch is pulled or pushed.
    repoPath: string;

    // The pane or page the task is queued under, which the Git commands panel lists the task's
    // command under, so the panel shown when the user pulls or pushes lists the command.
    source: string;
}

//
// Pulls or pushes the repo's current branch: queues the pull or push task as interactive, because
// the user is waiting on it, and calls onDone once the task ends, with nothing when it finished or
// with why it did not, which holds git's own error text.
//
export function runToolbarTask(request: IToolbarTaskRequest, onDone: (result: Result<undefined, IToolbarTaskError>) => void): void {
    function onTaskCompleted(event: ITaskCompletedEvent): void {
        if (event.taskId !== request.taskId) {
            return;
        }
        window.ziggy.removeTaskCompletedListener(onTaskCompleted);
        onDone(toolbarTaskResult(request.taskType, event.result));
    }

    window.ziggy.onTaskCompleted(onTaskCompleted);
    const task: IAddTask = {
        taskId: request.taskId,
        taskType: request.taskType,
        source: request.source,
        data: {
            repoPath: request.repoPath,
        },
        priority: "interactive",
    };
    window.ziggy.addTask(task);
}

//
// Turns the result of the pull or push task into nothing when it finished, or into why it did not:
// a Cancelled error when the task was cancelled, which Ziggy reports as failed with the message
// "Cancelled", and a TaskFailed error with the task's error text otherwise.
//
export function toolbarTaskResult(taskType: ToolbarTaskType, result: ITaskResult): Result<undefined, IToolbarTaskError> {
    if (result.status !== "failed") {
        return ok(undefined);
    }
    if (result.errorMessage === "Cancelled") {
        return err({
            name: "Cancelled",
            message: `The ${taskType} was cancelled before it finished.`,
        });
    }
    return err({
        name: "TaskFailed",
        message: result.errorMessage ?? `The ${taskType} failed with no description of the error. Graft's log has the details.`,
    });
}

//
// Searches Ziggy's action list for the action with the name and returns its keys as the platform
// shows them, such as "Ctrl+Shift+L", for the toolbar's tooltips, or undefined when the list has
// no such action or the action has no shortcut.
//
export function findShortcutKeys(actions: IActionInfo[], name: string): string | undefined {
    const action = actions.find(candidate => candidate.name === name);
    if (!action) {
        return undefined;
    }
    return action.shortcut ?? undefined;
}
