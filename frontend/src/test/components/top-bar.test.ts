//
// Tests the top bar: renders it with each state of the two sidebars and each theme setting and
// checks it shows Graft's name, that each button's label says what a click does next, that a click
// asks for the change, that the theme menu's choice is passed on, that it shows the breadcrumb
// trail it is given in its left part and the repo's actions it is given in its middle part,
// between a left and a right part of equal width, that it shows no Ctrl+/ reminder and that its
// keyboard shortcuts button runs the Keyboard Shortcuts action and names Ctrl+/ in its tooltip.
// It checks the most room the trail can take, worked out from where the parts of the bar are.
//

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createElement } from "react";
import { ITopBarProps, measureTrailRoom, reportShortcutsButtonFailure, TopBar, TRAIL_ROOM_SPACING_PX, trailRoomPx } from "../../components/top-bar";
import { ITrailStep } from "../../lib/breadcrumb-trail";
import { ThemeSetting } from "../../lib/theme";
import { installFakeZiggy } from "../fake-ziggy";

//
// A trail of two plain steps, as the repo explorer page has.
//
const trail: ITrailStep[] = [
    {
        label: "graft",
        tooltip: "/repos/graft",
        dataId: "breadcrumb-repo",
        options: [],
    },
    {
        label: "Repo explorer",
        tooltip: "Repo explorer",
        dataId: "breadcrumb-page",
        options: [],
    },
];

//
// Renders the top bar with the sidebar states and theme setting given and Jest mocks for its
// callbacks.
//
function renderTopBar(isLeftSidebarMinimised: boolean, isRightSidebarOpen: boolean, themeSetting: ThemeSetting = "system"): ITopBarProps {
    const props: ITopBarProps = {
        isLeftSidebarMinimised,
        onToggleLeftSidebar: jest.fn(),
        isRightSidebarOpen,
        onToggleRightSidebar: jest.fn(),
        trail,
        onNavigate: jest.fn(),
        themeSetting,
        onChooseThemeSetting: jest.fn(),
        repoActions: undefined,
    };
    render(createElement(TopBar, props));
    return props;
}

describe("TopBar", () => {
    test("shows Graft's name", () => {
        renderTopBar(false, false);
        expect(screen.getByText("Graft").getAttribute("data-id")).toBe("top-bar-name");
    });

    test("offers to minimise the left sidebar while it is expanded", () => {
        renderTopBar(false, false);
        const button = screen.getByLabelText("Minimise the left sidebar");
        expect(button.getAttribute("data-id")).toBe("left-sidebar-toggle");
        expect(button.getAttribute("aria-label")).toBe("Minimise the left sidebar");
    });

    test("offers to expand the left sidebar while it is minimised", () => {
        renderTopBar(true, false);
        expect(screen.getByLabelText("Expand the left sidebar").getAttribute("data-id")).toBe("left-sidebar-toggle");
    });

    test("offers to open the right sidebar while it is closed", () => {
        renderTopBar(false, false);
        const button = screen.getByLabelText("Open the right sidebar");
        expect(button.getAttribute("data-id")).toBe("right-sidebar-toggle");
        expect(button.getAttribute("aria-label")).toBe("Open the right sidebar");
    });

    test("offers to close the right sidebar while it is open", () => {
        renderTopBar(false, true);
        expect(screen.getByLabelText("Close the right sidebar").getAttribute("data-id")).toBe("right-sidebar-toggle");
    });

    test("a click on the left sidebar's button asks to toggle the left sidebar only", () => {
        const props = renderTopBar(false, false);
        fireEvent.click(screen.getByLabelText("Minimise the left sidebar"));
        expect(props.onToggleLeftSidebar).toHaveBeenCalledTimes(1);
        expect(props.onToggleRightSidebar).not.toHaveBeenCalled();
    });

    test("a click on the right sidebar's button asks to toggle the right sidebar only", () => {
        const props = renderTopBar(false, false);
        fireEvent.click(screen.getByLabelText("Open the right sidebar"));
        expect(props.onToggleRightSidebar).toHaveBeenCalledTimes(1);
        expect(props.onToggleLeftSidebar).not.toHaveBeenCalled();
    });

    test("shows the theme menu's button with the theme in use", () => {
        const { container } = render(createElement(TopBar, {
            isLeftSidebarMinimised: false,
            onToggleLeftSidebar: jest.fn(),
            isRightSidebarOpen: false,
            onToggleRightSidebar: jest.fn(),
            trail,
            onNavigate: jest.fn(),
            themeSetting: "dark",
            onChooseThemeSetting: jest.fn(),
            repoActions: undefined,
        }));
        expect(screen.getByLabelText("Theme: Dark. Choose a theme").getAttribute("data-id")).toBe("theme-button");
        expect(container.querySelector("[data-id=\"theme-icon-dark\"]")).not.toBeNull();
    });

    test("passes the theme chosen from the menu on, and toggles neither sidebar", () => {
        const props = renderTopBar(false, false, "light");
        fireEvent.click(screen.getByLabelText("Theme: Light. Choose a theme"));
        fireEvent.click(screen.getByText("Dark"));
        expect(props.onChooseThemeSetting).toHaveBeenCalledWith("dark");
        expect(props.onToggleLeftSidebar).not.toHaveBeenCalled();
        expect(props.onToggleRightSidebar).not.toHaveBeenCalled();
    });

    test("shows no reminder of the key that shows the keyboard shortcuts", () => {
        const { container } = render(createElement(TopBar, {
            isLeftSidebarMinimised: true,
            onToggleLeftSidebar: jest.fn(),
            isRightSidebarOpen: true,
            onToggleRightSidebar: jest.fn(),
            trail: [],
            onNavigate: jest.fn(),
            themeSetting: "dark",
            onChooseThemeSetting: jest.fn(),
            repoActions: undefined,
        }));
        expect(container.querySelector("[data-id=\"top-bar-shortcuts-reminder\"]")).toBeNull();
        expect(screen.queryByText("Ctrl+/: Show hotkeys")).toBeNull();
    });

    test("puts the keyboard shortcuts button first in the right part of the bar, before the theme menu's button", () => {
        renderTopBar(false, false);
        const button = screen.getByLabelText("Show keyboard shortcuts");
        expect(button.getAttribute("data-id")).toBe("shortcuts-button");
        expect(button.querySelector("svg[data-icon=\"keyboard\"]")).not.toBeNull();
        expect(button.parentElement?.getAttribute("data-id")).toBe("top-bar-end");
        expect(button.previousElementSibling).toBeNull();
        expect(button.nextElementSibling?.getAttribute("data-id")).toBe("theme-button");
    });

    test("lays the bar out as a left part, a middle part and a right part, the left and right parts sharing the room either side of the middle equally", () => {
        const { container } = render(createElement(TopBar, {
            isLeftSidebarMinimised: false,
            onToggleLeftSidebar: jest.fn(),
            isRightSidebarOpen: false,
            onToggleRightSidebar: jest.fn(),
            trail,
            onNavigate: jest.fn(),
            themeSetting: "system",
            onChooseThemeSetting: jest.fn(),
            repoActions: undefined,
        }));
        const topBar = container.querySelector("[data-id=\"top-bar\"]");
        expect(topBar?.classList.contains("flex")).toBe(true);
        const parts = Array.from(topBar?.children ?? []);
        expect(parts.map(part => part.getAttribute("data-id"))).toEqual(["top-bar-start", "top-bar-middle", "top-bar-end"]);
        expect(parts[0].classList.contains("flex-1")).toBe(true);
        expect(parts[0].classList.contains("basis-0")).toBe(true);
        expect(parts[0].classList.contains("min-w-0")).toBe(false);
        expect(parts[1].classList.contains("shrink-0")).toBe(true);
        expect(parts[2].classList.contains("flex-1")).toBe(true);
        expect(parts[2].classList.contains("basis-0")).toBe(true);
    });

    test("shows the repo's actions it is given in the middle of the bar", () => {
        const { container } = render(createElement(TopBar, {
            isLeftSidebarMinimised: false,
            onToggleLeftSidebar: jest.fn(),
            isRightSidebarOpen: false,
            onToggleRightSidebar: jest.fn(),
            trail,
            onNavigate: jest.fn(),
            themeSetting: "system",
            onChooseThemeSetting: jest.fn(),
            repoActions: createElement("button", {
                "data-id": "mock-repo-action",
            }, "Pull"),
        }));
        const middle = container.querySelector("[data-id=\"top-bar-middle\"]");
        expect(middle?.children.length).toBe(1);
        expect(middle?.firstElementChild?.getAttribute("data-id")).toBe("mock-repo-action");
    });

    test("shows an empty middle part when it is given no repo actions", () => {
        const { container } = render(createElement(TopBar, {
            isLeftSidebarMinimised: false,
            onToggleLeftSidebar: jest.fn(),
            isRightSidebarOpen: false,
            onToggleRightSidebar: jest.fn(),
            trail,
            onNavigate: jest.fn(),
            themeSetting: "system",
            onChooseThemeSetting: jest.fn(),
            repoActions: undefined,
        }));
        expect(container.querySelector("[data-id=\"top-bar-middle\"]")?.children.length).toBe(0);
    });

    test("puts the theme menu's button between the keyboard shortcuts button and the right sidebar's button", () => {
        renderTopBar(false, false);
        const themeButton = screen.getByLabelText("Theme: System. Choose a theme");
        expect(themeButton.previousElementSibling?.getAttribute("data-id")).toBe("shortcuts-button");
        expect(themeButton.nextElementSibling?.getAttribute("data-id")).toBe("right-sidebar-toggle");
    });

    test("a click on the keyboard shortcuts button runs the Keyboard Shortcuts action and toggles neither sidebar", async () => {
        const ziggy = installFakeZiggy({
            runAction: jest.fn().mockResolvedValue(undefined),
        });
        const props = renderTopBar(false, false);
        await act(async () => {
            fireEvent.click(screen.getByLabelText("Show keyboard shortcuts"));
        });
        expect(ziggy.runAction).toHaveBeenCalledTimes(1);
        expect(ziggy.runAction).toHaveBeenCalledWith("toggle-shortcuts-overlay");
        expect(props.onToggleLeftSidebar).not.toHaveBeenCalled();
        expect(props.onToggleRightSidebar).not.toHaveBeenCalled();
    });

    test("logs a Keyboard Shortcuts action the button could not run", async () => {
        const consoleError = jest.spyOn(console, "error").mockImplementation(() => {
        });
        installFakeZiggy({
            runAction: jest.fn().mockRejectedValue(new Error("the action is unknown")),
        });
        renderTopBar(false, false);
        fireEvent.click(screen.getByLabelText("Show keyboard shortcuts"));
        await waitFor(() => {
            expect(consoleError).toHaveBeenCalledWith("Graft could not run the toggle-shortcuts-overlay action from the top bar's keyboard shortcuts button: Error: the action is unknown. The keyboard shortcuts overlay did not open, so look at Ziggy's log for why the action failed. Ctrl+/ still opens it.");
        });
        consoleError.mockRestore();
    });

    test("the keyboard shortcuts button's tooltip says what it does and names Ctrl+/", async () => {
        renderTopBar(false, false);
        fireEvent.mouseOver(screen.getByLabelText("Show keyboard shortcuts"));
        const tooltip = await screen.findByRole("tooltip");
        const content = tooltip.querySelector("[data-id=\"shortcuts-button-tooltip\"]");
        expect(content?.textContent).toBe("Show keyboard shortcutsCtrl+/");
        expect(content?.lastElementChild?.textContent).toBe("Ctrl+/");
    });

    test("shows the breadcrumb trail after Graft's name, last in the left part of the bar", () => {
        renderTopBar(false, false);
        const trailArea = screen.getByText("Repo explorer").closest("[data-id=\"top-bar-trail\"]");
        expect(trailArea).not.toBeNull();
        expect(trailArea?.textContent).toBe("graftRepo explorer");
        expect(trailArea?.previousElementSibling?.getAttribute("data-id")).toBe("top-bar-name");
        expect(trailArea?.nextElementSibling).toBeNull();
        expect(trailArea?.parentElement?.getAttribute("data-id")).toBe("top-bar-start");
    });

    test("holds only Graft's name, the breadcrumb trail, the keyboard shortcuts button, the theme menu's button and the two sidebar buttons", () => {
        const { container } = render(createElement(TopBar, {
            isLeftSidebarMinimised: false,
            onToggleLeftSidebar: jest.fn(),
            isRightSidebarOpen: false,
            onToggleRightSidebar: jest.fn(),
            trail,
            onNavigate: jest.fn(),
            themeSetting: "system",
            onChooseThemeSetting: jest.fn(),
            repoActions: undefined,
        }));
        const topBar = container.querySelector("[data-id=\"top-bar\"]");
        expect(topBar?.querySelectorAll("button").length).toBe(4);
        expect(topBar?.querySelectorAll("a").length).toBe(0);
        expect(topBar?.textContent).toBe("GraftgraftRepo explorer");
    });
});

describe("trailRoomPx", () => {
    test("is the room from the trail to the middle part pushed against the right part's buttons, less the spacing", () => {
        expect(trailRoomPx({
            trailLeftPx: 150,
            middleWidthPx: 64,
            endButtonsLeftPx: 780,
        })).toBe(780 - 64 - TRAIL_ROOM_SPACING_PX - 150);
    });

    test("rounds down to a whole pixel, so the trail never needs more room than there is", () => {
        expect(trailRoomPx({
            trailLeftPx: 150.5,
            middleWidthPx: 64,
            endButtonsLeftPx: 780,
        })).toBe(541);
    });

    test("is never less than zero", () => {
        expect(trailRoomPx({
            trailLeftPx: 0,
            middleWidthPx: 0,
            endButtonsLeftPx: 0,
        })).toBe(0);
    });
});

describe("measureTrailRoom", () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    //
    // Lays the top bar out with the trail at 150 pixels, the middle part 64 pixels wide and the
    // right part's first button at 780 pixels, and every other element at 0 and 0 pixels wide.
    //
    function layOutTopBar(): void {
        jest.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function laidOutBounds(this: HTMLElement): DOMRect {
            let left = 0;
            let width = 0;
            if (this.getAttribute("data-id") === "breadcrumb-trail") {
                left = 150;
                width = 300;
            }
            if (this.getAttribute("data-id") === "top-bar-middle") {
                left = 400;
                width = 64;
            }
            if (this.getAttribute("data-id") === "shortcuts-button") {
                left = 780;
                width = 30;
            }
            return {
                x: left,
                y: 0,
                width,
                height: 30,
                top: 0,
                right: left + width,
                bottom: 30,
                left,
                toJSON: () => ({}),
            };
        });
    }

    test("measures the room from where the trail, the middle part and the right part's first button are", () => {
        renderTopBar(false, false);
        layOutTopBar();
        const nav = document.querySelector<HTMLElement>("[data-id=\"breadcrumb-trail\"]");
        expect(nav).not.toBeNull();
        expect(measureTrailRoom(nav!)).toBe(780 - 64 - TRAIL_ROOM_SPACING_PX - 150);
    });

    test("gives the trail its own width when it is not in a top bar", () => {
        const nav = document.createElement("nav");
        document.body.appendChild(nav);
        jest.spyOn(nav, "getBoundingClientRect").mockReturnValue({
            x: 0,
            y: 0,
            width: 320,
            height: 30,
            top: 0,
            right: 320,
            bottom: 30,
            left: 0,
            toJSON: () => ({}),
        });
        expect(measureTrailRoom(nav)).toBe(320);
        nav.remove();
    });

    test("gives the trail its own width when the top bar's right part holds no button", () => {
        const topBar = document.createElement("header");
        topBar.setAttribute("data-id", "top-bar");
        const nav = document.createElement("nav");
        const middle = document.createElement("div");
        middle.setAttribute("data-id", "top-bar-middle");
        const end = document.createElement("div");
        end.setAttribute("data-id", "top-bar-end");
        topBar.append(nav, middle, end);
        document.body.appendChild(topBar);
        jest.spyOn(nav, "getBoundingClientRect").mockReturnValue({
            x: 0,
            y: 0,
            width: 280,
            height: 30,
            top: 0,
            right: 280,
            bottom: 30,
            left: 0,
            toJSON: () => ({}),
        });
        expect(measureTrailRoom(nav)).toBe(280);
        topBar.remove();
    });
});

describe("reportShortcutsButtonFailure", () => {
    test("logs the error with what to look at", () => {
        const consoleError = jest.spyOn(console, "error").mockImplementation(() => {
        });
        reportShortcutsButtonFailure("the bridge closed");
        expect(consoleError).toHaveBeenCalledWith("Graft could not run the toggle-shortcuts-overlay action from the top bar's keyboard shortcuts button: the bridge closed. The keyboard shortcuts overlay did not open, so look at Ziggy's log for why the action failed. Ctrl+/ still opens it.");
        consoleError.mockRestore();
    });
});
