//
// Keeps which branches the commit pane shows and which branch its options drop-down has selected,
// and works out the ref names the commit list reads its pages from, so the user can hide and show
// branches while the pane is open.
//

//
// Which branches the commit pane hides and which one the drop-down has selected.
//
export interface IBranchVisibility {
    // The full ref names of the hidden branches. Every branch is visible while it is empty.
    hiddenRefNames: string[];

    // The full ref name of the branch whose row the user clicked, or undefined while no row is
    // selected, when "Show only this branch" is disabled.
    selectedRefName: string | undefined;
}

//
// Every branch visible and no row selected: how the commit pane starts each time it opens.
//
export const allBranchesVisible: IBranchVisibility = {
    hiddenRefNames: [],
    selectedRefName: undefined,
};

//
// The prefixes git puts before the names of local and remote-tracking branches in their full ref
// names, which the drop-down takes off to show a branch as git branch names it.
//
const BRANCH_REF_PREFIXES = ["refs/heads/", "refs/remotes/"];

//
// Works out the name the drop-down shows for a branch: its full ref name without `refs/heads/` or
// `refs/remotes/`, as in "main" or "origin/main".
//
export function branchName(refName: string): string {
    for (const prefix of BRANCH_REF_PREFIXES) {
        if (refName.startsWith(prefix)) {
            return refName.slice(prefix.length);
        }
    }
    return refName;
}

//
// Checks whether the branch is shown in the commit list.
//
export function isBranchVisible(visibility: IBranchVisibility, refName: string): boolean {
    return !visibility.hiddenRefNames.includes(refName);
}

//
// Checks whether the branch's toggle can hide it: only while another of the listed branches is
// visible, so the list always reads at least one branch.
//
export function canHideBranch(visibility: IBranchVisibility, refNames: string[], refName: string): boolean {
    return refNames.some(listed => listed !== refName && isBranchVisible(visibility, listed));
}

//
// Hides the branch when it is visible and shows it when it is hidden, as its toggle does. A branch
// that canHideBranch refuses stays visible.
//
export function toggleBranchVisible(visibility: IBranchVisibility, refNames: string[], refName: string): IBranchVisibility {
    if (!isBranchVisible(visibility, refName)) {
        return {
            ...visibility,
            hiddenRefNames: visibility.hiddenRefNames.filter(hidden => hidden !== refName),
        };
    }
    if (!canHideBranch(visibility, refNames, refName)) {
        return visibility;
    }
    return {
        ...visibility,
        hiddenRefNames: [...visibility.hiddenRefNames, refName],
    };
}

//
// Selects the branch whose row the user clicked, for "Show only this branch".
//
export function selectBranch(visibility: IBranchVisibility, refName: string): IBranchVisibility {
    return {
        ...visibility,
        selectedRefName: refName,
    };
}

//
// Hides every listed branch but the selected one, and shows the selected one. With no branch
// selected the visibility stays as it is, because the button is disabled then.
//
export function showOnlySelectedBranch(visibility: IBranchVisibility, refNames: string[]): IBranchVisibility {
    const selectedRefName = visibility.selectedRefName;
    if (selectedRefName === undefined) {
        return visibility;
    }
    return {
        ...visibility,
        hiddenRefNames: refNames.filter(refName => refName !== selectedRefName),
    };
}

//
// Shows every branch, keeping the selected row.
//
export function showAllBranches(visibility: IBranchVisibility): IBranchVisibility {
    return {
        ...visibility,
        hiddenRefNames: [],
    };
}

//
// Works out the ref names the commit list reads its pages from: undefined while every branch is
// visible, so the list reads every branch and HEAD as it does by default, or else the listed
// branches that are visible.
//
export function visibleRefNames(visibility: IBranchVisibility, refNames: string[]): string[] | undefined {
    if (visibility.hiddenRefNames.length === 0) {
        return undefined;
    }
    return refNames.filter(refName => isBranchVisible(visibility, refName));
}
