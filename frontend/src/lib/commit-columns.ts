//
// The columns of the commit list the user shows or hides from the commit pane's options drop-down:
// which ones they are, which show with no saved choice, the key path each keeps in Graft's state
// file and what each switch in the drop-down is named.
//

//
// A column of the commit list the user can show or hide.
export type CommitColumn = "badges" | "author" | "date" | "hash";

//
// Which columns of the commit list show.
export interface ICommitColumns {
    // The ref badges.
    badges: boolean;

    // The author's name.
    author: boolean;

    // The date the commit was written.
    date: boolean;

    // The short hash.
    hash: boolean;
}

//
// The columns the commit list shows with no saved choice: the badges, and no author, no date and no
// short hash.
export const defaultCommitColumns: ICommitColumns = {
    badges: true,
    author: false,
    date: false,
    hash: false,
};

//
// The columns in the order they show in a row, and the order the options drop-down lists their
// switches in.
export const commitColumnOrder: CommitColumn[] = ["badges", "author", "date", "hash"];

//
// The key path in Graft's state file of whether one column shows. The columns' keys sit under
// `commits.columns`, so the state file keeps them together.
export function commitColumnStateKey(column: CommitColumn): string {
    return `commits.columns.${column}`;
}

//
// Picks whether a column shows from the value the state file holds for it: the saved value when it
// is a boolean and `fallback` for any other value, so a missing or unreadable value leaves the
// column as it starts by default.
export function savedCommitColumn(value: unknown, fallback: boolean): boolean {
    if (typeof value === "boolean") {
        return value;
    }
    return fallback;
}

//
// One column's switch in the options drop-down: the column it shows or hides, its name and a line
// saying what the column shows.
export interface IColumnLabel {
    // The column the switch shows or hides.
    column: CommitColumn;

    // The column's name.
    label: string;

    // What the column shows.
    detail: string;
}

//
// The columns' switches in the options drop-down, in the order the columns show in a row, each
// named as the style guide's commit columns are.
export const commitColumnLabels: IColumnLabel[] = [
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
];