//
// Tests the error toasts: renders a ToastProvider in Graft's MaterialUI theme with a button that
// shows an error toast, and checks the toast shows the text with its line breaks and the error
// icon, stacks each new toast under the older ones, closes on Dismiss and closes itself after
// TOAST_DURATION_MS while another toast stays its own time. It checks showError outside a
// ToastProvider logs the error.
//

import { act, fireEvent, render } from "@testing-library/react";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { createElement, JSX } from "react";
import { graftComponents } from "../../components/graft-theme";
import { logToastOutsideProvider, TOAST_DURATION_MS, ToastProvider, useToasts } from "../../components/toasts";

//
// What the test's button is given: the error text it shows.
//
interface IShowErrorButtonProps {
    // The error text the button shows in a toast.
    text: string;

    // The button's data-id, which clickShowError finds it by.
    dataId: string;
}

//
// A button that shows an error toast with the text each time it is clicked, as a pane does when a
// Git operation fails.
//
function ShowErrorButton({ text, dataId }: IShowErrorButtonProps): JSX.Element {
    const { showError } = useToasts();
    return createElement("button", {
        "data-id": dataId,
        onClick: () => showError(text),
    }, "Show the error");
}

//
// Renders a ToastProvider in Graft's MaterialUI theme around a button for each of the texts, whose
// data-id is show- and the text's index.
//
function renderToasts(texts: string[]): void {
    render(createElement(ThemeProvider, {
        theme: createTheme({
            components: graftComponents,
        }),
        children: createElement(ToastProvider, {
            children: texts.map((text, index) => createElement(ShowErrorButton, {
                key: text,
                text,
                dataId: `show-${index}`,
            })),
        }),
    }));
}

//
// Clicks the button at the index among the texts renderToasts was given, which shows that text's
// error toast.
//
function clickShowError(index: number): void {
    const button = document.querySelector(`[data-id="show-${index}"]`);
    expect(button).not.toBeNull();

    //
    // The cast is safe because the expect above fails the test on null, and a type guard cannot
    // narrow it because Jest's expect does not narrow the type.
    //
    fireEvent.click(button as Element);
}

//
// Reads the texts of the toasts on screen, top to bottom, so a test can check their order.
//
function toastTexts(): string[] {
    return Array.from(document.querySelectorAll("[data-id=\"error-toast-text\"]")).map(element => element.textContent ?? "");
}

describe("ToastProvider", () => {
    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    test("shows no toast until an error is shown", () => {
        renderToasts(["Running git log failed."]);
        expect(document.querySelector("[data-id=\"toasts\"]")).not.toBeNull();
        expect(toastTexts()).toEqual([]);
    });

    test("shows the error text with its line breaks in an error Alert with the error icon and a Dismiss button", () => {
        renderToasts(["Git did not make the commit:\nThe pre-commit hook found a problem."]);
        clickShowError(0);
        expect(toastTexts()).toEqual(["Git did not make the commit:\nThe pre-commit hook found a problem."]);
        expect(document.querySelector("[data-id=\"error-toast-text\"]")?.className).toContain("whitespace-pre-wrap");
        const toast = document.querySelector("[data-id=\"error-toast\"]");
        expect(toast?.className).toContain("MuiAlert-colorError");
        expect(toast?.getAttribute("role")).toBe("alert");
        expect(toast?.querySelector(".MuiAlert-icon svg[data-icon=\"circle-xmark\"]")).not.toBeNull();
        expect(document.querySelector("[data-id=\"error-toast-dismiss\"]")?.getAttribute("aria-label")).toBe("Dismiss");
    });

    test("draws the toasts in a stack fixed at the bottom left of the window that lets clicks through", () => {
        renderToasts(["Running git log failed."]);
        clickShowError(0);
        const area = document.querySelector("[data-id=\"toasts\"]");
        expect(area?.className).toContain("fixed");
        expect(area?.className).toContain("bottom-[var(--space-4)]");
        expect(area?.className).toContain("left-[var(--space-4)]");
        expect(area?.className).toContain("pointer-events-none");
        expect(document.querySelector("[data-id=\"error-toast\"]")?.closest(".pointer-events-auto")).not.toBeNull();
    });

    test("stacks each new toast under the toasts already there", () => {
        renderToasts(["Running git log failed.", "Running git add failed."]);
        clickShowError(0);
        clickShowError(1);
        expect(toastTexts()).toEqual(["Running git log failed.", "Running git add failed."]);
    });

    test("closes the toast its Dismiss button is clicked on and leaves the others", () => {
        renderToasts(["Running git log failed.", "Running git add failed."]);
        clickShowError(0);
        clickShowError(1);
        const dismissButtons = document.querySelectorAll("[data-id=\"error-toast-dismiss\"]");
        fireEvent.click(dismissButtons[0]);
        expect(toastTexts()).toEqual(["Running git add failed."]);
    });

    test("closes each toast itself after the toast time, counted from when it opened", () => {
        renderToasts(["Running git log failed.", "Running git add failed."]);
        clickShowError(0);
        act(() => {
            jest.advanceTimersByTime(TOAST_DURATION_MS - 1000);
        });
        clickShowError(1);
        act(() => {
            jest.advanceTimersByTime(999);
        });
        expect(toastTexts()).toEqual(["Running git log failed.", "Running git add failed."]);
        act(() => {
            jest.advanceTimersByTime(1);
        });
        expect(toastTexts()).toEqual(["Running git add failed."]);
        act(() => {
            jest.advanceTimersByTime(TOAST_DURATION_MS - 1000);
        });
        expect(toastTexts()).toEqual([]);
    });
});

describe("useToasts", () => {
    test("logs the error when showError is called outside a ToastProvider", () => {
        const consoleError = jest.spyOn(console, "error").mockImplementation(() => {
        });
        render(createElement(ShowErrorButton, {
            text: "Running git log failed.",
            dataId: "show-0",
        }));
        clickShowError(0);
        expect(consoleError).toHaveBeenCalledTimes(1);
        expect(consoleError.mock.calls[0][0]).toContain("Running git log failed.");
        expect(consoleError.mock.calls[0][0]).toContain("Render the component inside ToastProvider.");
        consoleError.mockRestore();
    });

    test("logs the text it is given with what to do", () => {
        const consoleError = jest.spyOn(console, "error").mockImplementation(() => {
        });
        logToastOutsideProvider("Running git add failed.");
        expect(consoleError).toHaveBeenCalledWith("An error toast was shown outside ToastProvider, so it is logged here instead: Running git add failed. Render the component inside ToastProvider.");
        consoleError.mockRestore();
    });
});
