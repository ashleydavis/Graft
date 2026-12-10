//
// Reads the directories on the computer for the directory browser: queues the backend's list
// directory task, which lists the directories inside one directory, and turns its result into the
// listing.
//

import type { ITaskCompletedEvent, ITaskResult } from "ziggy";
import { DIRECTORY_BROWSER_PANE } from "./panes";
import { err, ok, Result } from "./result";

//
// One directory inside a listed directory.
//
export interface IListedDirectory {
    // The directory's name.
    name: string;

    // The directory's full path.
    path: string;

    // Whether the directory holds a .git directory or file, which makes it a Git repo.
    isRepo: boolean;
}

//
// The directories inside one directory.
//
export interface IDirectoryListing {
    // The full path of the directory listed.
    path: string;

    // The full path of the directory that holds it, or undefined for the root of the file system.
    parentPath: string | undefined;

    // The directories inside it.
    directories: IListedDirectory[];
}

//
// Why a directory could not be listed.
//
export interface IListDirectoryError {
    // TaskFailed when the task failed, UnexpectedOutput when its result was not a listing.
    name: "TaskFailed" | "UnexpectedOutput";

    // What went wrong and what to do, ready to show the user.
    message: string;
}

//
// Which directory to list and the id to queue the list directory task under.
//
export interface IListDirectoryRequest {
    // The id of the task, which its task-completed event carries.
    taskId: string;

    // The full path of the directory to list, or undefined for the user's home directory.
    path: string | undefined;

    // Whether the home directory is listed in place of a directory that does not exist, as when
    // the browser starts in the directory browsed to last and it has gone.
    listsHomeWhenMissing: boolean;
}

//
// Lists the directories inside the directory the request names, in a task queued as interactive
// because the user is waiting on it, and calls onRead with the listing or with why it could not be
// read once the task ends.
//
export function listDirectory(request: IListDirectoryRequest, onRead: (result: Result<IDirectoryListing, IListDirectoryError>) => void): void {
    function onTaskCompleted(event: ITaskCompletedEvent): void {
        if (event.taskId !== request.taskId) {
            return;
        }
        window.ziggy.removeTaskCompletedListener(onTaskCompleted);
        onRead(listingFromTaskResult(event.result));
    }

    window.ziggy.onTaskCompleted(onTaskCompleted);
    window.ziggy.addTask({
        taskId: request.taskId,
        taskType: "list-directory",
        source: DIRECTORY_BROWSER_PANE,
        data: {
            path: request.path ?? null,
            listsHomeWhenMissing: request.listsHomeWhenMissing,
        },
        priority: "interactive",
    });
}

//
// The error for a result that is not the listing the task gives. It is the same for every part of
// the result that fails the check, so listingFromTaskResult returns this one value.
//
export const unexpectedListingError: IListDirectoryError = {
    name: "UnexpectedOutput",
    message: "The list directory task gave a result that is not a directory listing, so the directory could not be shown. Graft's log may hold more details.",
};

//
// Turns the result of the list directory task into the listing, or into why there is none. The
// backend leaves out a null field, so a listing of the root of the file system has no parentPath.
//
export function listingFromTaskResult(result: ITaskResult): Result<IDirectoryListing, IListDirectoryError> {
    if (result.status === "failed") {
        return err({
            name: "TaskFailed",
            message: result.errorMessage ?? "The list directory task failed and gave no reason. Graft's log may hold more details.",
        });
    }
    const outputs: unknown = result.outputs;
    if (typeof outputs !== "object") {
        return err(unexpectedListingError);
    }
    if (outputs === null) {
        return err(unexpectedListingError);
    }
    const path: unknown = Reflect.get(outputs, "path");
    const parentPath: unknown = Reflect.get(outputs, "parentPath");
    const directories: unknown = Reflect.get(outputs, "directories");
    if (typeof path !== "string") {
        return err(unexpectedListingError);
    }
    if (parentPath !== undefined) {
        if (typeof parentPath !== "string") {
            return err(unexpectedListingError);
        }
    }
    if (!Array.isArray(directories)) {
        return err(unexpectedListingError);
    }
    const listed: IListedDirectory[] = [];
    for (const directory of directories) {
        if (!isListedDirectory(directory)) {
            return err(unexpectedListingError);
        }
        listed.push({
            name: directory.name,
            path: directory.path,
            isRepo: directory.isRepo,
        });
    }
    return ok({
        path,
        parentPath,
        directories: listed,
    });
}

//
// Returns true when the value is one directory of a listing, as the task gives it.
//
export function isListedDirectory(value: unknown): value is IListedDirectory {
    if (typeof value !== "object") {
        return false;
    }
    if (value === null) {
        return false;
    }
    if (typeof Reflect.get(value, "name") !== "string") {
        return false;
    }
    if (typeof Reflect.get(value, "path") !== "string") {
        return false;
    }
    return typeof Reflect.get(value, "isRepo") === "boolean";
}

