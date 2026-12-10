//
// Tests reading the directories for the directory browser in the frontend: the list directory task
// queued through a fake window.ziggy made of Jest mocks and how its result is checked and turned
// into the listing, including every way it can fail.
//

import type { ITaskCompletedEvent, ITaskResult } from "ziggy";
import { isListedDirectory, listDirectory, listingFromTaskResult, unexpectedListingError } from "../../lib/directories";
import { FakeTaskZiggy, installFakeTaskZiggy } from "../fake-ziggy";

//
// Makes the result of a task that succeeded with the outputs.
//
function succeededResult(outputs: ITaskResult["outputs"]): ITaskResult {
    return {
        taskId: "t1",
        status: "succeeded",
        outputs,
        type: "list-directory",
        inputs: null,
    };
}

//
// Makes the result of a task that failed with the message, or with none.
//
function failedResult(errorMessage: string | undefined): ITaskResult {
    return {
        taskId: "t1",
        status: "failed",
        outputs: null,
        type: "list-directory",
        inputs: null,
        errorMessage,
    };
}

//
// Returns the callback listDirectory registered with window.ziggy, so a test can end the task.
//
function registeredCallback(ziggy: FakeTaskZiggy): (event: ITaskCompletedEvent) => void {
    const onTaskCompleted = ziggy.onTaskCompleted as jest.Mock;
    expect(onTaskCompleted).toHaveBeenCalledTimes(1);
    return onTaskCompleted.mock.calls[0][0];
}

//
// A listing of /home/user as the task gives it.
//
const homeListing = {
    path: "/home/user",
    parentPath: "/home",
    directories: [
        {
            name: "graft",
            path: "/home/user/graft",
            isRepo: true,
        },
        {
            name: "notes",
            path: "/home/user/notes",
            isRepo: false,
        },
    ],
};

describe("listDirectory", () => {
    test("queues the list directory task as interactive with the path and calls onRead with the listing once it ends", () => {
        const ziggy = installFakeTaskZiggy();
        const onRead = jest.fn();
        listDirectory({
            taskId: "list-1",
            path: "/home/user",
            listsHomeWhenMissing: true,
        }, onRead);
        expect(ziggy.addTask).toHaveBeenCalledWith({
            taskId: "list-1",
            taskType: "list-directory",
            source: "directory-browser-pane",
            data: {
                path: "/home/user",
                listsHomeWhenMissing: true,
            },
            priority: "interactive",
        });
        const callback = registeredCallback(ziggy);
        callback({
            taskId: "another-task",
            result: succeededResult(homeListing),
        });
        expect(onRead).not.toHaveBeenCalled();
        callback({
            taskId: "list-1",
            result: succeededResult(homeListing),
        });
        expect(onRead).toHaveBeenCalledWith({
            ok: true,
            value: homeListing,
        });
        expect(ziggy.removeTaskCompletedListener).toHaveBeenCalledWith(callback);
    });

    test("sends null for the home directory", () => {
        const ziggy = installFakeTaskZiggy();
        listDirectory({
            taskId: "list-2",
            path: undefined,
            listsHomeWhenMissing: false,
        }, jest.fn());
        expect((ziggy.addTask as jest.Mock).mock.calls[0][0].data).toEqual({
            path: null,
            listsHomeWhenMissing: false,
        });
    });
});

describe("listingFromTaskResult", () => {
    test("turns the task's outputs into the listing", () => {
        expect(listingFromTaskResult(succeededResult(homeListing))).toEqual({
            ok: true,
            value: homeListing,
        });
    });

    test("gives the root of the file system, whose result has no parentPath, no parent", () => {
        expect(listingFromTaskResult(succeededResult({
            path: "/",
            directories: [],
        }))).toEqual({
            ok: true,
            value: {
                path: "/",
                parentPath: undefined,
                directories: [],
            },
        });
    });

    test("gives the task's own message when it failed", () => {
        expect(listingFromTaskResult(failedResult("Graft could not read the directory /locked because Graft has no permission to read it."))).toEqual({
            ok: false,
            error: {
                name: "TaskFailed",
                message: "Graft could not read the directory /locked because Graft has no permission to read it.",
            },
        });
    });

    test("names the task when it failed with no message", () => {
        expect(listingFromTaskResult(failedResult(undefined))).toEqual({
            ok: false,
            error: {
                name: "TaskFailed",
                message: "The list directory task failed and gave no reason. Graft's log may hold more details.",
            },
        });
    });

    test.each([
        ["outputs that are not an object", "listing"],
        ["null outputs", null],
        ["no path", {
            directories: [],
        }],
        ["a parentPath that is not text", {
            path: "/a",
            parentPath: 7,
            directories: [],
        }],
        ["no list of directories", {
            path: "/a",
        }],
        ["a directory that is not one", {
            path: "/a",
            directories: [{
                name: "b",
            }],
        }],
    ])("refuses a result with %s", (_case, outputs) => {
        expect(listingFromTaskResult(succeededResult(outputs))).toEqual({
            ok: false,
            error: unexpectedListingError,
        });
    });
});

describe("isListedDirectory", () => {
    test("takes a directory with its name, path and whether it is a repo", () => {
        expect(isListedDirectory(homeListing.directories[0])).toBe(true);
    });

    test.each([
        ["text", "graft"],
        ["null", null],
        ["no name", {
            path: "/a",
            isRepo: false,
        }],
        ["no path", {
            name: "a",
            isRepo: false,
        }],
        ["no isRepo", {
            name: "a",
            path: "/a",
        }],
    ])("refuses %s", (_case, value) => {
        expect(isListedDirectory(value)).toBe(false);
    });
});
