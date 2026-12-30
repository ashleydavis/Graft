//
// Tests the columns of Graft's tables: what each table's columns are and how they are named, the
// key paths their choices and widths take in Graft's state file, the choices a table starts with
// and the one a column falls back to when the state file holds no choice for it, the width a drag
// or a key press moves a column to and where each stops, the values read back from the state file,
// which columns show, the style each column's cells take and the fault a call for a column the
// table does not have reports.
//

import { changesTableColumns, clampColumnWidth, columnById, columnChoice, columnStyle, columnWidthPx, commitTableColumns, defaultColumnChoice, defaultColumnChoices, draggedColumnWidth, isColumnShown, savedColumnShown, savedColumnWidth, shownColumns, steppedColumnWidth, tableColumnChoicesKey, tableColumnWidthKey } from "../../lib/table-columns";

//
// A column of the commit list, narrow enough to test the limits against.
//
const authorColumn = commitTableColumns.find(column => column.id === "author");
expect(authorColumn).toBeDefined();
if (!authorColumn) {
    throw new Error("the commit list has no author column");
}

describe("commitTableColumns", () => {
    test("names every column of the commit list in the order the row shows them, each with what it shows", () => {
        expect(commitTableColumns.map(({ id, label, detail }) => ({
            id,
            label,
            detail,
        }))).toEqual([
            {
                id: "message",
                label: "Message",
                detail: "The commit's title.",
            },
            {
                id: "badges",
                label: "Badges",
                detail: "The branches and tags on each commit.",
            },
            {
                id: "author",
                label: "Author",
                detail: "Who wrote the commit.",
            },
            {
                id: "date",
                label: "Date",
                detail: "When the commit was written.",
            },
            {
                id: "hash",
                label: "Hash",
                detail: "The commit's short hash.",
            },
        ]);
    });

    test("starts the message taking the room the other columns leave and gives every other column a width of its own", () => {
        expect(commitTableColumns.map(({ id, defaultWidthPx }) => ({
            id,
            defaultWidthPx,
        }))).toEqual([
            {
                id: "message",
                defaultWidthPx: undefined,
            },
            {
                id: "badges",
                defaultWidthPx: 160,
            },
            {
                id: "author",
                defaultWidthPx: 80,
            },
            {
                id: "date",
                defaultWidthPx: 52,
            },
            {
                id: "hash",
                defaultWidthPx: 60,
            },
        ]);
    });

    test("shows the message and the badges with no saved choice and hides the author, the date and the short hash", () => {
        expect(commitTableColumns.map(({ id, defaultShown }) => ({
            id,
            defaultShown,
        }))).toEqual([
            {
                id: "message",
                defaultShown: true,
            },
            {
                id: "badges",
                defaultShown: true,
            },
            {
                id: "author",
                defaultShown: false,
            },
            {
                id: "date",
                defaultShown: false,
            },
            {
                id: "hash",
                defaultShown: false,
            },
        ]);
    });

    test("keeps every column inside limits it can be dragged within", () => {
        for (const column of commitTableColumns) {
            expect(column.minWidthPx).toBeLessThan(column.maxWidthPx);
        }
    });
});

describe("changesTableColumns", () => {
    test("names every column of the file lists in the order the row shows them, each with what it shows", () => {
        expect(changesTableColumns.map(({ id, label, detail }) => ({
            id,
            label,
            detail,
        }))).toEqual([
            {
                id: "status",
                label: "Status",
                detail: "How the file changed, as git's one letter status.",
            },
            {
                id: "file",
                label: "File",
                detail: "The file's icon and its path from the root of the repo.",
            },
        ]);
    });

    test("starts the status hidden at a width of its own and the file taking the room it leaves", () => {
        expect(changesTableColumns.map(({ id, defaultShown, defaultWidthPx }) => ({
            id,
            defaultShown,
            defaultWidthPx,
        }))).toEqual([
            {
                id: "status",
                defaultShown: false,
                defaultWidthPx: 64,
            },
            {
                id: "file",
                defaultShown: true,
                defaultWidthPx: undefined,
            },
        ]);
    });
});

describe("tableColumnChoicesKey", () => {
    test("keeps every column's choice under the table's own columns", () => {
        expect(tableColumnChoicesKey("commits", "badges")).toBe("commits.columns.badges");
        expect(tableColumnChoicesKey("changes", "file")).toBe("changes.columns.file");
    });
});

describe("tableColumnWidthKey", () => {
    test("keeps every column's width under the table's own widths, apart from its choice", () => {
        expect(tableColumnWidthKey("commits", "author")).toBe("commits.widths.author");
        expect(tableColumnWidthKey("changes", "status")).toBe("changes.widths.status");
    });
});

describe("defaultColumnChoice", () => {
    test("shows the column as its definition sets and leaves its width to the column", () => {
        expect(defaultColumnChoice(authorColumn)).toEqual({
            shown: false,
            widthPx: undefined,
        });
    });
});

describe("defaultColumnChoices", () => {
    test("makes a choice for every column of the table, keyed by the column's id", () => {
        expect(defaultColumnChoices(changesTableColumns)).toEqual({
            status: {
                shown: false,
                widthPx: undefined,
            },
            file: {
                shown: true,
                widthPx: undefined,
            },
        });
    });
});

describe("columnChoice", () => {
    test("takes the saved choice when the table holds one", () => {
        const choices = {
            author: {
                shown: true,
                widthPx: 120,
            },
        };
        expect(columnChoice(choices, authorColumn)).toEqual({
            shown: true,
            widthPx: 120,
        });
    });

    test("falls back to the column's own choice when the table holds none, so a column added after a run still shows", () => {
        expect(columnChoice({}, authorColumn)).toEqual({
            shown: false,
            widthPx: undefined,
        });
    });
});

describe("clampColumnWidth", () => {
    test("keeps a width inside the column's limits and rounds it to a whole pixel", () => {
        expect(clampColumnWidth(80, authorColumn)).toBe(80);
        expect(clampColumnWidth(10.4, authorColumn)).toBe(40);
        expect(clampColumnWidth(39, authorColumn)).toBe(40);
        expect(clampColumnWidth(4000, authorColumn)).toBe(400);
    });
});

describe("draggedColumnWidth", () => {
    test("moves the column's right edge with the pointer", () => {
        expect(draggedColumnWidth(80, 300, 350, authorColumn)).toBe(130);
        expect(draggedColumnWidth(80, 300, 260, authorColumn)).toBe(40);
    });

    test("stops at the column's limits", () => {
        expect(draggedColumnWidth(80, 300, 0, authorColumn)).toBe(40);
        expect(draggedColumnWidth(80, 300, 9000, authorColumn)).toBe(400);
    });
});

describe("steppedColumnWidth", () => {
    test("makes Left and Right move the column a step narrower or wider", () => {
        expect(steppedColumnWidth(80, "ArrowLeft", authorColumn)).toBe(72);
        expect(steppedColumnWidth(80, "ArrowRight", authorColumn)).toBe(88);
    });

    test("stops at the column's limits", () => {
        expect(steppedColumnWidth(40, "ArrowLeft", authorColumn)).toBe(40);
        expect(steppedColumnWidth(400, "ArrowRight", authorColumn)).toBe(400);
    });

    test("leaves any other key alone", () => {
        expect(steppedColumnWidth(80, "ArrowUp", authorColumn)).toBeUndefined();
        expect(steppedColumnWidth(80, "Enter", authorColumn)).toBeUndefined();
    });
});

describe("savedColumnShown", () => {
    test("takes the saved value when the state file holds a boolean", () => {
        expect(savedColumnShown(true, false)).toBe(true);
        expect(savedColumnShown(false, true)).toBe(false);
    });

    test("falls back to the column's default for any other value", () => {
        expect(savedColumnShown(undefined, true)).toBe(true);
        expect(savedColumnShown(undefined, false)).toBe(false);
        expect(savedColumnShown("true", false)).toBe(false);
        expect(savedColumnShown(1, true)).toBe(true);
        expect(savedColumnShown(null, false)).toBe(false);
    });
});

describe("savedColumnWidth", () => {
    test("takes a saved number inside the column's limits, in case the file was edited outside Graft", () => {
        expect(savedColumnWidth(120, authorColumn)).toBe(120);
        expect(savedColumnWidth(4000, authorColumn)).toBe(400);
        expect(savedColumnWidth(2, authorColumn)).toBe(40);
    });

    test("leaves the width to the column for any value that is not a number", () => {
        expect(savedColumnWidth(undefined, authorColumn)).toBeUndefined();
        expect(savedColumnWidth("120", authorColumn)).toBeUndefined();
        expect(savedColumnWidth(null, authorColumn)).toBeUndefined();
    });
});

describe("shownColumns", () => {
    test("picks the columns that show, in the order the table lists them", () => {
        const choices = {
            message: {
                shown: true,
                widthPx: undefined,
            },
            badges: {
                shown: false,
                widthPx: undefined,
            },
            author: {
                shown: true,
                widthPx: undefined,
            },
            date: {
                shown: false,
                widthPx: undefined,
            },
            hash: {
                shown: false,
                widthPx: undefined,
            },
        };
        expect(shownColumns(commitTableColumns, choices).map(column => column.id)).toEqual(["message", "author"]);
    });
});

describe("isColumnShown", () => {
    test("reads whether the column shows from the choices", () => {
        const choices = defaultColumnChoices(commitTableColumns);
        expect(isColumnShown(choices, "message")).toBe(true);
        expect(isColumnShown(choices, "author")).toBe(false);
    });
});

describe("columnById", () => {
    test("picks the column the id names", () => {
        expect(columnById(commitTableColumns, "hash").label).toBe("Hash");
    });

    test("throws for a column the table does not have, naming the fault and the columns it does have", () => {
        expect(() => columnById(changesTableColumns, "author")).toThrow("Graft was asked for the author column, which the table does not have. Its columns are: status, file.");
    });
});

describe("columnWidthPx", () => {
    test("takes the width the resize handle set over the column's own", () => {
        const choices = {
            author: {
                shown: true,
                widthPx: 120,
            },
        };
        expect(columnWidthPx(authorColumn, choices)).toBe(120);
    });

    test("falls back to the column's own width when no handle set one", () => {
        expect(columnWidthPx(authorColumn, {})).toBe(80);
    });

    test("is undefined for the column that takes the room the other columns leave", () => {
        expect(columnWidthPx(commitTableColumns[0], {})).toBeUndefined();
    });
});

describe("columnStyle", () => {
    test("gives a column a width of its own that neither grows nor shrinks", () => {
        expect(columnStyle(authorColumn, {})).toEqual({
            flexGrow: 0,
            flexShrink: 0,
            flexBasis: "80px",
            width: "80px",
        });
    });

    test("gives a column whose handle set a width that width", () => {
        expect(columnStyle(authorColumn, {
            author: {
                shown: true,
                widthPx: 120,
            },
        })).toEqual({
            flexGrow: 0,
            flexShrink: 0,
            flexBasis: "120px",
            width: "120px",
        });
    });

    test("gives the column that takes the room the other columns leave all of it, and never less than its own limit", () => {
        expect(columnStyle(commitTableColumns[0], {})).toEqual({
            flexGrow: 1,
            flexShrink: 1,
            flexBasis: "auto",
            width: "120px",
            minWidth: "120px",
        });
    });
});
