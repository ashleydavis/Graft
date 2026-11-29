//
// Reads the full ref names of a repo's local and remote-tracking branches for the commit pane's
// options drop-down: queues the backend's branch refs task, which runs git for-each-ref, and turns
// the task's result into the ref names.
//

import type { IAddTask, ITaskCompletedEvent, ITaskResult } from "ziggy";
import { IReadCommitsError, isStringList } from "./commits";
import { COMMIT_PANE } from "./panes";
import { err, ok, Result } from "./result";

//
// Which repo's branches to read and the id to queue the task under.
//
export interface IBranchRefsRequest {
    // The id of the branch refs task, which its task-completed event carries.
    taskId: string;

    // The path of the repo to read.
    repoPath: string;
}

//
// Reads the full ref names of the repo's branches: queues the branch refs task as interactive,
// because the user is waiting on the drop-down, under the commit pane, so the help panel lists its
// command with the commit pane's, and calls onRead with the ref names, in the order of their names,
// or with why they could not be read once the task ends.
//
export function readBranchRefs(request: IBranchRefsRequest, onRead: (result: Result<string[], IReadCommitsError>) => void): void {
    function onTaskCompleted(event: ITaskCompletedEvent): void {
        if (event.taskId !== request.taskId) {
            return;
        }
        window.ziggy.removeTaskCompletedListener(onTaskCompleted);
        onRead(branchRefsFromTaskResult(event.result));
    }

    window.ziggy.onTaskCompleted(onTaskCompleted);
    const task: IAddTask = {
        taskId: request.taskId,
        taskType: "branch-refs",
        source: COMMIT_PANE,
        data: {
            repoPath: request.repoPath,
        },
        priority: "interactive",
    };
    window.ziggy.addTask(task);
}

//
// Turns the result of the branch refs task into the ref names, or into why there are none.
//
export function branchRefsFromTaskResult(result: ITaskResult): Result<string[], IReadCommitsError> {
    if (result.status === "failed") {
        return err({
            name: "TaskFailed",
            message: result.errorMessage ?? "The branch refs task failed with no description of the error. Graft's log has the details.",
        });
    }
    const outputs: unknown = result.outputs;
    if (typeof outputs === "object") {
        if (outputs !== null) {
            const refNames: unknown = Reflect.get(outputs, "refNames");
            if (isStringList(refNames)) {
                return ok(refNames);
            }
        }
    }
    return err({
        name: "UnexpectedOutput",
        message: "The branch refs task gave a result that is not the repo's branches. Graft's backend and frontend may be from different builds, so build Graft again.",
    });
}
