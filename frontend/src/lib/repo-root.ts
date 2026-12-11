//
// Finds the root of the repo a folder is in for the frontend: queues the backend's repo-root task,
// which runs git rev-parse --show-toplevel, so Graft opens the repo's root when the user opens a
// folder inside it and every Git command after that runs in the root.
//

import type { IAddTask, ITaskCompletedEvent, ITaskResult } from "ziggy";
import { REPO_DETAILS_PANE } from "./panes";
import { err, ok, Result } from "./result";

//
// Why the repo-root task gave no root: TaskFailed when it failed, with git's own error text, and
// UnexpectedOutput when its result was not a path.
//
export interface IRepoRootError {
    // Which of the reasons it is.
    name: "TaskFailed" | "UnexpectedOutput";

    // What went wrong and what to do, ready to show the user.
    message: string;
}

//
// Reads the root of the repo the folder is in: queues the repo-root task as interactive, because
// the user is waiting for the repo to open, and resolves with the root or with why there is none
// once the task ends. The task runs under the repo details pane's name, because that pane shows
// the root, so the Git commands panel lists the rev-parse run among that pane's commands.
//
export function readRepoRoot(request: { taskId: string, folderPath: string }): Promise<Result<string, IRepoRootError>> {
    return new Promise(resolve => {
        function onTaskCompleted(event: ITaskCompletedEvent): void {
            if (event.taskId !== request.taskId) {
                return;
            }
            window.ziggy.removeTaskCompletedListener(onTaskCompleted);
            resolve(repoRootFromTaskResult(event.result));
        }

        window.ziggy.onTaskCompleted(onTaskCompleted);
        const task: IAddTask = {
            taskId: request.taskId,
            taskType: "repo-root",
            source: REPO_DETAILS_PANE,
            data: {
                folderPath: request.folderPath,
            },
            priority: "interactive",
        };
        window.ziggy.addTask(task);
    });
}

//
// Turns the result of the repo-root task into the repo's root, or into why it gave none.
//
export function repoRootFromTaskResult(result: ITaskResult): Result<string, IRepoRootError> {
    if (result.status === "failed") {
        return err({
            name: "TaskFailed",
            message: result.errorMessage ?? "Finding the root of the repo the folder is in failed with no description of the error. Graft's log has the details.",
        });
    }
    const outputs: unknown = result.outputs;
    if (typeof outputs === "object") {
        if (outputs !== null) {
            const repoPath: unknown = Reflect.get(outputs, "repoPath");
            if (typeof repoPath === "string") {
                if (repoPath.length > 0) {
                    return ok(repoPath);
                }
            }
        }
    }
    return err({
        name: "UnexpectedOutput",
        message: "The repo-root task gave a result that is not a repo's root. Graft's backend and frontend may be from different builds, so build Graft again.",
    });
}

//
// Opens the repo the folder is in at its root: reads the root and calls onOpen with it. When the
// root cannot be read, such as for a folder outside any repo, it shows why with showError, as every
// Git operation's error is shown, and calls onOpen with the folder itself, so the folder still
// opens and the commit pane shows why git could not read it.
//
export async function openRepoAtRoot(folderPath: string, onOpen: (repoPath: string) => void, showError: (text: string) => void): Promise<void> {
    const root = await readRepoRoot({
        taskId: `repo-root-${Date.now()}-${Math.random()}`,
        folderPath,
    });
    if (!root.ok) {
        showError(root.error.message);
        onOpen(folderPath);
        return;
    }
    onOpen(root.value);
}
