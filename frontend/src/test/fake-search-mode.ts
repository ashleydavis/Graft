//
// Makes a fake search mode for the tests of a pane or bar that takes one, so a test can draw the
// pane with search mode off or on with a query and check the calls the pane makes on it.
//

import { ISearchMode } from "../components/search-box";

//
// Makes a search mode that is open when `query` is given, with that query typed and applied, and
// closed with no query when it is undefined. Each call it can make is a mock.
//
export function fakeSearchMode(query: string | undefined): ISearchMode {
    return {
        isOpen: query !== undefined,
        draft: query ?? "",
        query: query ?? "",
        inputRef: {
            current: null,
        },
        setDraft: jest.fn(),
        open: jest.fn(),
        close: jest.fn(),
        reset: jest.fn(),
        apply: jest.fn(),
    };
}
