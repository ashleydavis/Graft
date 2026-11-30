//
// Commits the staged files for the frontend: queues the backend's commit task, which runs git
// commit with the user's summary and description, cancels it and works out what the changes pane's
// Commit button shows.
//

import type { IAddTask, ITaskCompletedEvent, ITaskResult } from "ziggy";
import { CHANGES_PANE } from "./panes";
import { err, ok, Result } from "./result";

//
// Why the commit task made no commit: TaskFailed when it failed, with git's own error text,
// Cancelled when the user cancelled it and UnexpectedOutput when its result was not a commit's
// summary.
//
export interface ICommitError {
    // Which of the reasons it is.
    name: "TaskFailed" | "Cancelled" | "UnexpectedOutput";

    // What went wrong and what to do, ready to show the user.
    message: string;
}

//
// Which repo to commit in, the summary, the description and the id to queue the task under.
//
export interface ICommitRequest {
    // The id of the task, which its task-completed event carries.
    taskId: string;

    // The path of the repo whose staged files are committed.
    repoPath: string;

    // The summary as the user wrote it, which git writes as the commit message's first line.
    summary: string;

    // The description as the user wrote it, which git writes as the commit message's body after a
    // blank line. It is empty when the user wrote none.
    description: string;
}

//
// Commits the repo's staged files with the summary and the description: queues the commit task as
// interactive, because the user is waiting on it, and calls onDone with the commit's summary or
// with why no commit was made, which holds git's own error text, once the task ends.
//
export function commitStagedFiles(request: ICommitRequest, onDone: (result: Result<string, ICommitError>) => void): void {
    function onTaskCompleted(event: ITaskCompletedEvent): void {
        if (event.taskId !== request.taskId) {
            return;
        }
        window.ziggy.removeTaskCompletedListener(onTaskCompleted);
        onDone(commitSummaryFromTaskResult(event.result));
    }

    window.ziggy.onTaskCompleted(onTaskCompleted);
    const task: IAddTask = {
        taskId: request.taskId,
        taskType: "commit",
        source: CHANGES_PANE,
        data: {
            repoPath: request.repoPath,
            summary: request.summary,
            description: request.description,
        },
        priority: "interactive",
    };
    window.ziggy.addTask(task);
}

//
// Cancels the commit task while it runs, through Ziggy's task cancelling. The backend then stops
// git and the hooks it started, and the task ends as cancelled. The commit task runs under the
// changes pane's name, so the Git commands panel lists its command with the pane's, and the cancel
// names that source.
//
export function cancelCommit(): void {
    window.ziggy.cancelTasks(CHANGES_PANE);
}

//
// Turns the result of the commit task into the summary of the commit it made, or into why it made
// none: a Cancelled error when the user cancelled it, which Ziggy reports as failed with the
// message "Cancelled".
//
export function commitSummaryFromTaskResult(result: ITaskResult): Result<string, ICommitError> {
    if (result.status === "failed") {
        if (result.errorMessage === "Cancelled") {
            return err({
                name: "Cancelled",
                message: "The commit was cancelled, so no commit was made.",
            });
        }
        return err({
            name: "TaskFailed",
            message: result.errorMessage ?? "The commit failed with no description of the error. Graft's log has the details.",
        });
    }
    const outputs: unknown = result.outputs;
    if (typeof outputs === "object") {
        if (outputs !== null) {
            const summary: unknown = Reflect.get(outputs, "summary");
            if (typeof summary === "string") {
                return ok(summary);
            }
        }
    }
    return err({
        name: "UnexpectedOutput",
        message: "The commit task gave a result that is not a commit's summary. Graft's backend and frontend may be from different builds, so build Graft again.",
    });
}

//
// Checks whether the Commit button can commit: the summary has more than white space and at least
// one file is staged, as git needs for a commit.
//
export function canCommit(summary: string, stagedCount: number): boolean {
    if (summary.trim() === "") {
        return false;
    }
    return stagedCount > 0;
}

//
// Writes the Commit button's words, as the style guide's Commit button has them: "Commit 1 file"
// or "Commit 3 files", and "Nothing to commit" while no file is staged.
//
export function commitButtonText(stagedCount: number): string {
    if (stagedCount === 0) {
        return "Nothing to commit";
    }
    if (stagedCount === 1) {
        return "Commit 1 file";
    }
    return `Commit ${stagedCount} files`;
}

//
// What the Commit button's tooltip shows: a title and a detail, so a disabled button shows what
// is missing.
//
export interface ICommitTip {
    // What the button does, or that there is nothing to commit yet.
    title: string;

    // What the user does next, or what the commit holds.
    detail: string;
}

//
// Works out the Commit button's tooltip: what is missing while the button is disabled, and what
// it commits once it is enabled.
//
export function commitTip(summary: string, stagedCount: number): ICommitTip {
    if (stagedCount === 0) {
        return {
            title: "Nothing to commit yet",
            detail: "Stage a file to commit it.",
        };
    }
    if (summary.trim() === "") {
        return {
            title: "Nothing to commit yet",
            detail: "Write a summary.",
        };
    }
    return {
        title: "Commit the staged changes",
        detail: "Makes a commit of the staged files with this summary and description.",
    };
}
