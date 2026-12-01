//
// Keeps which branches the commit pane shows and which branch its options drop-down has selected,
// and the ref names the commit list reads its pages from, so the user can hide and show branches
// while the pane is open.
//

//
// Which branches the commit pane shows and which one the drop-down has selected.
//
export interface IBranchVisibility {
    // The full ref names of the visible branches, which the commit list reads its pages from, or
    // undefined while every branch is visible, when the list reads every branch and HEAD.
    shownRefNames: string[] | undefined;

    // The full ref name of the branch whose row the user clicked, or undefined while no row is
    // selected, when "Show only this branch" is disabled.
    selectedRefName: string | undefined;
}

//
// Every branch visible and no row selected: how the commit pane starts each time the Commits link
// opens it.
//
export const allBranchesVisible: IBranchVisibility = {
    shownRefNames: undefined,
    selectedRefName: undefined,
};

//
// The prefix git puts before the name of a local branch in its full ref name. It is used to build
// a local branch's ref name and to take that prefix off again for the drop-down.
//
const LOCAL_BRANCH_REF_PREFIX = "refs/heads/";

//
// Works out the visibility the commit pane starts with: every branch visible when the Commits link
// opens it, or only the local branch and that branch's row selected when the branch opens it, so
// the pane opened from a branch lists only the branch's commits and its drop-down shows that.
//
export function initialBranchVisibility(branch: string | undefined): IBranchVisibility {
    if (branch === undefined) {
        return allBranchesVisible;
    }
    const refName = `${LOCAL_BRANCH_REF_PREFIX}${branch}`;
    return {
        shownRefNames: [refName],
        selectedRefName: refName,
    };
}

//
// The visibility the user chose in the commit pane's options, with the repo details pane's link
// that had opened the pane when they chose it.
//
export interface ILinkBranchVisibility {
    // The link that had opened the commit pane, the Commits link or a branch's link, or undefined.
    link: string | undefined;

    // The visibility chosen while that link was open.
    visibility: IBranchVisibility;
}

//
// Picks the visibility the commit pane shows for the open link: the one chosen while that link was
// open, or else the one initialBranchVisibility gives the link's branch. So a link that has just
// opened reads its first page with its own visibility, never the one the last link left.
//
export function branchVisibilityOfLink(chosen: ILinkBranchVisibility, link: string | undefined, branch: string | undefined): IBranchVisibility {
    if (chosen.link === link) {
        return chosen.visibility;
    }
    return initialBranchVisibility(branch);
}

//
// Works out the name the drop-down shows for a branch: its full ref name without `refs/heads/` or
// `refs/remotes/`, the prefixes git puts before local and remote-tracking branch names, as in
// "main" or "origin/main".
//
export function branchName(refName: string): string {
    for (const prefix of [LOCAL_BRANCH_REF_PREFIX, "refs/remotes/"]) {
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
    if (visibility.shownRefNames === undefined) {
        return true;
    }
    return visibility.shownRefNames.includes(refName);
}

//
// Checks whether the branch's toggle can hide it: only while another of the listed branches is
// visible, so the list always reads at least one branch.
//
export function canHideBranch(visibility: IBranchVisibility, refNames: string[], refName: string): boolean {
    return refNames.some(listed => listed !== refName && isBranchVisible(visibility, listed));
}

//
// Hides the branch when it is visible and shows it when it is hidden, as its toggle does. Once
// every listed branch is visible again, the list reads every branch and HEAD, as when the pane
// opened from the Commits link. A branch that canHideBranch refuses stays visible.
//
export function toggleBranchVisible(visibility: IBranchVisibility, refNames: string[], refName: string): IBranchVisibility {
    if (visibility.shownRefNames !== undefined && !visibility.shownRefNames.includes(refName)) {
        const shownRefNames = [...visibility.shownRefNames, refName];
        if (refNames.every(listed => shownRefNames.includes(listed))) {
            return showAllBranches(visibility);
        }
        return {
            ...visibility,
            shownRefNames,
        };
    }
    if (!canHideBranch(visibility, refNames, refName)) {
        return visibility;
    }
    return {
        ...visibility,
        shownRefNames: (visibility.shownRefNames ?? refNames).filter(shown => shown !== refName),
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
// Shows only the selected branch. With no branch selected the visibility stays as it is, because
// the button is disabled then.
//
export function showOnlySelectedBranch(visibility: IBranchVisibility): IBranchVisibility {
    const selectedRefName = visibility.selectedRefName;
    if (selectedRefName === undefined) {
        return visibility;
    }
    return {
        ...visibility,
        shownRefNames: [selectedRefName],
    };
}

//
// Shows every branch, keeping the selected row.
//
export function showAllBranches(visibility: IBranchVisibility): IBranchVisibility {
    return {
        ...visibility,
        shownRefNames: undefined,
    };
}
