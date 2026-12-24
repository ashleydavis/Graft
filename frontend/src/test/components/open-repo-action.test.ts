//
// Tests the open-repo action's hook through the layout that calls it: its handler opens the folder
// picked on the repo explorer page, in place of the repo open before, opens the root of the repo a
// folder inside it is in, opens the folder itself with an error toast when the root cannot be
// found, opens nothing when the picker is cancelled and is removed with the layout.
//

import { act, cleanup, screen } from "@testing-library/react";
import { makeFakeActionZiggy } from "../fake-action-ziggy";
import { IFakeRepoRootZiggy, makeFakeRepoRootZiggy, NOT_A_REPO_TEXT } from "../fake-repo-root-ziggy";
import { makeFakeThemeZiggy } from "../fake-theme-ziggy";
import { elementWithDataId, renderAppLayoutWithZiggy, renderFakedAppLayout } from "../render-app-layout";
import { installFakePerformance, leaveTestMode } from "../fake-performance";

//
// Renders the layout with no repo open, a window started on no repo, a folder picker that returns
// the folder and a repo-root task that finds the root repoRootOf gives, runs the open-repo action
// and returns the container and the repo-root fake.
//
async function runOpenRepo(folderPath: string, repoRootOf: (folderPath: string) => string | undefined): Promise<[HTMLElement, IFakeRepoRootZiggy]> {
    const actions = makeFakeActionZiggy([]);
    const repoRoot = makeFakeRepoRootZiggy(repoRootOf);
    const invoke: jest.Mock = jest.fn((name: string) => {
        if (name === "pick-repo-folder") {
            return Promise.resolve(folderPath);
        }
        return Promise.resolve(null);
    });
    const rendered = await renderFakedAppLayout({
        ...makeFakeThemeZiggy({
            systemTheme: "light",
        }),
        ...actions,
        ...repoRoot,
        invoke,
    }, undefined);
    await act(async () => {
        await actions.runRegisteredAction("open-repo");
    });
    return [rendered.container, repoRoot];
}

describe("useOpenRepoAction", () => {
    test("opens the folder picked on the repo explorer page, with the trail and Repo explorer link following", async () => {
        const invoke = jest.fn().mockResolvedValue("/repos/picked");
        const [container, ziggy] = await renderAppLayoutWithZiggy(undefined, invoke);
        await act(async () => {
            await ziggy.runRegisteredAction("open-repo");
        });
        expect(invoke).toHaveBeenCalledWith("pick-repo-folder", null);
        await screen.findByText("The repo explorer page");
        expect(elementWithDataId(container, "breadcrumb-repo")?.textContent).toBe("picked");
        expect(elementWithDataId(container, "breadcrumb-repo")?.getAttribute("aria-label")).toBe("/repos/picked");
        expect(elementWithDataId(container, "breadcrumb-page")?.textContent).toBe("Repo explorer");
        expect(elementWithDataId(container, "left-sidebar-repo-explorer-link")).not.toBeUndefined();
    });

    test("opens the folder picked in place of the repo open before", async () => {
        const [container, ziggy] = await renderAppLayoutWithZiggy("/repos/graft", jest.fn().mockResolvedValue("/repos/other"));
        await act(async () => {
            await ziggy.runRegisteredAction("open-repo");
        });
        await screen.findByText("The repo explorer page");
        expect(elementWithDataId(container, "breadcrumb-repo")?.textContent).toBe("other");
    });

    test("opens the root of the repo a folder inside it is in", async () => {
        const [container, repoRoot] = await runOpenRepo("/repos/graft/frontend", () => "/repos/graft");
        expect(repoRoot.addTask.mock.calls[0][0].data).toEqual({
            folderPath: "/repos/graft/frontend",
        });
        await screen.findByText("The repo explorer page");
        expect(elementWithDataId(container, "breadcrumb-repo")?.textContent).toBe("graft");
        expect(elementWithDataId(container, "breadcrumb-repo")?.getAttribute("aria-label")).toBe("/repos/graft");
    });

    test("opens the folder itself and shows git's error text in an error toast when the root cannot be found", async () => {
        const [container] = await runOpenRepo("/home/user/notes", () => undefined);
        await screen.findByText("The repo explorer page");
        expect(elementWithDataId(container, "breadcrumb-repo")?.getAttribute("aria-label")).toBe("/home/user/notes");
        expect((await screen.findByText(/Git could not find the repo the folder is in/)).textContent).toBe(NOT_A_REPO_TEXT);
    });

    test("opens nothing and stays on the page when the picker is cancelled", async () => {
        const [container, ziggy] = await renderAppLayoutWithZiggy(undefined, jest.fn().mockResolvedValue(null));
        await act(async () => {
            await ziggy.runRegisteredAction("open-repo");
        });
        expect(screen.getByText("The page").getAttribute("data-id")).toBe("mock-page");
        expect(elementWithDataId(container, "breadcrumb-repo")).toBeUndefined();
    });

    test("removes the action's handler when the layout goes", async () => {
        const [, ziggy] = await renderAppLayoutWithZiggy(undefined);
        expect(ziggy.hasRegisteredAction("open-repo")).toBe(true);
        cleanup();
        expect(ziggy.hasRegisteredAction("open-repo")).toBe(false);
    });
});

describe("open-repo action performance marks", () => {
    afterEach(() => {
        leaveTestMode();
    });

    test("records open-repo:action-clicked when the action runs, in test mode", async () => {
        const fake = installFakePerformance(true);
        const invoke = jest.fn().mockResolvedValue("/repos/picked");
        const [, ziggy] = await renderAppLayoutWithZiggy(undefined, invoke);
        expect(fake.marks.map(mark => mark.name)).not.toContain("open-repo:action-clicked");
        await act(async () => {
            await ziggy.runRegisteredAction("open-repo");
        });
        expect(fake.marks.map(mark => mark.name)).toContain("open-repo:action-clicked");
    });
});
