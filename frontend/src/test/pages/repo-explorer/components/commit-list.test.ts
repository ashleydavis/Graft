//
// Tests the commit list: renders it with commits, while a page loads, with an error and once the
// last page has been read, and checks the placeholder rows it shows while a page loads, that the end
// of list row shows only in its cases, what each row shows, that a header row above the scrolling
// area names the columns in line with them, that each row is a MaterialUI ListItemButton with the
// selected commit's set as selected, that the open commit's row has the open bar and a bold title,
// that the refs sit in their column after the title and that clicking a commit reports its hash. With
// the scrolling area given a height, it checks the virtual list draws only the rows in view and a few
// more, calls onNearEnd only once the last drawn row is near the last commit, and scrolls the
// selected commit's row into view. It checks the title, author, date and short hash each show their
// fields in a pinnable tooltip. It checks the fields of a title's tooltip with and without a
// description.
// In test mode it checks the list records its performance marks on a fake of window.performance:
// commit-list:rows-shown once its first rows are drawn, commit-list:page-loaded each time a page
// of commits is added, commit-list:all-loaded once the last page has been read and drawn,
// commit-list:selection-shown once the selected row is drawn and commit-list:commit-clicked when a
// row is clicked.
//

import { act, fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { ICommit } from "../../../../lib/commits";
import { defaultCommitColumns, ICommitColumns } from "../../../../lib/commit-columns";
import { formatDate } from "../../../../lib/date-format";
import { COMMIT_LIST_PADDING_PX, COMMIT_ROW_HEIGHT_PX, CommitList, hashColumnClasses, LATER_PAGE_PLACEHOLDER_ROW_COUNT, lastRowIndex, listEndRow, matchingCommits, openRowClass, openRowClasses, placeholderRowCount, placeholderTitleWidth, scrollAreaHeightPx, titleFields, titleWeightClass } from "../../../../pages/repo-explorer/components/commit-list";
import { FAKE_LIST_HEIGHT_PX, IFakeListLayout, installFakeListLayout } from "../../../fake-list-layout";
import { installFakePerformance, leaveTestMode } from "../../../fake-performance";

//
// A commit to list, with HEAD, a branch and a tag pointing at it.
//
const commit: ICommit = {
    hash: "1111111111111111111111111111111111111111",
    parentHashes: [],
    refs: ["HEAD -> main", "origin/main", "tag: v1.0"],
    authorName: "Ada Author",
    authorEmail: "ada@example.com",
    authorDate: new Date("2026-01-03T09:00:00Z"),
    committerName: "Cy Committer",
    committerEmail: "cy@example.com",
    committerDate: new Date("2026-01-03T09:00:00Z"),
    title: "The first commit",
    description: "",
};

//
// A second commit to list, with no refs.
//
const secondCommit: ICommit = {
    ...commit,
    hash: "2222222222222222222222222222222222222222",
    refs: [],
    title: "The second commit",
};

//
// Every column showing, so the rows show every part of a commit as the list always could.
//
const allColumns: ICommitColumns = {
    badges: true,
    author: true,
    date: true,
    hash: true,
};

//
// Renders the list of both commits with the selected commit, the open commit and the callback, in
// en-US and UTC, with every column showing.
//
function renderList(selectedHash: string | undefined, openHash: string | undefined, onSelectCommit: jest.Mock): HTMLElement {
    const { container } = render(createElement(CommitList, {
        commits: [commit, secondCommit],
        isSearching: false,
        isLoading: false,
        error: undefined,
        hasReadLastPage: false,
        selectedHash,
        openHash,
        dateFormat: {
            locale: "en-US",
            timeZone: "UTC",
        },
        columns: allColumns,
        onSelectCommit,
        onNearEnd: jest.fn(),
    }));
    return container;
}

//
// Makes the count of commits, newest first, each with a hash of its own made from its index and
// the title "Commit <index>".
//
function makeCommits(count: number): ICommit[] {
    return Array.from({
        length: count,
    }, (unusedValue, index) => ({
        ...secondCommit,
        hash: index.toString(16).padStart(40, "0"),
        title: `Commit ${index}`,
    }));
}

//
// The props of a list of the commits with nothing selected, open, loading or failed, in en-US and
// UTC, with the callbacks the test gives.
//
function listProps(commits: ICommit[], onNearEnd: jest.Mock): Parameters<typeof CommitList>[0] {
    return {
        commits,
        isSearching: false,
        isLoading: false,
        error: undefined,
        hasReadLastPage: false,
        selectedHash: undefined,
        openHash: undefined,
        dateFormat: {
            locale: "en-US",
            timeZone: "UTC",
        },
        columns: allColumns,
        onSelectCommit: jest.fn(),
        onNearEnd,
    };
}

//
// The fake layout each test runs with, so the virtual list has a height to draw rows in.
//
let layout: IFakeListLayout;

beforeEach(() => {
    layout = installFakeListLayout();
});

afterEach(() => {
    layout.uninstall();
});

describe("CommitList", () => {
    test("shows each commit's title, then its refs' column, author, date and short hash", () => {
        const container = renderList(undefined, undefined, jest.fn());
        const row = container.querySelector(`[data-id="commit-${commit.hash}"]`);
        expect(row?.children[0].textContent).toBe("The first commit");
        expect(row?.children[1].getAttribute("data-id")).toBe(`commit-refs-${commit.hash}`);
        expect(row?.children[1].textContent).toContain("origin/main");
        expect(row?.children[2].textContent).toBe("Ada Author");
        expect(row?.children[3].textContent).toBe("Jan 3");
        expect(row?.children[4].textContent).toBe("1111111");
        expect(container.querySelector(`[data-id="commit-${secondCommit.hash}"]`)?.textContent).toBe("The second commitAda AuthorJan 32222222");
    });

    test("names the columns in a header row above the scrolling area, lined up with the rows", () => {
        const container = renderList(undefined, undefined, jest.fn());
        const header = container.querySelector("[data-id=\"commit-list-header\"]");
        expect(header?.nextElementSibling?.getAttribute("data-id")).toBe("commit-list-scroll");
        expect(header?.children[0].getAttribute("data-id")).toBe("commit-list-header-message");
        expect(header?.children[0].textContent).toBe("Message");
        expect(header?.children[1].textContent).toBe("");
        expect(header?.children[2].getAttribute("data-id")).toBe("commit-list-header-author");
        expect(header?.children[2].textContent).toBe("Author");
        expect(header?.children[3].getAttribute("data-id")).toBe("commit-list-header-date");
        expect(header?.children[3].textContent).toBe("Date");
        expect(header?.children[4].getAttribute("data-id")).toBe("commit-list-header-hash");
        expect(header?.children[4].textContent).toBe("Hash");
        const row = container.querySelector(`[data-id="commit-${commit.hash}"]`);
        expect(header?.children[1].className).toContain("w-[calc(var(--space-8)*5)]");
        expect(row?.children[1].className).toContain("w-[calc(var(--space-8)*5)]");
        expect(header?.children[2].className).toContain("w-[80px]");
        expect(row?.children[2].className).toContain("w-[80px]");
        expect(header?.children[3].className).toContain("w-[52px]");
        expect(row?.children[3].className).toContain("w-[52px]");
        expect(header?.children[4].className).toBe(hashColumnClasses);
        expect(row?.children[4].className).toContain(hashColumnClasses);
    });

    test("draws each row as a MaterialUI ListItemButton in a list item", () => {
        const container = renderList(undefined, undefined, jest.fn());
        const row = container.querySelector(`[data-id="commit-${commit.hash}"]`);
        expect(row?.tagName).toBe("LI");
        expect(row?.className).toContain("MuiListItemButton-root");
        expect(row?.className).not.toContain("Mui-selected");
        expect(container.querySelector("[data-id=\"commit-list\"]")?.className).toContain("MuiList-root");
    });

    test("shows the selected commit with MaterialUI's selection styling", () => {
        const container = renderList(secondCommit.hash, commit.hash, jest.fn());
        expect(container.querySelector(`[data-id="commit-${secondCommit.hash}"]`)?.className).toContain("Mui-selected");
        expect(container.querySelector(`[data-id="commit-${commit.hash}"]`)?.className).not.toContain("Mui-selected");
    });

    test("marks the open commit's row with the open bar and its title in bold", () => {
        const container = renderList(secondCommit.hash, commit.hash, jest.fn());
        const openRow = container.querySelector(`[data-id="commit-${commit.hash}"]`);
        const otherRow = container.querySelector(`[data-id="commit-${secondCommit.hash}"]`);
        expect(openRow?.className).toContain(openRowClasses);
        expect(openRow?.getAttribute("aria-current")).toBe("true");
        expect(screen.getByText("The first commit").className).toContain("font-[var(--weight-bold)]");
        expect(otherRow?.className).not.toContain(openRowClasses);
        expect(otherRow?.getAttribute("aria-current")).toBeNull();
        expect(screen.getByText("The second commit").className).toContain("font-[var(--weight-normal)]");
    });

    test("shows placeholder rows under the last commit while a later page is read, with the list marked busy", () => {
        const { container } = render(createElement(CommitList, {
            ...listProps([commit], jest.fn()),
            isLoading: true,
        }));
        expect(screen.getByText("The first commit")).toBeTruthy();
        const placeholder = container.querySelector("[data-id=\"commits-placeholder\"]");
        expect(placeholder?.previousElementSibling?.getAttribute("data-id")).toBe("commit-list");
        expect(placeholder?.getAttribute("aria-hidden")).toBe("true");
        expect(placeholder?.querySelectorAll("[data-id=\"commits-placeholder-row\"]").length).toBe(LATER_PAGE_PLACEHOLDER_ROW_COUNT);
        expect(container.querySelector("[data-id=\"commit-list\"]")?.getAttribute("aria-busy")).toBe("true");
        expect(container.querySelector(".MuiCircularProgress-root")).toBeNull();
        expect(screen.queryByText("Loading the commits.")).toBeNull();
    });

    test("fills the visible part of the list with placeholder rows before the first page is read", () => {
        const { container } = render(createElement(CommitList, {
            ...listProps([], jest.fn()),
            isLoading: true,
        }));
        expect(container.querySelectorAll("li").length).toBe(0);
        const rows = container.querySelectorAll("[data-id=\"commits-placeholder-row\"]");
        expect(rows.length).toBe(Math.ceil(FAKE_LIST_HEIGHT_PX / COMMIT_ROW_HEIGHT_PX));
        expect(container.querySelector("[data-id=\"commit-list\"]")?.getAttribute("aria-busy")).toBe("true");
    });

    test("draws each placeholder row the height of a commit row, with grey blocks where the title, author, date and hash go", () => {
        const { container } = render(createElement(CommitList, {
            ...listProps([commit], jest.fn()),
            isLoading: true,
        }));
        const commitRow = container.querySelector(`[data-id="commit-${commit.hash}"]`);
        const row = container.querySelector("[data-id=\"commits-placeholder-row\"]");
        expect(row?.className).toContain("h-[calc(var(--space-8)+var(--space-1))]");
        expect(commitRow?.className).toContain("h-[calc(var(--space-8)+var(--space-1))]");
        const blocks = row?.querySelectorAll(".MuiSkeleton-root");
        expect(blocks?.length).toBe(4);
        expect(row?.children[0].className).toContain("flex-1");
        expect(row?.children[0].firstElementChild?.className).toContain("MuiSkeleton-text");
        expect(row?.children[0].querySelector<HTMLElement>(".MuiSkeleton-text")?.style.width).toBe("80%");
        expect(row?.children[1].className).toContain("w-[calc(var(--space-8)*5)]");
        expect(row?.children[2].className).toContain("w-[80px]");
        expect(row?.children[3].className).toContain("w-[52px]");
        expect(row?.children[4].className).toContain("w-[7ch]");
    });

    test("removes the placeholder rows and the busy mark once the page arrives", () => {
        const props = {
            ...listProps([], jest.fn()),
            isLoading: true,
        };
        const { container, rerender } = render(createElement(CommitList, props));
        expect(container.querySelector("[data-id=\"commits-placeholder\"]")).not.toBeNull();
        rerender(createElement(CommitList, {
            ...props,
            commits: [commit],
            isLoading: false,
        }));
        expect(container.querySelector("[data-id=\"commits-placeholder\"]")).toBeNull();
        expect(container.querySelector("[data-id=\"commit-list\"]")?.getAttribute("aria-busy")).toBe("false");
        expect(screen.getByText("The first commit")).toBeTruthy();
    });

    test("shows an error row under the commits when a page could not be read", () => {
        render(createElement(CommitList, {
            ...listProps([commit], jest.fn()),
            error: "It broke.",
        }));
        expect(screen.getByText("The first commit")).toBeTruthy();
        expect(screen.getByText("It broke.").getAttribute("data-id")).toBe("commits-error");
        expect(document.querySelector("[data-id=\"commits-placeholder\"]")).toBeNull();
    });

    test("shows \"That is every commit.\" under the last commit once the last page has been read", () => {
        const { container } = render(createElement(CommitList, {
            ...listProps([commit, secondCommit], jest.fn()),
            hasReadLastPage: true,
        }));
        const endRow = screen.getByText("That is every commit.");
        expect(endRow.getAttribute("data-id")).toBe("commits-end");
        expect(endRow.className).toContain("text-[var(--color-text-muted)]");
        expect(endRow.className).toContain("text-[length:var(--text-sm)]");
        expect(endRow.className).toContain("px-[var(--space-4)]");
        expect(endRow.className).toContain("py-[var(--space-2)]");
        expect(endRow.className).toContain("min-h-[var(--space-8)]");
        expect(container.querySelector("[data-id=\"commit-list\"]")?.nextElementSibling).toBe(endRow);
        expect(screen.queryByText("There are no commits.")).toBeNull();
    });

    test("shows \"There are no commits.\" for a repo with no commits", () => {
        render(createElement(CommitList, {
            ...listProps([], jest.fn()),
            hasReadLastPage: true,
        }));
        expect(screen.getByText("There are no commits.").getAttribute("data-id")).toBe("commits-none");
        expect(screen.queryByText("That is every commit.")).toBeNull();
        expect(screen.queryByText("Loading the commits.")).toBeNull();
    });

    test("shows no end of list row before the last page has been read", () => {
        render(createElement(CommitList, listProps([commit], jest.fn())));
        expect(screen.queryByText("That is every commit.")).toBeNull();
        expect(screen.queryByText("There are no commits.")).toBeNull();
    });

    test("shows no end of list row while a page is read", () => {
        render(createElement(CommitList, {
            ...listProps([], jest.fn()),
            isLoading: true,
            hasReadLastPage: true,
        }));
        expect(screen.queryByText("That is every commit.")).toBeNull();
        expect(screen.queryByText("There are no commits.")).toBeNull();
    });

    test("shows no end of list row after a read failed", () => {
        render(createElement(CommitList, {
            ...listProps([], jest.fn()),
            error: "It broke.",
            hasReadLastPage: true,
        }));
        expect(screen.getByText("It broke.")).toBeTruthy();
        expect(screen.queryByText("That is every commit.")).toBeNull();
        expect(screen.queryByText("There are no commits.")).toBeNull();
    });

    test("reports the hash of the commit the user clicks", () => {
        const onSelectCommit = jest.fn();
        renderList(undefined, undefined, onSelectCommit);
        fireEvent.click(screen.getByText("The second commit"));
        expect(onSelectCommit).toHaveBeenCalledWith(secondCommit.hash);
    });
});

describe("CommitList virtual list", () => {
    test("draws only the rows in view and a few more, each placed below the one before", () => {
        const commits = makeCommits(200);
        const { container } = render(createElement(CommitList, listProps(commits, jest.fn())));
        expect(screen.getByText("Commit 0")).toBeTruthy();
        expect(screen.queryByText("Commit 199")).toBeNull();
        const rows = container.querySelectorAll("li");
        expect(rows.length).toBeGreaterThan(FAKE_LIST_HEIGHT_PX / COMMIT_ROW_HEIGHT_PX);
        expect(rows.length).toBeLessThan(30);
        expect((rows[1] as HTMLElement).style.transform).toBe(`translateY(${COMMIT_LIST_PADDING_PX + COMMIT_ROW_HEIGHT_PX}px)`);
        expect((container.querySelector("[data-id=\"commit-list\"]") as HTMLElement).style.height).toBe(`${COMMIT_LIST_PADDING_PX * 2 + COMMIT_ROW_HEIGHT_PX * 200}px`);
    });

    test("calls onNearEnd only once the last drawn row is near the last commit", () => {
        const onNearEnd = jest.fn();
        const commits = makeCommits(200);
        const { container } = render(createElement(CommitList, listProps(commits, onNearEnd)));
        expect(onNearEnd).not.toHaveBeenCalled();

        const scrollArea = container.querySelector("[data-id=\"commit-list-scroll\"]") as HTMLElement;
        act(() => {
            scrollArea.scrollTop = COMMIT_ROW_HEIGHT_PX * 190;
            scrollArea.dispatchEvent(new Event("scroll"));
        });
        expect(screen.getByText("Commit 199")).toBeTruthy();
        expect(onNearEnd).toHaveBeenCalled();
    });

    test("calls onNearEnd at once when the commits read do not fill the list", () => {
        const onNearEnd = jest.fn();
        render(createElement(CommitList, listProps(makeCommits(5), onNearEnd)));
        expect(onNearEnd).toHaveBeenCalledTimes(1);
    });

    test("calls onNearEnd for no rows, because the list draws none", () => {
        const onNearEnd = jest.fn();
        render(createElement(CommitList, listProps([], onNearEnd)));
        expect(onNearEnd).not.toHaveBeenCalled();
    });

    test("scrolls the selected commit's row into view by the least amount", () => {
        const commits = makeCommits(200);
        const props = listProps(commits, jest.fn());
        const { rerender } = render(createElement(CommitList, props));
        layout.scrollTo.mockClear();
        act(() => {
            rerender(createElement(CommitList, {
                ...props,
                selectedHash: commits[100].hash,
            }));
        });
        const rowEnd = COMMIT_LIST_PADDING_PX + COMMIT_ROW_HEIGHT_PX * 101;
        expect(layout.scrollTo).toHaveBeenCalledWith({
            top: rowEnd - FAKE_LIST_HEIGHT_PX,
            behavior: "auto",
        });
        expect(screen.getByText("Commit 100")).toBeTruthy();
    });

    test("scrolls nothing for a selected commit the list does not hold", () => {
        const props = listProps(makeCommits(200), jest.fn());
        const { rerender } = render(createElement(CommitList, props));
        layout.scrollTo.mockClear();
        rerender(createElement(CommitList, {
            ...props,
            selectedHash: "ffff",
        }));
        expect(layout.scrollTo).not.toHaveBeenCalled();
    });
});

describe("listEndRow", () => {
    test("picks the end of list row for an empty repo and for every commit read", () => {
        expect(listEndRow(0, false, false, undefined, true)).toEqual({
            dataId: "commits-none",
            text: "There are no commits.",
        });
        expect(listEndRow(3, false, false, undefined, true)).toEqual({
            dataId: "commits-end",
            text: "That is every commit.",
        });
    });

    test("picks the no matches row while a search matches no commit, and no row while it matches some", () => {
        expect(listEndRow(0, true, true, undefined, false)).toEqual({
            dataId: "commits-no-matches",
            text: "No commits read so far match the search.",
        });
        expect(listEndRow(2, true, false, undefined, true)).toBeUndefined();
    });

    test("picks no row while a page is read, after a read failed or before the last page", () => {
        expect(listEndRow(3, false, true, undefined, true)).toBeUndefined();
        expect(listEndRow(0, false, false, "It broke.", true)).toBeUndefined();
        expect(listEndRow(3, false, false, undefined, false)).toBeUndefined();
        expect(listEndRow(0, false, false, undefined, false)).toBeUndefined();
    });
});

describe("lastRowIndex", () => {
    test("picks the index of the last row drawn, or undefined when none is drawn", () => {
        expect(lastRowIndex([])).toBeUndefined();
        expect(lastRowIndex([{
            key: "a",
            index: 3,
            start: 0,
            end: 36,
            size: 36,
            lane: 0,
        }, {
            key: "b",
            index: 4,
            start: 36,
            end: 72,
            size: 36,
            lane: 0,
        }])).toBe(4);
    });
});

describe("placeholderRowCount", () => {
    test("fills the list's height before the first page and shows a few rows under the commits after it", () => {
        expect(placeholderRowCount(0, 360)).toBe(10);
        expect(placeholderRowCount(0, 370)).toBe(11);
        expect(placeholderRowCount(0, 0)).toBe(LATER_PAGE_PLACEHOLDER_ROW_COUNT);
        expect(placeholderRowCount(50, 360)).toBe(LATER_PAGE_PLACEHOLDER_ROW_COUNT);
    });
});

describe("scrollAreaHeightPx", () => {
    test("reads the measured height, or 0 before the virtual list has measured one", () => {
        expect(scrollAreaHeightPx({
            width: 200,
            height: 360,
        })).toBe(360);
        expect(scrollAreaHeightPx(null)).toBe(0);
    });
});

describe("placeholderTitleWidth", () => {
    test("cycles through the title widths, row by row", () => {
        expect(placeholderTitleWidth(0)).toBe("80%");
        expect(placeholderTitleWidth(1)).toBe("65%");
        expect(placeholderTitleWidth(2)).toBe("72%");
        expect(placeholderTitleWidth(3)).toBe("80%");
    });
});

describe("openRowClass", () => {
    test("draws the open bar on an open row and no shadow on any other", () => {
        expect(openRowClass(true)).toBe(openRowClasses);
        expect(openRowClass(false)).toBe("shadow-none");
    });
});

describe("CommitList tooltips", () => {
    test("shows the full and short hash with copy buttons in the short hash's pinnable tooltip", async () => {
        renderList(undefined, undefined, jest.fn());
        fireEvent.mouseOver(screen.getByText("2222222"));
        const tip = await screen.findByText("2222222222222222222222222222222222222222");
        expect(tip.closest("[data-id=\"commit-hash-2222222222222222222222222222222222222222-tip\"]")?.textContent).toBe("Commit hash2222222222222222222222222222222222222222Short hash2222222");
        expect(screen.getByLabelText("Copy commit hash")).toBeTruthy();
        expect(screen.getByLabelText("Copy short hash")).toBeTruthy();
        expect(screen.getByLabelText("Pin the tooltip (P)")).toBeTruthy();
    });

    test("shows the title in the title's pinnable tooltip", async () => {
        renderList(undefined, undefined, jest.fn());
        fireEvent.mouseOver(screen.getByText("The second commit"));
        const tip = await screen.findByText("Title");
        expect(tip.closest("[data-id=\"commit-title-2222222222222222222222222222222222222222-tip\"]")?.textContent).toBe("TitleThe second commit");
    });

    test("shows the author's name and email in the author's pinnable tooltip", async () => {
        renderList(undefined, undefined, jest.fn());
        fireEvent.mouseOver(screen.getAllByText("Ada Author")[1]);
        const tip = await screen.findByText("ada@example.com");
        expect(tip.closest("[data-id=\"commit-author-2222222222222222222222222222222222222222-tip\"]")?.textContent).toBe("AuthorAda AuthorEmailada@example.com");
    });

    test("shows the long date and the ISO 8601 date in the date's pinnable tooltip", async () => {
        renderList(undefined, undefined, jest.fn());
        fireEvent.mouseOver(screen.getAllByText("Jan 3")[1]);
        const tip = await screen.findByText("2026-01-03T09:00:00+00:00");
        expect(tip.closest("[data-id=\"commit-date-2222222222222222222222222222222222222222-tip\"]")?.textContent?.replace(/\s/g, " ")).toBe("WrittenJan 3, 2026, 9:00 AMISO 86012026-01-03T09:00:00+00:00");
    });
});

describe("titleFields", () => {
    test("lists the title alone when the message is only a title", () => {
        expect(titleFields(commit)).toEqual([{
            label: "Title",
            value: "The first commit",
            isCode: false,
            isMultiline: false,
        }]);
    });

    test("lists the title and the description, keeping its line breaks", () => {
        expect(titleFields({
            ...commit,
            description: "First line.\nSecond line.",
        })).toEqual([{
            label: "Title",
            value: "The first commit",
            isCode: false,
            isMultiline: false,
        }, {
            label: "Description",
            value: "First line.\nSecond line.",
            isCode: false,
            isMultiline: true,
        }]);
    });
});

describe("titleWeightClass", () => {
    test("makes the open commit's title bold and the rest normal", () => {
        expect(titleWeightClass(true)).toBe("font-[var(--weight-bold)]");
        expect(titleWeightClass(false)).toBe("font-[var(--weight-normal)]");
    });
});

describe("CommitList performance marks", () => {
    afterEach(() => {
        leaveTestMode();
    });

    test("records commit-list:rows-shown once, when its first rows are on the page, in test mode", () => {
        const fake = installFakePerformance(true);
        const { rerender } = render(createElement(CommitList, listProps([], jest.fn())));
        expect(fake.marks).toEqual([]);
        rerender(createElement(CommitList, listProps(makeCommits(3), jest.fn())));
        expect(fake.marks.map(mark => mark.name)).toEqual([
            "commit-list:rows-shown",
            "commit-list:page-loaded",
        ]);
        rerender(createElement(CommitList, listProps(makeCommits(4), jest.fn())));
        expect(fake.marks.map(mark => mark.name)).toEqual([
            "commit-list:rows-shown",
            "commit-list:page-loaded",
            "commit-list:page-loaded",
        ]);
    });

    test("records commit-list:page-loaded each time a page of commits is added, and not while the list is empty", () => {
        const fake = installFakePerformance(true);
        const { rerender } = render(createElement(CommitList, listProps([], jest.fn())));
        expect(fake.marks.map(mark => mark.name)).not.toContain("commit-list:page-loaded");
        rerender(createElement(CommitList, listProps(makeCommits(2), jest.fn())));
        expect(fake.marks.map(mark => mark.name)).toContain("commit-list:page-loaded");
        rerender(createElement(CommitList, listProps([], jest.fn())));
        expect(fake.marks.filter(mark => mark.name === "commit-list:page-loaded")).toHaveLength(1);
    });

    test("records commit-list:all-loaded once the last page has been read and drawn, in test mode", () => {
        const fake = installFakePerformance(true);
        const { rerender } = render(createElement(CommitList, listProps(makeCommits(3), jest.fn())));
        expect(fake.marks.map(mark => mark.name)).not.toContain("commit-list:all-loaded");
        rerender(createElement(CommitList, {
            ...listProps(makeCommits(3), jest.fn()),
            hasReadLastPage: true,
        }));
        expect(fake.marks.map(mark => mark.name)).toContain("commit-list:all-loaded");
    });

    test("records commit-list:selection-shown once the selected commit's row is drawn, in test mode", () => {
        const fake = installFakePerformance(true);
        const commits = makeCommits(3);
        const { rerender } = render(createElement(CommitList, listProps(commits, jest.fn())));
        expect(fake.marks.map(mark => mark.name)).not.toContain("commit-list:selection-shown");
        rerender(createElement(CommitList, {
            ...listProps(commits, jest.fn()),
            selectedHash: commits[1].hash,
        }));
        expect(fake.marks.map(mark => mark.name)).toContain("commit-list:selection-shown");
    });

    test("records commit-list:commit-clicked when a commit's row is clicked, in test mode", () => {
        const fake = installFakePerformance(true);
        const commits = makeCommits(3);
        const onSelectCommit = jest.fn();
        render(createElement(CommitList, {
            ...listProps(commits, jest.fn()),
            onSelectCommit,
        }));
        fireEvent.click(screen.getByText(commits[0].title));
        expect(fake.marks.map(mark => mark.name)).toContain("commit-list:commit-clicked");
        expect(onSelectCommit).toHaveBeenCalledWith(commits[0].hash);
    });
});

describe("matchingCommits", () => {
    //
    // The locale and time zone the dates are matched in, as the list shows them.
    //
    const dateFormat = {
        locale: "en-US",
        timeZone: "UTC",
    };

    test("matches the title, the ref names as the badges show them, the author's name, the date as shown and the short hash, ignoring case", () => {
        const otherAuthor = {
            ...secondCommit,
            hash: "3333333333333333333333333333333333333333",
            authorName: "Bo Writer",
            authorDate: new Date("2025-06-15T12:00:00Z"),
            title: "Another change",
        };
        const commits = [commit, secondCommit, otherAuthor];
        expect(matchingCommits(commits, "SECOND COMMIT", dateFormat)).toEqual([secondCommit]);
        expect(matchingCommits(commits, "v1.0", dateFormat)).toEqual([commit]);
        expect(matchingCommits(commits, "HEAD ->", dateFormat)).toEqual([]);
        expect(matchingCommits(commits, "bo writer", dateFormat)).toEqual([otherAuthor]);
        expect(formatDate(otherAuthor.authorDate, dateFormat)).toBe("Jun 15");
        expect(matchingCommits(commits, "Jun 15", dateFormat)).toEqual([otherAuthor]);
        expect(matchingCommits(commits, "2222222", dateFormat)).toEqual([secondCommit]);
    });

    test("never matches the description, the author's email or the hash past its short form", () => {
        const described = {
            ...commit,
            description: "Hidden words",
        };
        expect(matchingCommits([described], "hidden", dateFormat)).toEqual([]);
        expect(matchingCommits([described], commit.authorEmail, dateFormat)).toEqual([]);
        expect(matchingCommits([described], commit.hash.slice(7, 20), dateFormat)).toEqual([]);
    });

    test("keeps every commit for an empty search", () => {
        expect(matchingCommits([commit, secondCommit], "", dateFormat)).toEqual([commit, secondCommit]);
    });
});

describe("CommitList search", () => {
    test("shows the no matches row in place of the end of list row while a search matches no commit", () => {
        render(createElement(CommitList, {
            ...listProps([], jest.fn()),
            isSearching: true,
            hasReadLastPage: true,
        }));
        expect(screen.getByText("No commits read so far match the search.").getAttribute("data-id")).toBe("commits-no-matches");
        expect(screen.queryByText("There are no commits.")).toBeNull();
    });
});

describe("CommitList columns", () => {
    test("with no saved choice shows the badges and hides the author, date and short hash in every row and the header", () => {
        const { container } = render(createElement(CommitList, {
            ...listProps([commit, secondCommit], jest.fn()),
            columns: defaultCommitColumns,
        }));
        const row = container.querySelector(`[data-id="commit-${commit.hash}"]`);
        expect(row?.children[0].textContent).toBe("The first commit");
        expect(row?.children[0].className).toContain("flex-1");
        expect(row?.children[1].getAttribute("data-id")).toBe(`commit-refs-${commit.hash}`);
        expect(row?.children.length).toBe(2);
        expect(container.querySelector(`[data-id="commit-author-${commit.hash}-tip"]`)).toBeNull();
        expect(container.querySelector(`[data-id="commit-date-${commit.hash}-tip"]`)).toBeNull();
        expect(container.querySelector(`[data-id="commit-hash-${commit.hash}"]`)).toBeNull();
        const header = container.querySelector("[data-id=\"commit-list-header\"]");
        expect(header?.children.length).toBe(2);
        expect(container.querySelector("[data-id=\"commit-list-header-author\"]")).toBeNull();
        expect(container.querySelector("[data-id=\"commit-list-header-date\"]")).toBeNull();
        expect(container.querySelector("[data-id=\"commit-list-header-hash\"]")).toBeNull();
    });

    test("hides the badges' column and shows a column the switch turns on", () => {
        const { container } = render(createElement(CommitList, {
            ...listProps([commit], jest.fn()),
            columns: {
                badges: false,
                author: true,
                date: false,
                hash: false,
            },
        }));
        const row = container.querySelector(`[data-id="commit-${commit.hash}"]`);
        expect(row?.children.length).toBe(2);
        expect(container.querySelector(`[data-id="commit-refs-${commit.hash}"]`)).toBeNull();
        expect(row?.children[1].textContent).toBe("Ada Author");
        expect(row?.children[1].className).toContain("w-[80px]");
        const header = container.querySelector("[data-id=\"commit-list-header\"]");
        expect(header?.children.length).toBe(2);
        expect(header?.children[1].getAttribute("data-id")).toBe("commit-list-header-author");
    });

    test("draws the placeholder row's blocks only for the columns that show", () => {
        const { container } = render(createElement(CommitList, {
            ...listProps([commit], jest.fn()),
            isLoading: true,
            columns: {
                badges: false,
                author: false,
                date: true,
                hash: false,
            },
        }));
        const row = container.querySelector("[data-id=\"commits-placeholder-row\"]");
        expect(row?.querySelectorAll(".MuiSkeleton-root").length).toBe(2);
        expect(row?.children.length).toBe(2);
        expect(row?.children[1].className).toContain("w-[52px]");
    });
});
