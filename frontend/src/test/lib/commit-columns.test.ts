//
// Tests the commit list's columns: that the badges show and the author, date and short hash do not
// with no saved choice, that each column keeps its key path in Graft's state file, that a saved
// boolean is the column's shown state and any other value leaves the column as it starts by
// default, and that each column's switch in the options drop-down is named with a line saying what
// the column shows.
//

import { commitColumnLabels, commitColumnOrder, commitColumnStateKey, defaultCommitColumns, savedCommitColumn } from "../../lib/commit-columns";

describe("defaultCommitColumns", () => {
    test("shows the badges and hides the author, date and short hash with no saved choice", () => {
        expect(defaultCommitColumns).toEqual({
            badges: true,
            author: false,
            date: false,
            hash: false,
        });
    });
});

describe("commitColumnOrder", () => {
    test("lists the columns in the order they show in a row", () => {
        expect(commitColumnOrder).toEqual(["badges", "author", "date", "hash"]);
    });
});

describe("commitColumnStateKey", () => {
    test("keeps every column's key under commits.columns", () => {
        expect(commitColumnStateKey("badges")).toBe("commits.columns.badges");
        expect(commitColumnStateKey("author")).toBe("commits.columns.author");
        expect(commitColumnStateKey("date")).toBe("commits.columns.date");
        expect(commitColumnStateKey("hash")).toBe("commits.columns.hash");
    });
});

describe("savedCommitColumn", () => {
    test("takes the saved value when the state file holds a boolean", () => {
        expect(savedCommitColumn(true, false)).toBe(true);
        expect(savedCommitColumn(false, true)).toBe(false);
    });

    test("falls back to the column's default for any other value", () => {
        expect(savedCommitColumn(undefined, true)).toBe(true);
        expect(savedCommitColumn(undefined, false)).toBe(false);
        expect(savedCommitColumn("true", false)).toBe(false);
        expect(savedCommitColumn(1, true)).toBe(true);
        expect(savedCommitColumn(null, false)).toBe(false);
        expect(savedCommitColumn({
            badges: true,
        }, true)).toBe(true);
    });
});

describe("commitColumnLabels", () => {
    test("names each column's switch with a line saying what the column shows, in the order the columns show", () => {
        expect(commitColumnLabels).toEqual([
            {
                column: "badges",
                label: "Badges",
                detail: "The branches and tags on each commit.",
            },
            {
                column: "author",
                label: "Author",
                detail: "Who wrote the commit.",
            },
            {
                column: "date",
                label: "Date",
                detail: "When the commit was written.",
            },
            {
                column: "hash",
                label: "Short sha",
                detail: "The commit's short hash.",
            },
        ]);
    });
});