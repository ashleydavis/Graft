//
// Tests the progress button: that while its action is not running it shows its text, no spinner,
// is enabled or disabled as it is told and reports a click, and that while its action runs it is
// disabled and shows a spinner, named by the running text, before the running text. It tests the
// progress icon button the same way: its icon and name while its action is not running and, while
// it runs, disabled with the spinner in place of the icon, named by the running text.
//

import { fireEvent, render } from "@testing-library/react";
import { createElement } from "react";
import { faArrowDown } from "@fortawesome/free-solid-svg-icons";
import { ProgressButton, ProgressIconButton } from "../../components/progress-button";

//
// Renders a progress button for a fetch, with the running state, disabled state and click mock,
// and returns the button.
//
function renderButton(isRunning: boolean, isDisabled: boolean, onClick: jest.Mock): HTMLButtonElement {
    const { container } = render(createElement(ProgressButton, {
        dataId: "fetch-button",
        text: "Fetch",
        runningText: "Fetching",
        isRunning,
        isDisabled,
        fullWidth: true,
        onClick,
    }));
    const button = container.querySelector("[data-id=\"fetch-button\"]");
    expect(button).toBeInstanceOf(HTMLButtonElement);

    //
    // The cast is safe because the expect above fails the test for any other element, and a type
    // guard cannot narrow it because Jest's expect does not narrow the type.
    //
    return button as HTMLButtonElement;
}

describe("ProgressButton", () => {
    test("shows its text and no spinner and reports a click while its action is not running", () => {
        const onClick = jest.fn();
        const button = renderButton(false, false, onClick);
        expect(button.textContent).toBe("Fetch");
        expect(button.disabled).toBe(false);
        expect(button.querySelector("[data-id=\"fetch-button-spinner\"]")).toBeNull();
        expect(button.querySelector("[role=\"progressbar\"]")).toBeNull();
        fireEvent.click(button);
        expect(onClick).toHaveBeenCalledTimes(1);
    });

    test("is disabled with its text and no spinner when told to be while its action is not running", () => {
        const onClick = jest.fn();
        const button = renderButton(false, true, onClick);
        expect(button.textContent).toBe("Fetch");
        expect(button.disabled).toBe(true);
        expect(button.querySelector("[data-id=\"fetch-button-spinner\"]")).toBeNull();
        fireEvent.click(button);
        expect(onClick).not.toHaveBeenCalled();
    });

    test("is disabled and shows the spinner before the running text while its action runs", () => {
        const onClick = jest.fn();
        const button = renderButton(true, false, onClick);
        expect(button.textContent).toBe("Fetching");
        expect(button.disabled).toBe(true);
        const spinner = button.querySelector("[data-id=\"fetch-button-spinner\"]");
        expect(spinner).not.toBeNull();
        expect(spinner?.getAttribute("role")).toBe("progressbar");
        expect(spinner?.getAttribute("aria-label")).toBe("Fetching");
        expect(button.querySelector(".MuiButton-startIcon")?.contains(spinner)).toBe(true);
        expect(button.firstElementChild?.classList.contains("MuiButton-startIcon")).toBe(true);
        expect(spinner?.getAttribute("style")).toContain("width: 14px");
        expect(spinner?.classList.contains("MuiCircularProgress-colorInherit")).toBe(true);
        fireEvent.click(button);
        expect(onClick).not.toHaveBeenCalled();
    });
});

//
// Renders a progress icon button for a pull, with the running state and click mock, and returns
// the button.
//
function renderIconButton(isRunning: boolean, onClick: jest.Mock): HTMLButtonElement {
    const { container } = render(createElement(ProgressIconButton, {
        dataId: "pull-button",
        label: "Pull",
        icon: faArrowDown,
        runningText: "Pulling",
        isRunning,
        onClick,
    }));
    const button = container.querySelector("[data-id=\"pull-button\"]");
    expect(button).toBeInstanceOf(HTMLButtonElement);

    //
    // The cast is safe because the expect above fails the test for any other element, and a type
    // guard cannot narrow it because Jest's expect does not narrow the type.
    //
    return button as HTMLButtonElement;
}

describe("ProgressIconButton", () => {
    test("shows its icon, is named by its label and reports a click while its action is not running", () => {
        const onClick = jest.fn();
        const button = renderIconButton(false, onClick);
        expect(button.getAttribute("aria-label")).toBe("Pull");
        expect(button.disabled).toBe(false);
        expect(button.classList.contains("MuiIconButton-sizeSmall")).toBe(true);
        expect(button.querySelector("svg[data-icon=\"arrow-down\"]")).not.toBeNull();
        expect(button.querySelector("[data-id=\"pull-button-spinner\"]")).toBeNull();
        fireEvent.click(button);
        expect(onClick).toHaveBeenCalledTimes(1);
    });

    test("is disabled, named by the running text and shows the spinner in place of its icon while its action runs", () => {
        const onClick = jest.fn();
        const button = renderIconButton(true, onClick);
        expect(button.getAttribute("aria-label")).toBe("Pulling");
        expect(button.disabled).toBe(true);
        expect(button.querySelector("svg[data-icon=\"arrow-down\"]")).toBeNull();
        const spinner = button.querySelector("[data-id=\"pull-button-spinner\"]");
        expect(spinner?.getAttribute("role")).toBe("progressbar");
        expect(spinner?.getAttribute("aria-label")).toBe("Pulling");
        expect(spinner?.getAttribute("style")).toContain("width: 14px");
        expect(spinner?.classList.contains("MuiCircularProgress-colorInherit")).toBe(true);
        fireEvent.click(button);
        expect(onClick).not.toHaveBeenCalled();
    });
});
