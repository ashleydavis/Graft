//
// A fake of the calls of window.ziggy that queue the repo-root task and report its end, which a
// test adds to the window.ziggy it installs. It ends each repo-root task the way the backend does,
// after the call that queued it returns, with the root the test gives for the folder or with git's
// error text when the test gives none, so a test checks which path the open repo gets. It keeps
// every other task the page queues in addTask's calls without ending it, so a test checks them.
//

import type { IAddTask, ITaskCompletedEvent, ITaskResult, IZiggyBridge } from "ziggy";

//
// The task calls of window.ziggy, which the fake makes, with addTask a Jest mock so a test reads
// the tasks queued.
//
export interface IFakeRepoRootZiggy extends Pick<IZiggyBridge, "onTaskCompleted" | "removeTaskCompletedListener"> {
    // Queues a task, which the fake ends with the result of the repo-root task.
    addTask: jest.Mock;
}

//
// The error text the fake's repo-root task fails with for a folder the test gives no root for, as
// the backend's text for a folder outside any repo.
//
export const NOT_A_REPO_TEXT = "Git could not find the repo the folder is in:\nfatal: not a git repository (or any of the parent directories): .git";

//
// Makes the result of the repo-root task for the folder: succeeded with the root repoRootOf gives,
// or failed with NOT_A_REPO_TEXT when it gives undefined.
//
export function repoRootTaskResult(task: IAddTask, repoRootOf: (folderPath: string) => string | undefined): ITaskResult {
    const data: unknown = task.data;
    expect(typeof data).toBe("object");
    const folderPath: unknown = Reflect.get(Object(data), "folderPath");
    expect(typeof folderPath).toBe("string");
    const root = repoRootOf(String(folderPath));
    if (root === undefined) {
        return {
            taskId: task.taskId,
            status: "failed",
            errorMessage: NOT_A_REPO_TEXT,
            type: task.taskType,
            inputs: task.data,
        };
    }
    return {
        taskId: task.taskId,
        status: "succeeded",
        outputs: {
            repoPath: root,
        },
        type: task.taskType,
        inputs: task.data,
    };
}

//
// Makes the fake, whose repo-root tasks end with the root repoRootOf gives for the folder, so a test
// can add it to another fake before it puts the result on window.ziggy.
//
export function makeFakeRepoRootZiggy(repoRootOf: (folderPath: string) => string | undefined): IFakeRepoRootZiggy {
    const listeners: ((event: ITaskCompletedEvent) => void)[] = [];
    return {
        addTask: jest.fn((task: IAddTask) => {
            if (task.taskType !== "repo-root") {
                return;
            }
            const result = repoRootTaskResult(task, repoRootOf);
            queueMicrotask(() => {
                for (const listener of [...listeners]) {
                    listener({
                        taskId: task.taskId,
                        result,
                    });
                }
            });
        }),
        onTaskCompleted(listener: (event: ITaskCompletedEvent) => void): void {
            listeners.push(listener);
        },
        removeTaskCompletedListener(listener: (event: ITaskCompletedEvent) => void): void {
            listeners.splice(listeners.indexOf(listener), 1);
        },
    };
}
