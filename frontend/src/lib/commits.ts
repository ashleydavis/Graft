//
// Reads a page of a repo's commits for the frontend: queues the backend's commits task, which runs
// git log, and turns the task's result into commits.
//

import type { IAddTask, IJsonObject, ITaskCompletedEvent, ITaskResult } from "ziggy";
import { COMMIT_PANE } from "./panes";
import { err, ok, Result } from "./result";

//
// One commit.
//
export interface ICommit {
    // The commit's full hash.
    hash: string;

    // The full hashes of its parents: none for the first commit, two or more for a merge.
    parentHashes: string[];

    // The branches, tags and HEAD that point at it, as git names them ("HEAD -> main", "tag: v1").
    refs: string[];

    // The name of who wrote the change.
    authorName: string;

    // The email of who wrote the change.
    authorEmail: string;

    // When the change was written.
    authorDate: Date;

    // The name of who made the commit.
    committerName: string;

    // The email of who made the commit.
    committerEmail: string;

    // When the commit was made.
    committerDate: Date;

    // The first line of the commit message.
    title: string;

    // The rest of the commit message after the title. Empty when the message is only a title.
    description: string;
}

//
// One commit as the commits task gives it in JSON, with its dates as ISO 8601 text.
//
export interface ICommitJson {
    // The commit's full hash.
    hash: string;

    // The full hashes of its parents.
    parentHashes: string[];

    // The branches, tags and HEAD that point at it.
    refs: string[];

    // The name of who wrote the change.
    authorName: string;

    // The email of who wrote the change.
    authorEmail: string;

    // When the change was written, in strict ISO 8601.
    authorDate: string;

    // The name of who made the commit.
    committerName: string;

    // The email of who made the commit.
    committerEmail: string;

    // When the commit was made, in strict ISO 8601.
    committerDate: string;

    // The first line of the commit message.
    title: string;

    // The rest of the commit message after the title.
    description: string;
}

//
// The result of the commits task: one page of commits, newest first.
//
export interface ILogPageJson {
    // The commits on the page.
    commits: ICommitJson[];
}

//
// Why a page of commits could not be read.
//
export interface IReadCommitsError {
    // TaskFailed when the commits task failed, UnexpectedOutput when its result was not a page.
    name: "TaskFailed" | "UnexpectedOutput";

    // What went wrong and what to do, ready to show the user.
    message: string;
}

//
// Which page of commits to read and the id to queue its task under.
//
export interface ICommitPageRequest {
    // The id of the commits task, which its task-completed event carries.
    taskId: string;

    // The path of the repo to read.
    repoPath: string;

    // The most commits to read.
    pageSize: number;

    // Where a later page starts, or undefined for the first page.
    start: ICommitPageStart | undefined;

    // The name of the local branch whose commits the branch pane reads, on every page, or undefined
    // for the commit pane.
    branch: string | undefined;

    // The full ref names of the branches the commit pane shows, on every page while its options
    // drop-down hides a branch, or undefined to read every branch and HEAD.
    refNames: string[] | undefined;
}

//
// Where a later page of commits starts: every page runs git log from every local branch, every
// remote-tracking branch and HEAD, and a later page skips the commits already read, so the
// commits only another branch reaches are listed.
//
export interface ICommitPageStart {
    // How many commits the commit pane has read so far, which git log skips.
    skipCount: number;
}

//
// Reads a page of commits from the repo, the first page or the page the request's start names:
// queues the commits task as interactive, because the user is waiting on it, and calls onRead with
// the commits or with why they could not be read once the task ends. The first page sends start as
// null, which the task reads as skipping no commits. A request with no branch sends branch as
// null, and one with no ref names sends refNames as null, which the task reads as every branch and
// HEAD.
//
export function readCommitPage(request: ICommitPageRequest, onRead: (result: Result<ICommit[], IReadCommitsError>) => void): void {
    function onTaskCompleted(event: ITaskCompletedEvent): void {
        if (event.taskId !== request.taskId) {
            return;
        }
        window.ziggy.removeTaskCompletedListener(onTaskCompleted);
        onRead(commitsFromTaskResult(event.result));
    }

    window.ziggy.onTaskCompleted(onTaskCompleted);
    let start: IJsonObject | null = null;
    if (request.start) {
        start = {
            skipCount: request.start.skipCount,
        };
    }
    let branch: string | null = null;
    if (request.branch !== undefined) {
        branch = request.branch;
    }
    let refNames: string[] | null = null;
    if (request.refNames !== undefined) {
        refNames = request.refNames;
    }
    const task: IAddTask = {
        taskId: request.taskId,
        taskType: "commits",
        source: COMMIT_PANE,
        data: {
            repoPath: request.repoPath,
            pageSize: request.pageSize,
            start,
            branch,
            refNames,
        },
        priority: "interactive",
    };
    window.ziggy.addTask(task);
}

//
// Turns the result of the commits task into its commits, or into why there are none.
//
export function commitsFromTaskResult(result: ITaskResult): Result<ICommit[], IReadCommitsError> {
    if (result.status === "failed") {
        return err({
            name: "TaskFailed",
            message: result.errorMessage ?? "The commits task failed without saying why. Graft's log may say more.",
        });
    }
    if (!isLogPageJson(result.outputs)) {
        return err({
            name: "UnexpectedOutput",
            message: "The commits task gave a result that is not a page of commits. Graft's backend and frontend may be from different builds, so build Graft again.",
        });
    }
    return ok(result.outputs.commits.map(commitFromJson));
}

//
// Turns a commit from the task's JSON into a commit, with its dates as Dates.
//
export function commitFromJson(json: ICommitJson): ICommit {
    return {
        hash: json.hash,
        parentHashes: json.parentHashes,
        refs: json.refs,
        authorName: json.authorName,
        authorEmail: json.authorEmail,
        authorDate: new Date(json.authorDate),
        committerName: json.committerName,
        committerEmail: json.committerEmail,
        committerDate: new Date(json.committerDate),
        title: json.title,
        description: json.description,
    };
}

//
// Whether the value is a page of commits as the commits task gives it.
//
export function isLogPageJson(value: unknown): value is ILogPageJson {
    if (typeof value !== "object") {
        return false;
    }
    if (value === null) {
        return false;
    }
    const commits: unknown = Reflect.get(value, "commits");
    if (!Array.isArray(commits)) {
        return false;
    }
    return commits.every(isCommitJson);
}

//
// Whether the value is a commit as the commits task gives it: every field there, of its type.
//
export function isCommitJson(value: unknown): value is ICommitJson {
    if (typeof value !== "object") {
        return false;
    }
    if (value === null) {
        return false;
    }
    const stringFields = ["hash", "authorName", "authorEmail", "authorDate", "committerName", "committerEmail", "committerDate", "title", "description"];
    if (!stringFields.every(field => typeof Reflect.get(value, field) === "string")) {
        return false;
    }
    if (!isStringList(Reflect.get(value, "parentHashes"))) {
        return false;
    }
    return isStringList(Reflect.get(value, "refs"));
}

//
// Whether the value is a list of strings.
//
export function isStringList(value: unknown): value is string[] {
    if (!Array.isArray(value)) {
        return false;
    }
    return value.every(item => typeof item === "string");
}
