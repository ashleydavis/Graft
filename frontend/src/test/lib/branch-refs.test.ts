//
// Tests reading the full ref names of a repo's branches in the frontend: the branch refs task
// queued through a fake window.ziggy made of Jest mocks under the commit pane, and how the task's
// result is checked and turned into the ref names, including every way it can fail.
//

import type { ITaskCompletedEvent, ITaskResult } from "ziggy";
import { branchRefsFromTaskResult, readBranchRefs } from "../../lib/branch-refs";
import { installFakeTaskZiggy } from "../fake-ziggy";

//
// Makes the result of a branch refs task that succeeded with the outputs.
//
function succeededResult(outputs: ITaskResult["outputs"]): ITaskResult {
    return {
        taskId: "t1",
        status: "succeeded",
        outputs,
        type: "branch-refs",
        inputs: null,
    };
}

describe("readBranchRefs", () => {
    test("queues the branch refs task as interactive under the commit pane and gives the ref names when it ends", () => {
        const ziggy = installFakeTaskZiggy();
        const onRead = jest.fn();
        readBranchRefs({
            taskId: "t1",
            repoPath: "/repo",
        }, onRead);
        expect(ziggy.addTask).toHaveBeenCalledWith({
            taskId: "t1",
            taskType: "branch-refs",
            source: "commit-pane",
            data: {
                repoPath: "/repo",
            },
            priority: "interactive",
        });

        const callback: (event: ITaskCompletedEvent) => void = (ziggy.onTaskCompleted as jest.Mock).mock.calls[0][0];
        callback({
            taskId: "other",
            result: succeededResult(null),
        });
        expect(onRead).not.toHaveBeenCalled();
        expect(ziggy.removeTaskCompletedListener).not.toHaveBeenCalled();

        callback({
            taskId: "t1",
            result: succeededResult({
                refNames: ["refs/heads/main", "refs/remotes/origin/main"],
            }),
        });
        expect(ziggy.removeTaskCompletedListener).toHaveBeenCalledWith(callback);
        expect(onRead).toHaveBeenCalledWith({
            ok: true,
            value: ["refs/heads/main", "refs/remotes/origin/main"],
        });
    });
});

describe("branchRefsFromTaskResult", () => {
    test("gives the task's error message when it failed", () => {
        expect(branchRefsFromTaskResult({
            taskId: "t1",
            status: "failed",
            errorMessage: "Running git for-each-ref failed.",
            type: "branch-refs",
            inputs: null,
        })).toEqual({
            ok: false,
            error: {
                name: "TaskFailed",
                message: "Running git for-each-ref failed.",
            },
        });
    });

    test("names Graft's log when the failed task gave no message", () => {
        const result = branchRefsFromTaskResult({
            taskId: "t1",
            status: "failed",
            type: "branch-refs",
            inputs: null,
        });
        expect(result).toEqual({
            ok: false,
            error: {
                name: "TaskFailed",
                message: "The branch refs task failed with no description of the error. Graft's log has the details.",
            },
        });
    });

    test("refuses outputs that are not the ref names", () => {
        const unexpected = {
            ok: false,
            error: {
                name: "UnexpectedOutput",
                message: "The branch refs task gave a result that is not the repo's branches. Graft's backend and frontend may be from different builds, so build Graft again.",
            },
        };
        expect(branchRefsFromTaskResult(succeededResult(null))).toEqual(unexpected);
        expect(branchRefsFromTaskResult(succeededResult("refs/heads/main"))).toEqual(unexpected);
        expect(branchRefsFromTaskResult(succeededResult({
            refNames: [1],
        }))).toEqual(unexpected);
        expect(branchRefsFromTaskResult(succeededResult({}))).toEqual(unexpected);
    });

    test("gives an empty list for a repo with no branches", () => {
        expect(branchRefsFromTaskResult(succeededResult({
            refNames: [],
        }))).toEqual({
            ok: true,
            value: [],
        });
    });
});
