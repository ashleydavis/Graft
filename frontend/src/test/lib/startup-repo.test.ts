//
// Tests the startup repo in the frontend: the arguments a new window is started with to open a
// repo, and reading the repo this window was started on through a fake window.ziggy.
//

import { OPEN_REPO_OPTION, readStartupRepo, startupRepoArguments } from "../../lib/startup-repo";
import { installFakeZiggy } from "../fake-ziggy";

describe("startupRepoArguments", () => {
    test("names the repo after the option the backend reads", () => {
        expect(OPEN_REPO_OPTION).toBe("--open-repo");
        expect(startupRepoArguments("/repos/graft")).toEqual(["--open-repo", "/repos/graft"]);
    });
});

describe("readStartupRepo", () => {
    test("sends the startup-repo message to the backend and returns the repo's path", async () => {
        const invoke = jest.fn().mockResolvedValue("/repos/graft");
        installFakeZiggy({
            invoke,
        });
        await expect(readStartupRepo()).resolves.toBe("/repos/graft");
        expect(invoke).toHaveBeenCalledWith("startup-repo", null);
    });

    test.each([null, ""])("returns undefined when the backend returns %p", async reply => {
        installFakeZiggy({
            invoke: jest.fn().mockResolvedValue(reply),
        });
        await expect(readStartupRepo()).resolves.toBeUndefined();
    });

    test("rejects when the startup-repo message fails", async () => {
        installFakeZiggy({
            invoke: jest.fn().mockRejectedValue(new Error("NoBackend")),
        });
        await expect(readStartupRepo()).rejects.toThrow("NoBackend");
    });
});
