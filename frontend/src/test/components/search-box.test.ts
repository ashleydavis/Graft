//
// Tests search mode: that the search button starts and ends it and names its keys, that the box
// shows only while it is on and takes the keys, that the query follows what is typed only once
// typing pauses for the debounce time, at once on Enter and at once when the box is emptied, that
// the box counts the matches of an applied search, that Escape and the close button end it, clear
// the search and give the keys back, and that every key typed in the box stays in it.
//

import { act, fireEvent, render, screen } from "@testing-library/react";
import { createElement, Fragment, JSX } from "react";
import { ISearchMode, SearchBox, SearchButton, useSearchMode } from "../../components/search-box";
import { SEARCH_DEBOUNCE_MS } from "../../lib/search";

//
// What the search controls are given.
//
interface ISearchControlsProps {
    // Called when search mode ends.
    onClose(): void;

    // Called with the search mode each time the search controls draw, so a test can read it.
    onDraw(search: ISearchMode): void;
}

//
// Draws the search button and the search box of one search mode, counting 2 matches of 5, and
// passes the mode to onDraw.
//
function SearchControls({ onClose, onDraw }: ISearchControlsProps): JSX.Element {
    const search = useSearchMode(onClose);
    onDraw(search);
    return createElement(Fragment, {}, createElement(SearchButton, {
        search,
        what: "the files",
        dataId: "files-search",
    }), createElement(SearchBox, {
        search,
        what: "the files",
        dataId: "files-search-box",
        matchCount: 2,
        totalCount: 5,
    }));
}

//
// The drawn search controls: the mock they call when search mode ends and the search mode they
// last drew with.
//
interface IDrawnSearchControls {
    // Called when search mode ends.
    onClose: jest.Mock;

    // Returns the search mode the search controls last drew with.
    currentSearch(): ISearchMode;
}

//
// Draws the search controls and returns the mock they call when search mode ends and a way to read
// their search mode.
//
function renderSearchControls(): IDrawnSearchControls {
    const draws: ISearchMode[] = [];
    const onClose = jest.fn();
    render(createElement(SearchControls, {
        onClose,
        onDraw: search => draws.push(search),
    }));
    return {
        onClose,
        currentSearch: () => draws[draws.length - 1],
    };
}

//
// Returns the element with the data-id, or undefined when there is none.
//
function elementWithDataId(dataId: string): HTMLElement | undefined {
    return document.querySelector<HTMLElement>(`[data-id="${dataId}"]`) ?? undefined;
}

//
// Returns the search box's input, failing the test when the box does not show.
//
function searchInput(): HTMLInputElement {
    const input = document.querySelector<HTMLInputElement>(`[data-id="files-search-box-input"]`);
    expect(input).not.toBeNull();
    // expect does not narrow the type, so the cast follows the check that the input exists.
    return input as HTMLInputElement;
}

//
// Types `text` into the search box.
//
function typeInBox(text: string): void {
    fireEvent.change(searchInput(), {
        target: {
            value: text,
        },
    });
}

beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = "";
});

afterEach(() => {
    jest.useRealTimers();
});

describe("SearchButton", () => {
    test("names what it searches and starts and ends search mode, showing which in aria-pressed", () => {
        const { onClose } = renderSearchControls();
        const button = screen.getByLabelText("Search the files");
        expect(button.getAttribute("data-id")).toBe("files-search");
        expect(button.getAttribute("aria-pressed")).toBe("false");
        expect(elementWithDataId("files-search-box")).toBeUndefined();
        fireEvent.click(button);
        expect(button.getAttribute("aria-pressed")).toBe("true");
        expect(elementWithDataId("files-search-box")).toBeDefined();
        expect(document.activeElement).toBe(searchInput());
        fireEvent.click(button);
        expect(button.getAttribute("aria-pressed")).toBe("false");
        expect(elementWithDataId("files-search-box")).toBeUndefined();
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test("shows a tooltip that names the button and its keys", async () => {
        renderSearchControls();
        fireEvent.mouseOver(screen.getByLabelText("Search the files"));
        await act(async () => {
            jest.runOnlyPendingTimers();
        });
        expect(screen.getByRole("tooltip").textContent).toBe("Search the filesKey: Ctrl+F (Cmd+F on macOS)");
    });
});

describe("useSearchMode", () => {
    test("searches once typing pauses for the debounce time and not before", () => {
        const { currentSearch } = renderSearchControls();
        act(() => currentSearch().open());
        typeInBox("main");
        expect(currentSearch().draft).toBe("main");
        act(() => {
            jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS - 1);
        });
        expect(currentSearch().query).toBe("");
        act(() => {
            jest.advanceTimersByTime(1);
        });
        expect(currentSearch().query).toBe("main");
    });

    test("waits again from each key typed, so a word being typed searches once", () => {
        const { currentSearch } = renderSearchControls();
        act(() => currentSearch().open());
        typeInBox("ma");
        act(() => {
            jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS - 1);
        });
        typeInBox("main");
        act(() => {
            jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS - 1);
        });
        expect(currentSearch().query).toBe("");
        act(() => {
            jest.advanceTimersByTime(1);
        });
        expect(currentSearch().query).toBe("main");
    });

    test("searches at once on Enter", () => {
        const { currentSearch } = renderSearchControls();
        act(() => currentSearch().open());
        typeInBox("main");
        fireEvent.keyDown(searchInput(), {
            key: "Enter",
        });
        expect(currentSearch().query).toBe("main");
    });

    test("clears the search at once when the box is emptied", () => {
        const { currentSearch } = renderSearchControls();
        act(() => currentSearch().open());
        typeInBox("main");
        act(() => {
            jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
        });
        typeInBox("");
        expect(currentSearch().query).toBe("");
    });

    test("puts the keys back in an open box each time it opens", () => {
        const { currentSearch } = renderSearchControls();
        act(() => currentSearch().open());
        act(() => searchInput().blur());
        expect(document.activeElement).not.toBe(searchInput());
        act(() => currentSearch().open());
        expect(document.activeElement).toBe(searchInput());
    });

    test("reset hides the box and clears the search without calling onClose", () => {
        const { onClose, currentSearch } = renderSearchControls();
        act(() => currentSearch().open());
        typeInBox("main");
        act(() => currentSearch().reset());
        expect(currentSearch().isOpen).toBe(false);
        expect(currentSearch().draft).toBe("");
        expect(currentSearch().query).toBe("");
        expect(onClose).not.toHaveBeenCalled();
    });
});

describe("SearchBox", () => {
    test("counts the matches only once a search is applied", () => {
        const { currentSearch } = renderSearchControls();
        act(() => currentSearch().open());
        expect(elementWithDataId("files-search-box-result")).toBeUndefined();
        expect(searchInput().getAttribute("aria-label")).toBe("Search the files");
        expect(searchInput().getAttribute("placeholder")).toBe("Search the files");
        typeInBox("main");
        fireEvent.keyDown(searchInput(), {
            key: "Enter",
        });
        expect(elementWithDataId("files-search-box-result")?.textContent).toBe("2 of 5");
    });

    test("ends search mode on Escape, clearing the search and calling onClose", () => {
        const { onClose, currentSearch } = renderSearchControls();
        act(() => currentSearch().open());
        typeInBox("main");
        fireEvent.keyDown(searchInput(), {
            key: "Enter",
        });
        fireEvent.keyDown(searchInput(), {
            key: "Escape",
        });
        expect(elementWithDataId("files-search-box")).toBeUndefined();
        expect(currentSearch().query).toBe("");
        expect(currentSearch().draft).toBe("");
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test("ends search mode with its close button", () => {
        const { onClose, currentSearch } = renderSearchControls();
        act(() => currentSearch().open());
        fireEvent.click(screen.getByLabelText("Close the search of the files"));
        expect(elementWithDataId("files-search-box")).toBeUndefined();
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test("keeps every key typed in it from the list or tree around it", () => {
        const onOuterKey = jest.fn();
        document.addEventListener("keydown", onOuterKey);
        const { currentSearch } = renderSearchControls();
        act(() => currentSearch().open());
        fireEvent.keyDown(searchInput(), {
            key: "e",
        });
        fireEvent.keyDown(searchInput(), {
            key: "ArrowDown",
        });
        fireEvent.keyDown(searchInput(), {
            key: "Enter",
        });
        expect(onOuterKey).not.toHaveBeenCalled();
        document.removeEventListener("keydown", onOuterKey);
    });
});
