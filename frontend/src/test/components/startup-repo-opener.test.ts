//
// Tests opening the repo a new window was started on, through the layout that draws the opener: a
// window started on a repo shows the repo explorer page with that repo open, a window started on
// none stays on its page with no repo open and a failed startup-repo message shows why in an error
// toast.
//

import { screen, waitFor } from "@testing-library/react";
import { elementWithDataId, renderAppLayoutWithZiggy } from "../render-app-layout";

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
