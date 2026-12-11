//
// Tests opening the repo a new window was started on, through the layout that draws the opener: a
// window started on a repo shows the repo explorer page with that repo open, at the root of the
// repo the path is in, or at the path itself with an error toast when the root cannot be found, a
// window started on none stays on its page with no repo open and a failed startup-repo message
// shows why in an error toast.
//

import { screen, waitFor } from "@testing-library/react";
import { makeFakeActionZiggy } from "../fake-action-ziggy";
import { makeFakeRepoRootZiggy, NOT_A_REPO_TEXT } from "../fake-repo-root-ziggy";
import { makeFakeThemeZiggy } from "../fake-theme-ziggy";
import { elementWithDataId, renderAppLayoutWithZiggy, renderFakedAppLayout } from "../render-app-layout";

//
// Makes the backend's reply to each message: the startup repo for startup-repo.
//
function replies(startupRepo: Promise<string | null>): jest.Mock {
    return jest.fn((name: string) => {
        if (name === "startup-repo") {
            return startupRepo;
        }
        return Promise.resolve(null);
    });
}

describe("StartupRepoOpener", () => {
    test("opens the repo the window was started on and shows the repo explorer page", async () => {
        const invoke = replies(Promise.resolve("/repos/started"));
        const [container] = await renderAppLayoutWithZiggy(undefined, invoke);
        await screen.findByText("The repo explorer page");
        expect(invoke).toHaveBeenCalledWith("startup-repo", null);
        expect(elementWithDataId(container, "breadcrumb-repo")?.textContent).toBe("started");
    });

    test("opens the root of the repo the path it was started on is in", async () => {
        const rendered = await renderFakedAppLayout({
            ...makeFakeThemeZiggy({
                systemTheme: "light",
            }),
            ...makeFakeActionZiggy([]),
            ...makeFakeRepoRootZiggy(() => "/repos/graft"),
            invoke: replies(Promise.resolve("/repos/graft/frontend")),
        }, undefined);
        await screen.findByText("The repo explorer page");
        expect(elementWithDataId(rendered.container, "breadcrumb-repo")?.getAttribute("aria-label")).toBe("/repos/graft");
    });

    test("opens the path itself and shows git's error text in an error toast when the root cannot be found", async () => {
        const rendered = await renderFakedAppLayout({
            ...makeFakeThemeZiggy({
                systemTheme: "light",
            }),
            ...makeFakeActionZiggy([]),
            ...makeFakeRepoRootZiggy(() => undefined),
            invoke: replies(Promise.resolve("/home/user/notes")),
        }, undefined);
        await screen.findByText("The repo explorer page");
        expect(elementWithDataId(rendered.container, "breadcrumb-repo")?.getAttribute("aria-label")).toBe("/home/user/notes");
        expect((await screen.findByText(/Git could not find the repo the folder is in/)).textContent).toBe(NOT_A_REPO_TEXT);
    });

    test("stays on its page with no repo open when the window was started on none", async () => {
        const invoke = replies(Promise.resolve(null));
        const [container] = await renderAppLayoutWithZiggy(undefined, invoke);
        await waitFor(() => expect(invoke).toHaveBeenCalledWith("startup-repo", null));
        expect(screen.getByText("The page")).not.toBeNull();
        expect(elementWithDataId(container, "breadcrumb-repo")).toBeUndefined();
    });

    test("shows why in an error toast when the startup-repo message fails",async () => {
        const invoke = replies(Promise.reject(new Error("NoBackend")));
        await renderAppLayoutWithZiggy(undefined, invoke);
        expect((await screen.findByText(/could not read which repo this window opens/)).textContent).toBe("Graft could not read which repo this window opens: Error: NoBackend. Open the repo from the repo explorer's directory browser.");
    });
});
