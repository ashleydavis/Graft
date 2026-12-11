//
// Tests finding the root of the repo a folder is in from the frontend: the repo-root task queued
// through a fake window.ziggy, how its result is turned into the root or into why there is none,
// and how a folder is opened at its repo's root, or as itself with an error toast when the root
// cannot be found.
//

import type { ITaskCompletedEvent, ITaskResult } from "ziggy";
import { openRepoAtRoot, readRepoRoot, repoRootFromTaskResult } from "../../lib/repo-root";
import { makeFakeRepoRootZiggy, NOT_A_REPO_TEXT } from "../fake-repo-root-ziggy";
import { installFakeTaskZiggy, installFakeZiggy } from "../fake-ziggy";

//
// Makes the result of a repo-root task that succeeded with the outputs.
//
function succeededResult(outputs: ITaskResult["outputs"]): ITaskResult {
    return {
        taskId: "t1",
        status: "succeeded",
        outputs,
        type: "repo-root",
        inputs: null,
    };
}

describe("readRepoRoot", () => {
    test("queues the repo-root task under the repo details pane and resolves with the root when it ends", async () => {
        const ziggy = installFakeTaskZiggy();
        const reading = readRepoRoot({
            taskId: "t1",
            folderPath: "/repos/graft/frontend",
        });
        expect(ziggy.addTask).toHaveBeenCalledWith({
            taskId: "t1",
            taskType: "repo-root",
            source: "repo-details-pane",
            data: {
                folderPath: "/repos/graft/frontend",
            },
            priority: "interactive",
        });

        const callback: (event: ITaskCompletedEvent) => void = (ziggy.onTaskCompleted as jest.Mock).mock.calls[0][0];
        callback({
            taskId: "other",
            result: succeededResult({
                repoPath: "/repos/other",
            }),
        });
        expect(ziggy.removeTaskCompletedListener).not.toHaveBeenCalled();

        callback({
            taskId: "t1",
            result: succeededResult({
                repoPath: "/repos/graft",
            }),
        });
        expect(ziggy.removeTaskCompletedListener).toHaveBeenCalledWith(callback);
        await expect(reading).resolves.toEqual({
            ok: true,
            value: "/repos/graft",
        });
    });
});

describe("repoRootFromTaskResult", () => {
    test("gives the root the task found", () => {
        expect(repoRootFromTaskResult(succeededResult({
            repoPath: "/repos/graft",
        }))).toEqual({
            ok: true,
            value: "/repos/graft",
        });
    });

    test("gives git's error text when the task failed", () => {
        expect(repoRootFromTaskResult({
            taskId: "t1",
            status: "failed",
            errorMessage: NOT_A_REPO_TEXT,
            type: "repo-root",
            inputs: null,
        })).toEqual({
            ok: false,
            error: {
                name: "TaskFailed",
                message: NOT_A_REPO_TEXT,
            },
        });
    });

    test("gives a text of its own when the failed task has none", () => {
        expect(repoRootFromTaskResult({
            taskId: "t1",
            status: "failed",
            type: "repo-root",
            inputs: null,
        })).toEqual({
            ok: false,
            error: {
                name: "TaskFailed",
                message: "Finding the root of the repo the folder is in failed with no description of the error. Graft's log has the details.",
            },
        });
    });

    test.each([
        ["no outputs", undefined],
        ["null outputs", null],
        ["outputs that are text", "/repos/graft"],
        ["a root that is not text", {
            repoPath: 7,
        }],
        ["an empty root", {
            repoPath: "",
        }],
    ])("refuses a result with %s", (_description, outputs) => {
        expect(repoRootFromTaskResult(succeededResult(outputs))).toEqual({
            ok: false,
            error: {
                name: "UnexpectedOutput",
                message: "The repo-root task gave a result that is not a repo's root. Graft's backend and frontend may be from different builds, so build Graft again.",
            },
        });
    });
});

describe("openRepoAtRoot", () => {
    test("opens the root of the repo the folder is in", async () => {
        const ziggy = installFakeZiggy(makeFakeRepoRootZiggy(() => "/repos/graft"));
        const onOpen = jest.fn();
        const showError = jest.fn();
        await openRepoAtRoot("/repos/graft/frontend", onOpen, showError);
        expect(ziggy.addTask.mock.calls[0][0].data).toEqual({
            folderPath: "/repos/graft/frontend",
        });
        expect(onOpen).toHaveBeenCalledWith("/repos/graft");
        expect(showError).not.toHaveBeenCalled();
    });

    test("shows git's error text and opens the folder itself when the root cannot be found", async () => {
        installFakeZiggy(makeFakeRepoRootZiggy(() => undefined));
        const onOpen = jest.fn();
        const showError = jest.fn();
        await openRepoAtRoot("/home/user/notes", onOpen, showError);
        expect(showError).toHaveBeenCalledWith(NOT_A_REPO_TEXT);
        expect(onOpen).toHaveBeenCalledWith("/home/user/notes");
    });
});
