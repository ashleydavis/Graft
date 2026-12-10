//
// Search mode for a list or a tree, as the style guide's commit explorer has it: the search button
// for a pane's header, the search box it shows, which searches once typing pauses or at once on
// Enter and which Escape or its close button ends, and the state that ties them together.
//

import { faMagnifyingGlass, faXmark } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { IconButton, InputAdornment, TextField } from "@mui/material";
import { JSX, KeyboardEvent, RefObject, useEffect, useRef, useState } from "react";
import { isSearchApplied, SEARCH_DEBOUNCE_MS, SEARCH_KEYS, searchResultText } from "../lib/search";
import { DetailTooltip, LabelTooltip } from "./tooltip";

//
// The state of a search mode: whether the box shows, what is typed in it, the query the rows are
// searched for and the calls that start and end the mode.
//
export interface ISearchMode {
    // Whether the search box shows.
    isOpen: boolean;

    // What is typed in the box.
    draft: string;

    // The query the rows are searched for, set from the draft once typing pauses or on Enter.
    query: string;

    // Holds the box's input, so opening the mode puts the keys in it.
    inputRef: RefObject<HTMLInputElement | null>;

    // Sets what is typed in the box.
    setDraft(draft: string): void;

    // Shows the box and puts the keys in it.
    open(): void;

    // Hides the box, clears the search and calls the mode's onClose, which gives the keys back to
    // the list or tree.
    close(): void;

    // Hides the box and clears the search, leaving the keys where they are, for a pane that shows
    // other rows, such as the commit pane opened on another branch.
    reset(): void;

    // Searches for what is typed at once, as Enter does.
    apply(): void;
}

//
// The query a search box searches for and the call that sets it at once.
//
export interface IDebouncedQuery {
    // The query the rows are searched for.
    query: string;

    // Sets the query to what is typed at once, as Enter does.
    applyNow(): void;
}

//
// Returns the query for `draft`, the text typed in a search box: it follows the draft
// SEARCH_DEBOUNCE_MS after typing pauses, so a search does not run for every key, and empties at
// once when the draft is cleared. applyNow sets it to the draft at once, for Enter.
//
export function useDebouncedQuery(draft: string): IDebouncedQuery {
    const [query, setQuery] = useState(draft);
    useEffect(() => {
        if (draft === "") {
            setQuery("");
            return undefined;
        }
        const timer = window.setTimeout(() => setQuery(draft), SEARCH_DEBOUNCE_MS);
        return () => window.clearTimeout(timer);
    }, [draft]);
    return {
        query,
        applyNow: () => setQuery(draft),
    };
}

//
// Returns a search mode that starts closed and empty. Opening it shows the box and puts the keys
// in its input, again each time it opens, so Ctrl+F moves the keys back to an open box. Closing it
// hides the box, clears what was typed and searched for and calls `onClose`, which gives the keys
// back to the list or tree the search belongs to.
//
export function useSearchMode(onClose: () => void): ISearchMode {
    const [isOpen, setIsOpen] = useState(false);
    const [draft, setDraft] = useState("");
    const [openCount, setOpenCount] = useState(0);
    const debounced = useDebouncedQuery(draft);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (openCount === 0) {
            return;
        }
        inputRef.current?.focus();
        inputRef.current?.select();
    }, [openCount]);

    //
    // Hides the box and clears what was typed, which empties the query at once.
    //
    function reset(): void {
        setIsOpen(false);
        setDraft("");
    }

    return {
        isOpen,
        draft,
        query: debounced.query,
        inputRef,
        setDraft,
        open: () => {
            setIsOpen(true);
            setOpenCount(count => count + 1);
        },
        close: () => {
            reset();
            onClose();
        },
        reset,
        apply: debounced.applyNow,
    };
}

//
// What the search button shows and does.
//
export interface ISearchButtonProps {
    // The search mode the button starts and ends.
    search: ISearchMode;

    // What the search looks through, as in "the commits", which names the button.
    what: string;

    // The button's data-id, so a smoke test can click it.
    dataId: string;
}

//
// Shows the magnifier icon button for a pane's header, which starts search mode and ends it again
// while it is on. Its tooltip names what it does and the keys that do the same, and aria-pressed
// gives assistive technology whether search mode is on.
//
export function SearchButton({ search, what, dataId }: ISearchButtonProps): JSX.Element {
    const label = `Search ${what}`;
    return (
        <DetailTooltip title={label} detail={`Key: ${SEARCH_KEYS}`}>
            <IconButton
                data-id={dataId}
                aria-label={label}
                aria-pressed={search.isOpen}
                size="small"
                onClick={() => {
                    if (search.isOpen) {
                        search.close();
                    }
                    else {
                        search.open();
                    }
                }}
            >
                <FontAwesomeIcon icon={faMagnifyingGlass} />
            </IconButton>
        </DetailTooltip>
    );
}

//
// What the search box shows.
//
export interface ISearchBoxProps {
    // The search mode the box belongs to.
    search: ISearchMode;

    // What the search looks through, as in "the commits", which names the box and its placeholder.
    what: string;

    // The box's data-id, which its input, its result text and its close button's data-ids start
    // with, so a smoke test can type in it, read it and close it.
    dataId: string;

    // How many rows match the applied search.
    matchCount: number;

    // How many rows the search looked through.
    totalCount: number;
}

//
// Shows the search box while search mode is on, in a bar under the pane's header as the style
// guide's commit explorer has it: the magnifier, the input, then how many rows match the applied
// search and the close button. Enter searches for what is typed at once and Escape ends search
// mode. Every key typed in the box stays in it, so the tree keys and the repo explorer's keys
// leave typing alone.
//
export function SearchBox({ search, what, dataId, matchCount, totalCount }: ISearchBoxProps): JSX.Element | undefined {
    if (!search.isOpen) {
        return undefined;
    }

    //
    // Searches at once on Enter and ends search mode on Escape, and keeps every key from the list
    // or tree around the box.
    //
    function onKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
        event.stopPropagation();
        if (event.key === "Enter") {
            event.preventDefault();
            search.apply();
            return;
        }
        if (event.key === "Escape") {
            event.preventDefault();
            search.close();
        }
    }

    let result: JSX.Element | undefined = undefined;
    if (isSearchApplied(search.query)) {
        result = (
            <span data-id={`${dataId}-result`} aria-live="polite" className="whitespace-nowrap text-[length:var(--text-sm)] text-[var(--color-text-muted)]">
                {searchResultText(matchCount, totalCount)}
            </span>
        );
    }
    const label = `Search ${what}`;
    return (
        <div data-id={dataId} className="flex flex-none items-center gap-2 border-b border-[var(--color-border)] p-2">
            <TextField
                size="small"
                fullWidth={true}
                placeholder={label}
                value={search.draft}
                onChange={event => search.setDraft(event.target.value)}
                onKeyDown={onKeyDown}
                inputRef={search.inputRef}
                slotProps={{
                    htmlInput: {
                        "aria-label": label,
                        "data-id": `${dataId}-input`,
                    },
                    input: {
                        startAdornment: (
                            <InputAdornment position="start">
                                <FontAwesomeIcon icon={faMagnifyingGlass} className="text-[length:var(--icon-md)]" />
                            </InputAdornment>
                        ),
                        endAdornment: (
                            <InputAdornment position="end" className="gap-2">
                                {result}
                                <LabelTooltip label="Close the search" placement="bottom">
                                    <IconButton data-id={`${dataId}-close`} aria-label={`Close the search of ${what}`} size="small" edge="end" onClick={search.close}>
                                        <FontAwesomeIcon icon={faXmark} />
                                    </IconButton>
                                </LabelTooltip>
                            </InputAdornment>
                        ),
                    },
                }}
            />
        </div>
    );
}
