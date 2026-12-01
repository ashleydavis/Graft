//
// Tests the visible branch state of the commit pane's options: how the pane starts from the
// Commits link and from a branch, hiding and showing a branch, keeping at least one visible,
// selecting a row, showing only the selected branch and showing them all, the names the drop-down
// shows and the ref names the commit list reads from.
//

import { allBranchesVisible, branchName, branchVisibilityOfLink, canHideBranch, IBranchVisibility, initialBranchVisibility, isBranchVisible, selectBranch, showAllBranches, showOnlySelectedBranch, toggleBranchVisible } from "../../lib/branch-visibility";

//
// The branches of a repo with main, other and the remote-tracking branch origin/main.
//
const refNames = ["refs/heads/main", "refs/heads/other", "refs/remotes/origin/main"];

describe("branchName", () => {
    test("takes refs/heads/ or refs/remotes/ off the full ref name", () => {
        expect(branchName("refs/heads/main")).toBe("main");
        expect(branchName("refs/heads/feature/x")).toBe("feature/x");
        expect(branchName("refs/remotes/origin/main")).toBe("origin/main");
    });

    test("leaves any other ref name as it is", () => {
        expect(branchName("refs/tags/v1")).toBe("refs/tags/v1");
    });
});

describe("initialBranchVisibility", () => {
    test("shows every branch with no row selected when the Commits link opens the pane", () => {
        expect(initialBranchVisibility(undefined)).toBe(allBranchesVisible);
        expect(allBranchesVisible.shownRefNames).toBeUndefined();
        expect(allBranchesVisible.selectedRefName).toBeUndefined();
        for (const refName of refNames) {
            expect(isBranchVisible(allBranchesVisible, refName)).toBe(true);
        }
    });

    test("shows only the local branch, with its row selected, when a branch opens the pane", () => {
        const visibility = initialBranchVisibility("feature/x");
        expect(visibility.shownRefNames).toEqual(["refs/heads/feature/x"]);
        expect(visibility.selectedRefName).toBe("refs/heads/feature/x");
        expect(isBranchVisible(visibility, "refs/heads/feature/x")).toBe(true);
        expect(isBranchVisible(visibility, "refs/heads/main")).toBe(false);
    });
});

describe("branchVisibilityOfLink", () => {
    test("gives the visibility chosen while the open link was open", () => {
        const visibility = showOnlySelectedBranch(selectBranch(allBranchesVisible, "refs/heads/other"));
        expect(branchVisibilityOfLink({
            link: "commits",
            visibility,
        }, "commits", undefined)).toBe(visibility);
    });

    test("gives the link's own starting visibility when another link was open when it was chosen", () => {
        const chosen = {
            link: "commits",
            visibility: showOnlySelectedBranch(selectBranch(allBranchesVisible, "refs/heads/other")),
        };
        expect(branchVisibilityOfLink(chosen, "branch:main", "main")).toEqual(initialBranchVisibility("main"));
        expect(branchVisibilityOfLink({
            link: "branch:main",
            visibility: initialBranchVisibility("main"),
        }, "commits", undefined)).toBe(allBranchesVisible);
    });
});

describe("toggleBranchVisible", () => {
    test("hides a visible branch and shows it again, reading every branch and HEAD once all show", () => {
        const hidden = toggleBranchVisible(allBranchesVisible, refNames, "refs/heads/other");
        expect(hidden.shownRefNames).toEqual(["refs/heads/main", "refs/remotes/origin/main"]);
        expect(isBranchVisible(hidden, "refs/heads/other")).toBe(false);
        expect(isBranchVisible(hidden, "refs/heads/main")).toBe(true);

        const shown = toggleBranchVisible(hidden, refNames, "refs/heads/other");
        expect(shown.shownRefNames).toBeUndefined();
        expect(isBranchVisible(shown, "refs/heads/other")).toBe(true);
    });

    test("shows a hidden branch alongside the visible ones while another stays hidden", () => {
        const visibility = initialBranchVisibility("main");
        const shown = toggleBranchVisible(visibility, refNames, "refs/heads/other");
        expect(shown.shownRefNames).toEqual(["refs/heads/main", "refs/heads/other"]);
        expect(shown.selectedRefName).toBe("refs/heads/main");
    });

    test("hides a branch among the visible ones it was given", () => {
        const visibility: IBranchVisibility = {
            shownRefNames: ["refs/heads/main", "refs/heads/other"],
            selectedRefName: undefined,
        };
        expect(toggleBranchVisible(visibility, refNames, "refs/heads/other").shownRefNames).toEqual(["refs/heads/main"]);
    });

    test("keeps the last visible branch visible", () => {
        const visibility: IBranchVisibility = {
            shownRefNames: ["refs/remotes/origin/main"],
            selectedRefName: undefined,
        };
        expect(canHideBranch(visibility, refNames, "refs/remotes/origin/main")).toBe(false);
        expect(toggleBranchVisible(visibility, refNames, "refs/remotes/origin/main")).toBe(visibility);
        expect(canHideBranch(visibility, refNames, "refs/heads/main")).toBe(true);
    });

    test("keeps the selected row", () => {
        const selected = selectBranch(allBranchesVisible, "refs/heads/main");
        expect(toggleBranchVisible(selected, refNames, "refs/heads/other").selectedRefName).toBe("refs/heads/main");
    });
});

describe("showOnlySelectedBranch", () => {
    test("shows only the selected branch", () => {
        const visibility: IBranchVisibility = {
            shownRefNames: ["refs/heads/main", "refs/remotes/origin/main"],
            selectedRefName: "refs/heads/other",
        };
        const only = showOnlySelectedBranch(visibility);
        expect(only.shownRefNames).toEqual(["refs/heads/other"]);
        expect(only.selectedRefName).toBe("refs/heads/other");
    });

    test("keeps the visibility as it is with no row selected", () => {
        expect(showOnlySelectedBranch(allBranchesVisible)).toBe(allBranchesVisible);
    });
});

describe("showAllBranches", () => {
    test("shows every branch and keeps the selected row", () => {
        const visibility: IBranchVisibility = {
            shownRefNames: ["refs/remotes/origin/main"],
            selectedRefName: "refs/remotes/origin/main",
        };
        const all = showAllBranches(visibility);
        expect(all.shownRefNames).toBeUndefined();
        expect(all.selectedRefName).toBe("refs/remotes/origin/main");
    });
});
