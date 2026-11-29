//
// Tests the visible branch state of the commit pane's options: hiding and showing a branch, keeping
// at least one visible, selecting a row, showing only the selected branch and showing them all,
// the names the drop-down shows and the ref names the commit list reads from.
//

import { allBranchesVisible, branchName, canHideBranch, IBranchVisibility, isBranchVisible, selectBranch, showAllBranches, showOnlySelectedBranch, toggleBranchVisible, visibleRefNames } from "../../lib/branch-visibility";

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

describe("toggleBranchVisible", () => {
    test("every branch starts visible with no row selected", () => {
        expect(allBranchesVisible.hiddenRefNames).toEqual([]);
        expect(allBranchesVisible.selectedRefName).toBeUndefined();
        for (const refName of refNames) {
            expect(isBranchVisible(allBranchesVisible, refName)).toBe(true);
        }
    });

    test("hides a visible branch and shows it again", () => {
        const hidden = toggleBranchVisible(allBranchesVisible, refNames, "refs/heads/other");
        expect(hidden.hiddenRefNames).toEqual(["refs/heads/other"]);
        expect(isBranchVisible(hidden, "refs/heads/other")).toBe(false);
        expect(isBranchVisible(hidden, "refs/heads/main")).toBe(true);

        const shown = toggleBranchVisible(hidden, refNames, "refs/heads/other");
        expect(shown.hiddenRefNames).toEqual([]);
        expect(isBranchVisible(shown, "refs/heads/other")).toBe(true);
    });

    test("keeps the last visible branch visible", () => {
        const visibility: IBranchVisibility = {
            hiddenRefNames: ["refs/heads/main", "refs/heads/other"],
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
    test("hides every other branch and shows the selected one", () => {
        const visibility: IBranchVisibility = {
            hiddenRefNames: ["refs/heads/other"],
            selectedRefName: "refs/heads/other",
        };
        const only = showOnlySelectedBranch(visibility, refNames);
        expect(only.hiddenRefNames).toEqual(["refs/heads/main", "refs/remotes/origin/main"]);
        expect(only.selectedRefName).toBe("refs/heads/other");
        expect(visibleRefNames(only, refNames)).toEqual(["refs/heads/other"]);
    });

    test("changes nothing with no row selected", () => {
        expect(showOnlySelectedBranch(allBranchesVisible, refNames)).toBe(allBranchesVisible);
    });
});

describe("showAllBranches", () => {
    test("shows every branch and keeps the selected row", () => {
        const visibility: IBranchVisibility = {
            hiddenRefNames: ["refs/heads/main", "refs/heads/other"],
            selectedRefName: "refs/remotes/origin/main",
        };
        const all = showAllBranches(visibility);
        expect(all.hiddenRefNames).toEqual([]);
        expect(all.selectedRefName).toBe("refs/remotes/origin/main");
    });
});

describe("visibleRefNames", () => {
    test("is undefined while every branch is visible, so the list reads every branch and HEAD", () => {
        expect(visibleRefNames(allBranchesVisible, refNames)).toBeUndefined();
    });

    test("lists the visible branches in their order while one is hidden", () => {
        const hidden = toggleBranchVisible(allBranchesVisible, refNames, "refs/heads/other");
        expect(visibleRefNames(hidden, refNames)).toEqual(["refs/heads/main", "refs/remotes/origin/main"]);
    });
});
