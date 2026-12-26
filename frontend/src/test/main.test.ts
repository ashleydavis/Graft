//
// Tests how the frontend starts: loading main.tsx draws the app into the test's document, where the
// router opens on the welcome page in the layout's main content area with no repo open. The welcome
// page's Open repo button runs the open-repo action, which opens a repo on the repo explorer page.
// The open-repo action opens another repo in its place and the links then change between the About
// page and the repo explorer page. The Help page is on the router, with the trail following each
// page and its drop-down opening the About page again. The left sidebar's Welcome link opens the
// welcome page from the Help page before its About link opens the About page again. The smoke
// tests' commands are performed only in test mode, and the run-task command sends its result once
// its task ends. The splash screen covers the page until the native app reports the page is in
// sight, and in test mode the splash's marks are recorded for the performance tests. Each test
// puts a fake made of Jest mocks on window.ziggy, where the frontend reaches the backend.
//

import { act, screen, waitFor } from "@testing-library/react";
import { installedZiggy } from "./install-app-window";
import { ITestCommand } from "../lib/test-commands";
import { createAppRouter, listenForTestCommands, showSplashScreen } from "../main";
import { WELCOME_OPEN_REPO_BUTTON_DATA_ID } from "../pages/welcome";
import { takeBackendTimings } from "../lib/backend-timings";
import { installFakePerformance, leaveTestMode } from "./fake-performance";
import { makeFakeRepoRootZiggy } from "./fake-repo-root-ziggy";
import { installFakeZiggy } from "./fake-ziggy";
import type { ITaskResult, ITestCommandEvent, IZiggyBridge } from "ziggy";

//
// The router scrolls the window to the top when it shows a page. jsdom reports window.scrollTo as
// an error, so the tests replace it with a function that returns at once.
//
jest.spyOn(window, "scrollTo").mockImplementation(() => {
});

//
// The repo explorer page scrolls the commit pane into view when the Commits link opens it. jsdom
// leaves scrollIntoView undefined, because it lays nothing out, so the tests give elements a mock.
//
Element.prototype.scrollIntoView = jest.fn();

//
// The element with the data-id. The page links are found by data-id, because the left sidebar
// links to the same pages with the same names.
//
function elementWithDataId(dataId: string): HTMLElement | undefined {
    const element = document.querySelector<HTMLElement>(`[data-id="${dataId}"]`) ?? undefined;
    expect(element).not.toBeUndefined();
    return element;
}

//
// The calls of window.ziggy listenForTestCommands makes.
//
type TestCommandZiggy = Pick<IZiggyBridge, "onTestCommand" | "sendTestResult" | "testUiReady" | "onEvent">;

//
// The calls of window.ziggy showSplashScreen makes.
//
type SplashZiggy = Pick<IZiggyBridge, "onEvent" | "frontendReady" | "splashFading">;

//
// Puts a fake on window.ziggy whose sendTestResult settles the way the test asks, and returns it.
//
function installTestCommandZiggy(sendTestResult: jest.Mock): TestCommandZiggy {
    return installFakeZiggy({
        onTestCommand: jest.fn(),
        sendTestResult,
        testUiReady: jest.fn(),
        onEvent: jest.fn(),
    });
}

//
// Puts a fake on window.ziggy for the splash screen, and returns it.
//
function installSplashZiggy(): SplashZiggy {
    return installFakeZiggy({
        onEvent: jest.fn(),
        frontendReady: jest.fn(),
        splashFading: jest.fn(),
    });
}

//
// The callback listenForTestCommands registered with window.ziggy.
//
function registeredCallback(ziggy: TestCommandZiggy): (event: ITestCommandEvent<ITestCommand>) => void {
    const onTestCommand = ziggy.onTestCommand as jest.Mock;
    expect(onTestCommand).toHaveBeenCalledTimes(1);
    return onTestCommand.mock.calls[0][0];
}

describe("main", () => {
    test("the app opens on the welcome page, in the layout's main content area", async () => {
        const heading = await screen.findByText("Graft", {
            selector: "h1",
        });
        expect(heading.getAttribute("data-id")).toBe("welcome-heading");
        expect(elementWithDataId("main-content")?.contains(elementWithDataId("welcome-page") ?? null)).toBe(true);
        expect(elementWithDataId("main-content")?.contains(heading)).toBe(true);
        expect(elementWithDataId("app-layout")?.contains(elementWithDataId("main-content") ?? null)).toBe(true);
    });

    test("the app starts with no repo open: the trail is Welcome alone and the left sidebar has the Repo explorer link", async () => {
        await screen.findByText("Graft", {
            selector: "h1",
        });
        expect(document.querySelector("[data-id=\"left-sidebar-repo-explorer-link\"]")).not.toBeNull();
        expect(document.querySelector("[data-id=\"breadcrumb-repo\"]")).toBeNull();
        expect(elementWithDataId("breadcrumb-page")?.textContent).toBe("Welcome");
    });

    test("the welcome page's Open repo button runs the open-repo action, which opens the folder picked on the repo explorer page", async () => {
        await screen.findByText("Graft", {
            selector: "h1",
        });
        const ziggy = {
            runAction: jest.fn((name: string) => installedZiggy.runRegisteredAction(name)),
            invoke: jest.fn().mockResolvedValue("/repos/welcome"),
            ...makeFakeRepoRootZiggy(folderPath => folderPath),
            getState: jest.fn().mockResolvedValue(undefined),
            setState: jest.fn().mockResolvedValue(undefined),
        };
        Object.defineProperty(window, "ziggy", {
            value: ziggy,
            configurable: true,
        });
        await act(async () => {
            elementWithDataId("welcome-open-repo-button")?.click();
        });
        expect(ziggy.runAction).toHaveBeenCalledWith("open-repo");
        expect(ziggy.invoke).toHaveBeenCalledWith("pick-repo-folder", null);
        expect((await screen.findByText("/repos/welcome")).closest("[data-id=\"repo-details-path\"]")).not.toBeNull();
        expect(document.querySelector("[data-id=\"welcome-page\"]")).toBeNull();
        act(() => {
            elementWithDataId("repo-details-commits")?.click();
        });
        await waitFor(() => {
            expect(elementWithDataId("commits-placeholder")?.getAttribute("aria-hidden")).toBe("true");
        });
        expect(ziggy.addTask).toHaveBeenCalledWith(expect.objectContaining({
            taskType: "commits",
            data: {
                repoPath: "/repos/welcome",
                pageSize: 50,
                start: null,
                refNames: null,
            },
        }));
        expect(elementWithDataId("breadcrumb-repo")?.textContent).toBe("welcome");
    });

    test("the open-repo action opens the folder picked on the repo explorer page, and the links change back to the About page and on again", async () => {
        expect(installedZiggy.hasRegisteredAction("open-repo")).toBe(true);
        const ziggy = {
            invoke: jest.fn().mockResolvedValue("/repos/graft"),
            ...makeFakeRepoRootZiggy(folderPath => folderPath),
            getState: jest.fn().mockResolvedValue(undefined),
            setState: jest.fn().mockResolvedValue(undefined),
        };
        Object.defineProperty(window, "ziggy", {
            value: ziggy,
            configurable: true,
        });
        await act(async () => {
            await installedZiggy.runRegisteredAction("open-repo");
        });
        expect(ziggy.invoke).toHaveBeenCalledWith("pick-repo-folder", null);
        expect((await screen.findByText("/repos/graft")).closest("[data-id=\"repo-details-path\"]")).not.toBeNull();
        expect(elementWithDataId("main-content")?.contains(elementWithDataId("repo-explorer-page") ?? null)).toBe(true);
        act(() => {
            elementWithDataId("repo-details-commits")?.click();
        });
        await waitFor(() => {
            expect(elementWithDataId("commits-placeholder")?.getAttribute("aria-hidden")).toBe("true");
        });
        expect(ziggy.addTask).toHaveBeenCalledWith(expect.objectContaining({
            taskType: "commits",
            data: {
                repoPath: "/repos/graft",
                pageSize: 50,
                start: null,
                refNames: null,
            },
        }));
        expect(elementWithDataId("breadcrumb-repo")?.textContent).toBe("graft");
        expect(elementWithDataId("breadcrumb-repo")?.getAttribute("aria-label")).toBe("/repos/graft");
        act(() => {
            elementWithDataId("left-sidebar-about-link")?.click();
        });
        expect((await screen.findByText("About Graft")).getAttribute("data-id")).toBe("about-heading");
        expect(elementWithDataId("breadcrumb-repo")?.textContent).toBe("graft");
        act(() => {
            elementWithDataId("left-sidebar-repo-explorer-link")?.click();
        });
        expect((await screen.findByText("/repos/graft")).closest("[data-id=\"repo-details-path\"]")).not.toBeNull();
        expect(elementWithDataId("breadcrumb-page")?.textContent).toBe("Repo explorer");
        act(() => {
            elementWithDataId("left-sidebar-about-link")?.click();
        });
        expect((await screen.findByText("About Graft")).getAttribute("data-id")).toBe("about-heading");
    });

    test("the Help page is on the router, the trail names each page and the Welcome link opens the welcome page with no repo step", async () => {
        await screen.findByText("About Graft");
        expect(elementWithDataId("breadcrumb-page")?.textContent).toBe("About");
        act(() => {
            elementWithDataId("left-sidebar-help-link")?.click();
        });
        expect((await screen.findByText("Help", {
            selector: "h1",
        })).getAttribute("data-id")).toBe("help-heading");
        expect(elementWithDataId("main-content")?.contains(elementWithDataId("help-page") ?? null)).toBe(true);
        expect(elementWithDataId("breadcrumb-page")?.textContent).toBe("Help");
        act(() => {
            elementWithDataId("breadcrumb-page")?.click();
        });
        act(() => {
            elementWithDataId("breadcrumb-option-about")?.click();
        });
        expect((await screen.findByText("About Graft")).getAttribute("data-id")).toBe("about-heading");
        expect(elementWithDataId("breadcrumb-page")?.textContent).toBe("About");
        act(() => {
            elementWithDataId("left-sidebar-help-link")?.click();
        });
        await screen.findByText("Help", {
            selector: "h1",
        });
        act(() => {
            elementWithDataId("left-sidebar-welcome-link")?.click();
        });
        expect((await screen.findByText("Graft", {
            selector: "h1",
        })).getAttribute("data-id")).toBe("welcome-heading");
        expect(elementWithDataId("breadcrumb-page")?.textContent).toBe("Welcome");
        expect(document.querySelector("[data-id=\"breadcrumb-repo\"]")).toBeNull();
        act(() => {
            elementWithDataId("left-sidebar-about-link")?.click();
        });
        expect((await screen.findByText("About Graft")).getAttribute("data-id")).toBe("about-heading");
        expect(elementWithDataId("breadcrumb-repo")?.textContent).toBe("graft");
    });
});

describe("createAppRouter", () => {
    test("starts at the welcome page's path", () => {
        expect(createAppRouter().state.location.pathname).toBe("/");
    });

    test("has no Tree view route", () => {
        expect(createAppRouter().routesByPath).not.toHaveProperty("/tree-view");
    });
});

describe("listenForTestCommands", () => {
    test("does nothing outside test mode", () => {
        const ziggy = installTestCommandZiggy(jest.fn());
        listenForTestCommands("", document);
        listenForTestCommands("?testMode=0", document);
        expect(ziggy.onTestCommand).not.toHaveBeenCalled();
        expect(ziggy.testUiReady).not.toHaveBeenCalled();
        expect(ziggy.onEvent).not.toHaveBeenCalled();
    });

    test("in test mode, keeps the backend timings the backend sends as app events and ignores its other events", () => {
        //
        // The backend timings are kept in a module variable, so the test starts with none.
        //
        takeBackendTimings();
        const ziggy = installTestCommandZiggy(jest.fn().mockResolvedValue(undefined));
        listenForTestCommands("?testMode=1", document);
        const onEvent = ziggy.onEvent as jest.Mock;
        expect(onEvent).toHaveBeenCalledTimes(1);
        const onAppEvent = onEvent.mock.calls[0][0];
        onAppEvent({
            type: "backend-timing",
            kind: "task",
            name: "commits",
            runMs: 12,
            gitMs: 8,
        });
        onAppEvent({
            type: "git-command",
            command: "git log",
            directoryCommand: "cd /repo",
            durationMs: 5,
        });
        expect(takeBackendTimings()).toEqual([
            {
                type: "backend-timing",
                kind: "task",
                name: "commits",
                runMs: 12,
                gitMs: 8,
            },
        ]);
    });

    test("in test mode, says it is ready and answers a command from the page", async () => {
        const ziggy = installTestCommandZiggy(jest.fn().mockResolvedValue(undefined));
        listenForTestCommands("?testMode=1", document);
        expect(ziggy.testUiReady).toHaveBeenCalledTimes(1);
        await screen.findByText("About Graft");
        registeredCallback(ziggy)({
            requestId: 7,
            command: {
                command: "get-text",
                dataId: "about-heading",
            },
        });
        expect(ziggy.sendTestResult).toHaveBeenCalledWith(7, {
            ok: true,
            value: "About Graft",
        });
    });

    test("in test mode, a command on an element the page does not have fails", () => {
        const ziggy = installTestCommandZiggy(jest.fn().mockResolvedValue(undefined));
        listenForTestCommands("?testMode=1", document);
        registeredCallback(ziggy)({
            requestId: 8,
            command: {
                command: "click",
                dataId: "missing",
            },
        });
        expect(ziggy.sendTestResult).toHaveBeenCalledWith(8, {
            ok: false,
            error: "No element has the data-id missing.",
        });
    });

    test("in test mode, the run-task command queues the task and sends its result when it ends", () => {
        const ziggy = installFakeZiggy({
            onTestCommand: jest.fn(),
            sendTestResult: jest.fn().mockResolvedValue(undefined),
            testUiReady: jest.fn(),
            onEvent: jest.fn(),
            addTask: jest.fn(),
            onTaskCompleted: jest.fn(),
            removeTaskCompletedListener: jest.fn(),
        });
        listenForTestCommands("?testMode=1", document);
        registeredCallback(ziggy)({
            requestId: 10,
            command: {
                command: "run-task",
                taskType: "commits",
                taskData: {
                    repoPath: "",
                    pageSize: 50,
                },
            },
        });
        expect(ziggy.addTask).toHaveBeenCalledWith(expect.objectContaining({
            taskId: "run-task-10",
            taskType: "commits",
        }));
        expect(ziggy.sendTestResult).not.toHaveBeenCalled();

        const result: ITaskResult = {
            taskId: "run-task-10",
            status: "failed",
            errorMessage: "The task failed.",
            type: "commits",
            inputs: null,
        };
        const onTaskCompleted = ziggy.onTaskCompleted as jest.Mock;
        onTaskCompleted.mock.calls[0][0]({
            taskId: "run-task-10",
            result,
        });
        expect(ziggy.sendTestResult).toHaveBeenCalledWith(10, {
            ok: true,
            value: JSON.stringify(result),
        });
    });

    test("reports a result it could not send", async () => {
        const consoleError = jest.spyOn(console, "error").mockImplementation(() => {
        });
        const ziggy = installTestCommandZiggy(jest.fn().mockRejectedValue(new Error("the connection closed")));
        listenForTestCommands("?testMode=1", document);
        registeredCallback(ziggy)({
            requestId: 9,
            command: {
                command: "ready",
            },
        });
        await waitFor(() => {
            expect(consoleError).toHaveBeenCalledWith("Graft could not send the smoke tests the result of the ready command: Error: the connection closed. The smoke test that sent it gets no answer and fails, so look for why the remote control connection failed.");
        });
        consoleError.mockRestore();
    });

    test("in test mode, the long-tasks command returns the count and the method since the last call", () => {
        //
        // jsdom has no PerformanceObserver, so the count comes from the timer fallback and starts
        // at zero.
        //
        const ziggy = installTestCommandZiggy(jest.fn().mockResolvedValue(undefined));
        const setIntervalSpy = jest.spyOn(window, "setInterval");
        listenForTestCommands("?testMode=1", document);
        registeredCallback(ziggy)({
            requestId: 11,
            command: {
                command: "long-tasks",
            },
        });
        expect(ziggy.sendTestResult).toHaveBeenCalledWith(11, {
            ok: true,
            value: JSON.stringify({
                count: 0,
                method: "timer",
            }),
        });
        for (const result of setIntervalSpy.mock.results) {
            window.clearInterval(result.value);
        }
        setIntervalSpy.mockRestore();
    });

    test("in test mode, the measure-scroll command fails for an element the page does not have", () => {
        const ziggy = installTestCommandZiggy(jest.fn().mockResolvedValue(undefined));
        const setIntervalSpy = jest.spyOn(window, "setInterval");
        listenForTestCommands("?testMode=1", document);
        registeredCallback(ziggy)({
            requestId: 12,
            command: {
                command: "measure-scroll",
                dataId: "missing",
                distancePx: 100,
                durationMs: 100,
            },
        });
        expect(ziggy.sendTestResult).toHaveBeenCalledWith(12, {
            ok: false,
            error: "No element has the data-id missing.",
        });
        for (const result of setIntervalSpy.mock.results) {
            window.clearInterval(result.value);
        }
        setIntervalSpy.mockRestore();
    });
});

describe("showSplashScreen", () => {
    //
    // The splash overlays on the page, the one main.tsx showed as it loaded included.
    //
    function splashOverlays(): HTMLElement[] {
        return Array.from(document.querySelectorAll<HTMLElement>("[data-id=\"ziggy-splash\"]"));
    }

    afterEach(() => {
        jest.useRealTimers();
        leaveTestMode();
    });

    test("main.tsx covers the page with the splash screen and says the frontend is ready", () => {
        expect(splashOverlays().length).toBeGreaterThan(0);
        expect(installedZiggy.frontendReady).toHaveBeenCalledTimes(1);
    });

    test("covers the page in the splash's colour and art, and says the frontend is ready", () => {
        const ziggy = installSplashZiggy();
        const before = splashOverlays().length;
        showSplashScreen(document);
        const overlays = splashOverlays();
        expect(overlays.length).toBe(before + 1);
        const overlay = overlays[overlays.length - 1];
        expect(overlay.style.background).toBe("rgb(20, 23, 26)");
        expect(overlay.querySelector("img")?.getAttribute("src")).toBe("/ziggy-splash-portrait.png");
        expect(ziggy.frontendReady).toHaveBeenCalledTimes(1);
        overlay.remove();
    });

    test("fades the splash out once the page is in sight, and not for any other event", () => {
        jest.useFakeTimers();
        const ziggy = installSplashZiggy();
        showSplashScreen(document);
        const overlays = splashOverlays();
        const overlay = overlays[overlays.length - 1];
        const onEvent = (ziggy.onEvent as jest.Mock).mock.calls[0][0];
        onEvent(null);
        onEvent({
            type: "menu",
        });
        jest.advanceTimersByTime(10000);
        expect(overlay.isConnected).toBe(true);
        onEvent({
            type: "frontend-visible",
        });
        jest.advanceTimersByTime(900);
        expect(overlay.isConnected).toBe(true);
        jest.advanceTimersByTime(200);
        expect(overlay.isConnected).toBe(false);
    });

    test("records the splash:shown mark in test mode when the splash goes up", () => {
        const fake = installFakePerformance(true);
        installSplashZiggy();
        showSplashScreen(document);
        expect(fake.marks.map(mark => mark.name)).toContain("splash:shown");
        leaveTestMode();
    });

    test("records the welcome:usable mark in test mode once the splash is gone and the Open repo button is drawn", async () => {
        jest.useFakeTimers();
        const fake = installFakePerformance(true);
        installSplashZiggy();
        //
        // A mock of the drawn button the mark waits for: which page the router shows at this point
        // depends on the tests before, so the test places the element itself.
        //
        const button = document.createElement("button");
        button.setAttribute("data-id", WELCOME_OPEN_REPO_BUTTON_DATA_ID);
        document.body.appendChild(button);
        showSplashScreen(document);
        const overlays = splashOverlays();
        const overlay = overlays[overlays.length - 1];
        const onEvent = ((window.ziggy as unknown as SplashZiggy).onEvent as jest.Mock).mock.calls[0][0];
        onEvent({
            type: "frontend-visible",
        });
        jest.advanceTimersByTime(2200);
        expect(overlay.isConnected).toBe(false);
        await act(async () => {
            await Promise.resolve();
        });
        expect(fake.marks.map(mark => mark.name)).toContain("welcome:usable");
        button.remove();
        leaveTestMode();
    });

    test("holds the welcome:usable mark back when the Open repo button is not drawn", async () => {
        jest.useFakeTimers();
        const fake = installFakePerformance(true);
        installSplashZiggy();
        for (const element of document.querySelectorAll(`[data-id="${WELCOME_OPEN_REPO_BUTTON_DATA_ID}"]`)) {
            element.remove();
        }
        showSplashScreen(document);
        const overlays = splashOverlays();
        const overlay = overlays[overlays.length - 1];
        const onEvent = ((window.ziggy as unknown as SplashZiggy).onEvent as jest.Mock).mock.calls[0][0];
        onEvent({
            type: "frontend-visible",
        });
        jest.advanceTimersByTime(2200);
        expect(overlay.isConnected).toBe(false);
        await act(async () => {
            await Promise.resolve();
        });
        expect(fake.marks.map(mark => mark.name)).not.toContain("welcome:usable");
        leaveTestMode();
    });

    test("holds the splash for one second after it goes up, then fades it out over one second", () => {
        jest.useFakeTimers();
        installSplashZiggy();
        showSplashScreen(document);
        const overlays = splashOverlays();
        const overlay = overlays[overlays.length - 1];
        const onEvent = ((window.ziggy as unknown as SplashZiggy).onEvent as jest.Mock).mock.calls[0][0];
        onEvent({
            type: "frontend-visible",
        });
        jest.advanceTimersByTime(999);
        expect(overlay.style.opacity).toBe("");
        jest.advanceTimersByTime(900);
        expect(overlay.isConnected).toBe(true);
        jest.advanceTimersByTime(200);
        expect(overlay.isConnected).toBe(false);
    });
});
