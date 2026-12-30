//
// Tests the "Commit details" pane: renders it with a commit and checks that it is headed "Commit
// details" and shows the commit's title in bold, its description when there is one, its author,
// committer, dates, hash and parents, that the close button reports it and that its border is in
// the style guide's active pane colour while it is active. It also checks the copy buttons of the
// title, the description and the hash, the parents' label and text, the Refs row of the branches
// and tags pointing at the commit, and that it shows one "Author" row in place of the "Authored"
// and "Committed" rows only when the committer is the author at the same date and time.
//

import { act, fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { ICommit } from "../../../../lib/commits";
import { activePaneClasses } from "../../../../pages/repo-explorer/components/active-pane-style";
import { CommitInfoPane, isCommittedByAuthor, parentSeparator, parentsLabel, refsLabel, shownRefs } from "../../../../pages/repo-explorer/components/commit-info-pane";

//
// The hash of the commit the pane shows.
//
const commitHash = "1111111111111111111111111111111111111111";

//
// Builds the commit the pane shows, with the parents and the description.
//
function commitWith(parentHashes: string[], description: string): ICommit {
    return {
        hash: commitHash,
        parentHashes,
        refs: [],
        authorName: "Ada Author",
        authorEmail: "ada@example.com",
        authorDate: new Date("2026-01-03T09:00:00Z"),
        committerName: "Cy Committer",
        committerEmail: "cy@example.com",
        committerDate: new Date("2026-01-03T09:00:01Z"),
        title: "Change the note",
        description,
    };
}

//
// Builds the commit the pane shows, with no parents or description and the refs as git log's %D
// names them.
//
function commitWithRefs(refs: string[]): ICommit {
    return {
        ...commitWith([], ""),
        refs,
    };
}

//
// Builds a commit by Ada Author with the committer's name, email and date the test gives, so each
// test can make one of the three differ from the author's.
//
function commitByAuthor(changes: { committerName: string; committerEmail: string; committerDate: Date }): ICommit {
    return {
        ...commitWith(["2222222222222222222222222222222222222222"], ""),
        committerName: changes.committerName,
        committerEmail: changes.committerEmail,
        committerDate: changes.committerDate,
    };
}

//
// Renders the pane for the commit, active or not, with the close callback, in en-US and UTC.
//
function renderPane(commit: ICommit, isActive: boolean, onClose: jest.Mock): void {
    render(createElement(CommitInfoPane, {
        commit,
        isActive,
        isMaximised: false,
        onToggleMaximise: jest.fn(),
        isCollapsed: false,
        onToggleCollapse: jest.fn(),
        dateFormat: {
            locale: "en-US",
            timeZone: "UTC",
        },
        onClose,
    }));
}

//
// Finds the element with the data-id, failing the test when the pane does not show it.
//
function elementWithDataId(dataId: string): Element {
    const element = document.querySelector(`[data-id="${dataId}"]`);
    expect(element).not.toBeNull();

    //
    // The cast is safe because the expect above fails the test on null, and a type guard cannot
    // narrow it because Jest's expect does not narrow the type.
    //
    return element as Element;
}

//
// Turns every kind of space in the text into a plain space. Node's ICU puts a narrow no-break
// space before AM and PM where Bun's puts a plain one, so the tests compare times with this to get
// the same result whichever runs them.
//
function plainSpaces(text: string | null | undefined): string {
    return (text ?? "").replace(/\s/g, " ");
}

describe("CommitInfoPane", () => {
    test("is headed Commit details", () => {
        renderPane(commitWith([], ""), false, jest.fn());
        expect(elementWithDataId("commit-info-heading").textContent).toBe("Commit details");
        expect(elementWithDataId("commit-info-pane").getAttribute("aria-label")).toBe("Full commit details");
    });

    test("shows the commit's title in bold, its description, author, committer, dates, hash and parent", () => {
        renderPane(commitWith(["2222222222222222222222222222222222222222"], "The note now says\nwhat the second note is."), false, jest.fn());
        expect(elementWithDataId("commit-details-title").textContent).toBe("Change the note");
        expect(elementWithDataId("commit-details-title").className).toContain("font-[var(--weight-bold)]");
        expect(elementWithDataId("commit-details-description").textContent).toBe("The note now says\nwhat the second note is.");
        expect(plainSpaces(elementWithDataId("commit-details-author").textContent)).toBe("Ada Author <ada@example.com>Jan 3, 2026, 9:00 AM");
        expect(plainSpaces(elementWithDataId("commit-details-committer").textContent)).toBe("Cy Committer <cy@example.com>Jan 3, 2026, 9:00 AM");
        expect(elementWithDataId("commit-details-hash").textContent).toBe(commitHash);
        expect(elementWithDataId("commit-details-parents").textContent).toBe("2222222");
        expect(elementWithDataId("commit-details-parents").previousElementSibling?.textContent).toBe("Parent");
        expect(elementWithDataId("commit-details-author").previousElementSibling?.textContent).toBe("Authored");
        expect(elementWithDataId("commit-details-committer").previousElementSibling?.textContent).toBe("Committed");
        expect(elementWithDataId("commit-details-hash").previousElementSibling?.textContent).toBe("Hash");
    });

    test("shows no description when the message is only a title, and says the first commit has no parents", () => {
        renderPane(commitWith([], ""), false, jest.fn());
        expect(document.querySelector("[data-id=\"commit-details-description\"]")).toBeNull();
        expect(elementWithDataId("commit-details-parents").textContent).toBe("None, this is the first commit");
        expect(elementWithDataId("commit-details-parents").previousElementSibling?.textContent).toBe("Parents");
    });

    test("shows a merge commit's parents as their short hashes", () => {
        renderPane(commitWith(["2222222222222222222222222222222222222222", "3333333333333333333333333333333333333333"], ""), false, jest.fn());
        expect(elementWithDataId("commit-details-parents").textContent).toBe("2222222  3333333");
    });

    test("draws its border in the style guide's active pane colour while it is active", () => {
        renderPane(commitWith([], ""), true, jest.fn());
        expect(elementWithDataId("commit-info-pane").className).toContain(activePaneClasses);
    });

    test("keeps its grey border while it is not active", () => {
        renderPane(commitWith([], ""), false, jest.fn());
        expect(elementWithDataId("commit-info-pane").className).not.toContain(activePaneClasses);
    });

    test("reports that the user closed it", () => {
        const onClose = jest.fn();
        renderPane(commitWith([], ""), false, onClose);
        fireEvent.click(elementWithDataId("commit-info-close"));
        expect(onClose).toHaveBeenCalledTimes(1);
    });
});

//
// Puts a fake clipboard on the navigator whose writeText is the mock, because jsdom has none.
//
function installFakeClipboard(writeText: jest.Mock): void {
    Object.defineProperty(navigator, "clipboard", {
        value: {
            writeText,
        },
        configurable: true,
    });
}

//
// Clicks the copy button with the data-id and waits for the copy to finish.
//
async function clickCopyButton(dataId: string): Promise<void> {
    await act(async () => {
        fireEvent.click(elementWithDataId(dataId));
    });
}

describe("CommitInfoPane copy buttons", () => {
    test("puts a copy button named Copy summary at the right of the title, which copies the title and shows the tick", async () => {
        const writeText = jest.fn().mockResolvedValue(undefined);
        installFakeClipboard(writeText);
        renderPane(commitWith([], "The note now says\nwhat the second note is."), false, jest.fn());
        const button = elementWithDataId("commit-details-copy-summary");
        expect(button.getAttribute("aria-label")).toBe("Copy summary");
        expect(button.previousElementSibling?.getAttribute("data-id")).toBe("commit-details-title");
        await clickCopyButton("commit-details-copy-summary");
        expect(writeText).toHaveBeenCalledWith("Change the note");
        expect(button.getAttribute("aria-label")).toBe("Copied");
        expect(elementWithDataId("commit-details-copy-summary-copied").getAttribute("data-icon")).toBe("check");
    });

    test("puts a copy button named Copy description at the right of the description, which copies the whole description", async () => {
        const writeText = jest.fn().mockResolvedValue(undefined);
        installFakeClipboard(writeText);
        renderPane(commitWith([], "The note now says\nwhat the second note is."), false, jest.fn());
        const button = elementWithDataId("commit-details-copy-description");
        expect(button.getAttribute("aria-label")).toBe("Copy description");
        expect(button.previousElementSibling?.getAttribute("data-id")).toBe("commit-details-description");
        await clickCopyButton("commit-details-copy-description");
        expect(writeText).toHaveBeenCalledWith("The note now says\nwhat the second note is.");
        expect(button.getAttribute("aria-label")).toBe("Copied");
    });

    test("shows no Copy description button when the message is only a title", () => {
        renderPane(commitWith([], ""), false, jest.fn());
        expect(document.querySelector("[data-id=\"commit-details-copy-description\"]")).toBeNull();
        expect(document.querySelector("[data-id=\"commit-details-copy-summary\"]")).not.toBeNull();
    });

    test("puts a copy button named Copy hash after the full hash, which copies the full hash", async () => {
        const writeText = jest.fn().mockResolvedValue(undefined);
        installFakeClipboard(writeText);
        renderPane(commitWith([], ""), false, jest.fn());
        const button = elementWithDataId("commit-details-copy-hash");
        expect(button.getAttribute("aria-label")).toBe("Copy hash");
        expect(button.previousElementSibling?.textContent).toBe(commitHash);
        expect(elementWithDataId("commit-details-hash").contains(button)).toBe(true);
        await clickCopyButton("commit-details-copy-hash");
        expect(writeText).toHaveBeenCalledWith(commitHash);
        expect(button.getAttribute("aria-label")).toBe("Copied");
    });
});

describe("CommitInfoPane tooltips", () => {
    test("shows each parent's full hash with a copy button in the parent's tooltip", async () => {
        renderPane(commitWith(["2222222222222222222222222222222222222222", "3333333333333333333333333333333333333333"], ""), false, jest.fn());
        fireEvent.mouseOver(elementWithDataId("commit-details-parent-3333333333333333333333333333333333333333"));
        const tip = await screen.findByText("3333333333333333333333333333333333333333");
        expect(tip.closest("[data-id=\"commit-details-parent-3333333333333333333333333333333333333333-tip\"]")?.textContent).toBe("Parent hash3333333333333333333333333333333333333333");
        expect(screen.getByLabelText("Copy parent hash")).toBeTruthy();
    });

    test("shows the author's and committer's full name and email in a tooltip on the line cut short", async () => {
        renderPane(commitWith([], ""), false, jest.fn());
        fireEvent.mouseOver(elementWithDataId("commit-details-committer-name"));
        const tip = await screen.findByText("Cy Committer <cy@example.com>");
        expect(tip.getAttribute("data-id")).toBe("commit-details-committer-name-tip");
    });
});

describe("CommitInfoPane collapse and maximise", () => {
    test("shows a collapse button, a maximise button and a close button in that order", () => {
        renderPane(commitWith([], ""), false, jest.fn());
        const collapse = elementWithDataId("commit-info-pane-collapse");
        expect(collapse.nextElementSibling?.getAttribute("data-id")).toBe("commit-info-maximise");
        expect(elementWithDataId("commit-info-maximise").nextElementSibling?.getAttribute("data-id")).toBe("commit-info-close");
    });

    test("draws the strip with Commit details down it in its place while it is collapsed and reports a click on its restore button", () => {
        const onToggleCollapse = jest.fn();
        render(createElement(CommitInfoPane, {
            commit: commitWith([], ""),
            isActive: true,
            isMaximised: false,
            onToggleMaximise: jest.fn(),
            isCollapsed: true,
            onToggleCollapse,
            dateFormat: {
                locale: "en-US",
                timeZone: "UTC",
            },
            onClose: jest.fn(),
        }));
        expect(document.querySelector("[data-id=\"commit-info-pane\"]")).toBeNull();
        expect(elementWithDataId("commit-info-pane-strip-title").textContent).toBe("Commit details");
        fireEvent.click(elementWithDataId("commit-info-pane-restore"));
        expect(onToggleCollapse).toHaveBeenCalledTimes(1);
    });

    test("fills the repo explorer and offers to restore the panes while it is maximised, with no collapse button", () => {
        const onToggleMaximise = jest.fn();
        render(createElement(CommitInfoPane, {
            commit: commitWith([], ""),
            isActive: true,
            isMaximised: true,
            onToggleMaximise,
            isCollapsed: false,
            onToggleCollapse: jest.fn(),
            dateFormat: {
                locale: "en-US",
                timeZone: "UTC",
            },
            onClose: jest.fn(),
        }));
        expect(document.querySelector("[data-id=\"commit-info-pane-collapse\"]")).toBeNull();
        fireEvent.click(elementWithDataId("commit-info-maximise"));
        expect(onToggleMaximise).toHaveBeenCalledTimes(1);
    });
});

describe("CommitInfoPane author and committer", () => {
    test("shows one Author row with the name, the email and the date when the committer is the author at the same time", () => {
        renderPane(commitByAuthor({
            committerName: "Ada Author",
            committerEmail: "ada@example.com",
            committerDate: new Date("2026-01-03T09:00:00Z"),
        }), false, jest.fn());
        expect(elementWithDataId("commit-details-author-label").textContent).toBe("Author");
        expect(plainSpaces(elementWithDataId("commit-details-author").textContent)).toBe("Ada Author <ada@example.com>Jan 3, 2026, 9:00 AM");
        expect(document.querySelector("[data-id=\"commit-details-committer\"]")).toBeNull();
        expect(document.querySelector("[data-id=\"commit-details-committer-label\"]")).toBeNull();
    });

    test("shows the Authored and Committed rows when the committer's name differs", () => {
        renderPane(commitByAuthor({
            committerName: "Cy Committer",
            committerEmail: "ada@example.com",
            committerDate: new Date("2026-01-03T09:00:00Z"),
        }), false, jest.fn());
        expect(elementWithDataId("commit-details-author-label").textContent).toBe("Authored");
        expect(elementWithDataId("commit-details-committer-label").textContent).toBe("Committed");
        expect(plainSpaces(elementWithDataId("commit-details-committer").textContent)).toBe("Cy Committer <ada@example.com>Jan 3, 2026, 9:00 AM");
    });

    test("shows the Authored and Committed rows when the committer's email differs", () => {
        renderPane(commitByAuthor({
            committerName: "Ada Author",
            committerEmail: "ada@work.example.com",
            committerDate: new Date("2026-01-03T09:00:00Z"),
        }), false, jest.fn());
        expect(elementWithDataId("commit-details-author-label").textContent).toBe("Authored");
        expect(elementWithDataId("commit-details-committer-label").textContent).toBe("Committed");
        expect(plainSpaces(elementWithDataId("commit-details-committer").textContent)).toBe("Ada Author <ada@work.example.com>Jan 3, 2026, 9:00 AM");
    });

    test("shows the Authored and Committed rows when the committer's date differs", () => {
        renderPane(commitByAuthor({
            committerName: "Ada Author",
            committerEmail: "ada@example.com",
            committerDate: new Date("2026-01-04T10:00:00Z"),
        }), false, jest.fn());
        expect(elementWithDataId("commit-details-author-label").textContent).toBe("Authored");
        expect(elementWithDataId("commit-details-committer-label").textContent).toBe("Committed");
        expect(plainSpaces(elementWithDataId("commit-details-committer").textContent)).toBe("Ada Author <ada@example.com>Jan 4, 2026, 10:00 AM");
    });
});

describe("isCommittedByAuthor", () => {
    test("is true only when the name, the email and the date and time all match", () => {
        const sameDate = new Date("2026-01-03T09:00:00Z");
        expect(isCommittedByAuthor(commitByAuthor({
            committerName: "Ada Author",
            committerEmail: "ada@example.com",
            committerDate: sameDate,
        }))).toBe(true);
        expect(isCommittedByAuthor(commitByAuthor({
            committerName: "Cy Committer",
            committerEmail: "ada@example.com",
            committerDate: sameDate,
        }))).toBe(false);
        expect(isCommittedByAuthor(commitByAuthor({
            committerName: "Ada Author",
            committerEmail: "cy@example.com",
            committerDate: sameDate,
        }))).toBe(false);
        expect(isCommittedByAuthor(commitByAuthor({
            committerName: "Ada Author",
            committerEmail: "ada@example.com",
            committerDate: new Date("2026-01-03T09:00:01Z"),
        }))).toBe(false);
    });
});

describe("parentsLabel", () => {
    test("labels one parent Parent and none or several Parents", () => {
        expect(parentsLabel([])).toBe("Parents");
        expect(parentsLabel(["2222222222222222222222222222222222222222"])).toBe("Parent");
        expect(parentsLabel(["2222222222222222222222222222222222222222", "3333333333333333333333333333333333333333"])).toBe("Parents");
    });
});

describe("parentSeparator", () => {
    test("is nothing before the first parent and two spaces before each other", () => {
        expect(parentSeparator(0)).toBe("");
        expect(parentSeparator(1)).toBe("  ");
        expect(parentSeparator(2)).toBe("  ");
    });
});

describe("CommitInfoPane refs", () => {
    test("starts the facts with a Ref row for one branch", () => {
        renderPane(commitWithRefs(["feature"]), false, jest.fn());
        const refs = elementWithDataId("commit-details-refs");
        expect(refs.previousElementSibling?.textContent).toBe("Ref");
        expect(refs.textContent).toBe("feature");
        expect(refs.parentElement?.firstElementChild?.textContent).toBe("Ref");
    });

    test("labels several branches Refs and draws each in git's order as the commit list does, with its kind's icon", () => {
        renderPane(commitWithRefs(["HEAD -> main", "origin/main", "feature"]), false, jest.fn());
        const refs = elementWithDataId("commit-details-refs");
        expect(refs.previousElementSibling?.textContent).toBe("Refs");
        const chips = Array.from(refs.querySelectorAll(".MuiChip-root"));
        expect(chips.map(chip => chip.textContent)).toEqual(["main", "origin/main", "feature"]);
        expect(chips[0].className).toContain("MuiChip-filled");
        expect(chips[0].className).toContain("MuiChip-colorPrimary");
        expect(chips[0].querySelector("svg")?.getAttribute("data-icon")).toBe("code-branch");
        expect(chips[1].className).toContain("MuiChip-outlined");
        expect(chips[1].className).toContain("MuiChip-colorInfo");
        expect(chips[1].querySelector("svg")?.getAttribute("data-icon")).toBe("cloud");
        expect(chips[2].className).toContain("MuiChip-outlined");
        expect(chips[2].className).toContain("MuiChip-colorPrimary");
        expect(chips[2].querySelector("svg")?.getAttribute("data-icon")).toBe("code-branch");
    });

    test("wraps the badges onto more lines when they do not fit", () => {
        renderPane(commitWithRefs(["main", "feature"]), false, jest.fn());
        expect(elementWithDataId("commit-details-refs").firstElementChild?.className).toContain("flex-wrap");
    });

    test("starts the facts with a Ref row for one tag, named without \"tag: \" and with the tag icon", () => {
        renderPane(commitWithRefs(["tag: v1.0"]), false, jest.fn());
        const refs = elementWithDataId("commit-details-refs");
        expect(refs.previousElementSibling?.textContent).toBe("Ref");
        const chips = Array.from(refs.querySelectorAll(".MuiChip-root"));
        expect(chips.map(chip => chip.textContent)).toEqual(["v1.0"]);
        expect(chips[0].className).toContain("MuiChip-outlined");
        expect(chips[0].className).toContain("MuiChip-colorWarning");
        expect(chips[0].querySelector("svg")?.getAttribute("data-icon")).toBe("tag");
    });

    test("has no Refs row for a commit no ref points at", () => {
        renderPane(commitWithRefs([]), false, jest.fn());
        expect(document.querySelector("[data-id=\"commit-details-refs\"]")).toBeNull();
    });

    test("draws branch and tag badges together in git's order and counts every badge in the label", () => {
        renderPane(commitWithRefs(["HEAD", "tag: v1.0", "origin/main", "main", "tag: v2.0"]), false, jest.fn());
        const refs = elementWithDataId("commit-details-refs");
        expect(refs.previousElementSibling?.textContent).toBe("Refs");
        const chips = Array.from(refs.querySelectorAll(".MuiChip-root"));
        expect(chips.map(chip => chip.textContent)).toEqual(["v1.0", "origin/main", "main", "v2.0"]);
        expect(chips[0].className).toContain("MuiChip-outlined");
        expect(chips[0].className).toContain("MuiChip-colorWarning");
        expect(chips[1].className).toContain("MuiChip-outlined");
        expect(chips[1].className).toContain("MuiChip-colorInfo");
        expect(chips[2].className).toContain("MuiChip-outlined");
        expect(chips[2].className).toContain("MuiChip-colorPrimary");
        expect(chips[3].className).toContain("MuiChip-outlined");
        expect(chips[3].className).toContain("MuiChip-colorWarning");
    });

    test("leaves out a detached HEAD from an otherwise ref-less commit's row", () => {
        renderPane(commitWithRefs(["HEAD"]), false, jest.fn());
        expect(document.querySelector("[data-id=\"commit-details-refs\"]")).toBeNull();
    });
});

describe("shownRefs", () => {
    test("keeps the branches and tags in git's order and leaves out a detached HEAD", () => {
        expect(shownRefs(["HEAD", "tag: v1.0", "origin/main", "main", "tag: v2.0"])).toEqual(["tag: v1.0", "origin/main", "main", "tag: v2.0"]);
        expect(shownRefs(["HEAD -> main", "feature"])).toEqual(["HEAD -> main", "feature"]);
        expect(shownRefs([])).toEqual([]);
    });
});

describe("refsLabel", () => {
    test("labels one ref Ref and several Refs, branches and tags alike", () => {
        expect(refsLabel(["main"])).toBe("Ref");
        expect(refsLabel(["tag: v1.0"])).toBe("Ref");
        expect(refsLabel(["main", "feature"])).toBe("Refs");
        expect(refsLabel(["main", "tag: v1.0"])).toBe("Refs");
    });
});
