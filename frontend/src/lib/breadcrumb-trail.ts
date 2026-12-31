//
// Works out the breadcrumb trail the top bar shows for each of Graft's pages: the steps from the
// repo to the page being shown, or a step for each pane open in the repo explorer. It also works
// out which steps are drop-downs of their siblings, how each step's text is shortened and how many
// steps collapse into one when the trail has too little room.
//

import { BRANCHES_LINK, CHANGES_LINK, COMMIT_DETAILS_PATH, COMMITS_LINK, IRepoExplorerState, linkBranch, tagNameOfLink } from "./repo-explorer";

//
// One page a drop-down step can switch to.
//
export interface ITrailOption {
    // The page's name.
    label: string;

    // The path of the page on the router.
    path: string;

    // The data-id of the option in the drop-down.
    dataId: string;

    // Whether it is the page being shown, which the drop-down ticks.
    isSelected: boolean;
}

//
// One step of the trail.
//
export interface ITrailStep {
    // The full text of the step, before it is shortened.
    label: string;

    // The text of the step's tooltip, which is always given in full.
    tooltip: string;

    // The data-id of the step.
    dataId: string;

    // The pages the step can switch to, its own among them. A step with none is plain text,
    // because it has no sibling to switch to.
    options: ITrailOption[];
}

//
// A page in a group of the left sidebar.
//
interface IGroupPage {
    // The page's name.
    label: string;

    // The path of the page on the router.
    path: string;

    // The name of the page in data-ids.
    id: string;
}

//
// The pages of the left sidebar's group of pages about the app itself, in the sidebar's order.
// They are siblings, so the trail's step for one of them is a drop-down of them all.
//
const APP_GROUP_PAGES: IGroupPage[] = [
    {
        label: "Help",
        path: "/help",
        id: "help",
    },
    {
        label: "About",
        path: "/about",
        id: "about",
    },
];

//
// A page of the left sidebar with no sibling to switch to.
//
interface ISinglePage {
    // The text of the page's step.
    label: string;

    // The path of the page on the router.
    path: string;

    // Whether the page shows the open repo, so the repo's step and the pane steps follow its own.
    isRepoPage: boolean;
}

//
// The pages whose trail step is plain text, because each has no sibling page in the left
// sidebar. The welcome page is the page of the app Graft opens on. The repo explorer is the only
// page about the repo. Its step is "Local", for the local file system its first pane, the directory
// browser pane, shows.
//
const SINGLE_PAGES: ISinglePage[] = [
    {
        label: "Welcome",
        path: "/",
        isRepoPage: false,
    },
    {
        label: "Local",
        path: "/repo-explorer",
        isRepoPage: true,
    },
];

//
// The most characters a step shows. The rules for the trail cut a longer step to this length with
// an ellipsis, so a long name cannot push the rest of the top bar aside.
//
const STEP_LABEL_LENGTH_MAX = 18;

//
// The data-id of the step for the page being shown, which the trail draws as the page's title. The
// smoke tests find that step by this data-id.
//
export const PAGE_STEP_DATA_ID = "breadcrumb-page";

//
// The data-id of the branch pane's step, "breadcrumb-pane-" and the pane's name as every pane
// step's data-id is. explorerPaneSteps gives it to the branch's step and clipStepLabel checks for
// it, to show the branch's name in full.
//
export const BRANCH_STEP_DATA_ID = "breadcrumb-pane-branch";

//
// The width of the collapsed step in pixels: the style guide's small icon button, a square of
// --icon-md (14px) plus --space-3 (12px), as graft-theme.ts sizes it. The trail measures its steps
// only while every step shows, before the collapsed step is drawn, so its width comes from the
// tokens.
//
export const COLLAPSED_STEP_WIDTH_PX = 14 + 12;

//
// The widths of a trail drawn in full, which collapsedStepCount works out the collapsed steps
// from.
//
export interface ITrailWidths {
    // The width of each step in pixels, in the trail's order, with its text as the step shows it.
    stepWidthsPx: number[];

    // The room in pixels between two steps, which the chevron and its margins take.
    separatorWidthPx: number;
}

//
// Works out the width in pixels of the trail drawn in full: every step and the chevron between
// each two.
//
export function trailFullWidthPx(widths: ITrailWidths): number {
    let widthPx = widths.separatorWidthPx * Math.max(0, widths.stepWidthsPx.length - 1);
    for (const stepWidthPx of widths.stepWidthsPx) {
        widthPx += stepWidthPx;
    }
    return widthPx;
}

//
// Works out the least width in pixels the trail keeps in the top bar: the whole trail when it fits
// the room it has, or all of that room when it does not, so the steps it shows have that room.
//
export function trailMinWidthPx(widths: ITrailWidths, roomPx: number): number {
    return Math.min(trailFullWidthPx(widths), roomPx);
}

//
// Works out how many of the steps after the first the trail collapses into one step, so the
// trail fits trailWidthPx on one line. It collapses none when the trail fits. Otherwise it
// collapses the steps after the first one at a time, so the steps nearest the page being shown
// stay longest, and stops at the first count that fits. The first and last steps never collapse,
// so when even every step between them collapsed does not fit, it returns that count and the
// steps left are cut short to fit.
//
export function collapsedStepCount(widths: ITrailWidths, trailWidthPx: number): number {
    const stepCount = widths.stepWidthsPx.length;
    let shownWidthPx = trailFullWidthPx(widths);
    if (shownWidthPx <= trailWidthPx) {
        return 0;
    }
    shownWidthPx += COLLAPSED_STEP_WIDTH_PX + widths.separatorWidthPx;
    let collapsedCount = 0;
    while (collapsedCount < stepCount - 2) {
        shownWidthPx -= widths.stepWidthsPx[1 + collapsedCount] + widths.separatorWidthPx;
        collapsedCount += 1;
        if (shownWidthPx <= trailWidthPx) {
            return collapsedCount;
        }
    }
    return collapsedCount;
}

//
// Works out the trail for the page at the path. While a repo is open the Help and About pages'
// trails start with it, by its folder's name with its full path in the tooltip. Graft has one repo
// open at a time, so the repo step has no sibling to switch to and is plain text. While no repo is
// open they start with the page. The two pages share the app's group, so their step is a drop-down
// of both. The welcome page is Graft's start page, the same whichever repo is open, so its trail is
// its own step alone and reads as a page of the app. The repo explorer page's trail has a step for
// each open pane, in the order the page shows them. Its own step, "Local", stands for its first
// pane, the directory browser pane. While a repo is open the repo step follows it and stands for
// the repo details pane, then the pane steps the page gives, one for each pane open to the right of
// the repo details pane, so the trail ends with the rightmost pane. The welcome page and the repo
// explorer page each have no sibling to switch to, so their step is plain text. Any other path gets
// the repo step only.
//
export function pageTrail(pathname: string, repoPath: string | undefined, paneSteps: ITrailStep[]): ITrailStep[] {
    console.assert(pathname.startsWith("/"), `The router's paths start with "/", so the path "${pathname}" is a bug.`);
    console.assert(paneSteps.every(step => step.dataId !== PAGE_STEP_DATA_ID), "A pane step has the page step's data-id, so the trail would have two page steps.");
    const repoSteps: ITrailStep[] = [];
    if (repoPath) {
        repoSteps.push({
            label: repoName(repoPath),
            tooltip: repoPath,
            dataId: "breadcrumb-repo",
            options: [],
        });
    }
    const appPage = APP_GROUP_PAGES.find(page => page.path === pathname);
    if (appPage) {
        return [
            ...repoSteps,
            {
                label: appPage.label,
                tooltip: appPage.label,
                dataId: PAGE_STEP_DATA_ID,
                options: APP_GROUP_PAGES.map(page => ({
                    label: page.label,
                    path: page.path,
                    dataId: `breadcrumb-option-${page.id}`,
                    isSelected: page.path === pathname,
                })),
            },
        ];
    }
    const singlePage = SINGLE_PAGES.find(page => page.path === pathname);
    if (singlePage) {
        const pageStep: ITrailStep = {
            label: singlePage.label,
            tooltip: singlePage.label,
            dataId: PAGE_STEP_DATA_ID,
            options: [],
        };
        if (singlePage.isRepoPage) {
            if (!repoPath) {
                return [
                    pageStep,
                ];
            }
            return [
                pageStep,
                ...repoSteps,
                ...paneSteps,
            ];
        }
        else {
            return [
                pageStep,
            ];
        }
    }
    return repoSteps;
}

//
// Works out the steps for the panes open in the repo explorer to the right of its repo details
// pane, in the order the page shows them, for pageTrail to put after the repo's step. The commit
// pane's step is "Commits" and the changes pane's is "Changes", as the repo details pane's links
// name them. The Branches pane's step is "Branches" and the branch pane's step after it is the
// branch's name, as its title shows it, with the branch's full ref name in its tooltip, so a branch
// and a tag of the same name differ. The commit details pane's step is the commit's short hash, as
// the commit pane shows it, with the full hash in its tooltip. A file pane's step is the file's
// name, with its path in the tooltip, and the "Commit details" pane, open in the file pane's place,
// has a "Commit details" step. The changes pane's file pane shows only while its file is listed, so
// the page gives that file's path, or undefined while the pane is closed. The tag pane's step is the
// tag's name, with the tag's full ref name in its tooltip.
//
export function explorerPaneSteps(state: IRepoExplorerState, changedFilePath: string | undefined): ITrailStep[] {
    const steps: ITrailStep[] = [];
    if (state.openList === BRANCHES_LINK) {
        steps.push({
            label: "Branches",
            tooltip: "Branches",
            dataId: "breadcrumb-pane-branches",
            options: [],
        });
    }
    if (state.openLink === COMMITS_LINK) {
        steps.push({
            label: "Commits",
            tooltip: "Commits",
            dataId: "breadcrumb-pane-commits",
            options: [],
        });
    }
    const branchName = linkBranch(state.openLink);
    if (branchName !== undefined) {
        steps.push({
            label: branchName,
            tooltip: `refs/heads/${branchName}`,
            dataId: BRANCH_STEP_DATA_ID,
            options: [],
        });
    }
    if (state.openHash !== undefined) {
        steps.push({
            label: state.openHash.slice(0, 7),
            tooltip: state.openHash,
            dataId: "breadcrumb-pane-commit",
            options: [],
        });
        if (state.openPath === COMMIT_DETAILS_PATH) {
            steps.push({
                label: "Commit details",
                tooltip: "Commit details",
                dataId: "breadcrumb-pane-commit-details",
                options: [],
            });
        }
        else {
            if (state.openPath !== undefined) {
                steps.push(fileStep(state.openPath));
            }
        }
    }
    if (state.openLink === CHANGES_LINK) {
        steps.push({
            label: "Changes",
            tooltip: "Changes",
            dataId: "breadcrumb-pane-changes",
            options: [],
        });
        if (changedFilePath !== undefined) {
            steps.push(fileStep(changedFilePath));
        }
    }
    const tagName = tagNameOfLink(state.openLink);
    if (tagName !== undefined) {
        steps.push({
            label: tagName,
            tooltip: `refs/tags/${tagName}`,
            dataId: "breadcrumb-pane-tag",
            options: [],
        });
    }
    return steps;
}

//
// Makes the step for a file pane, for explorerPaneSteps: the file's name, as the file pane's title
// shows it, with its path in the tooltip so a file in a directory can be told apart. Git separates
// the directories of a path with "/" on every platform, so the name is what follows the last one.
//
export function fileStep(path: string): ITrailStep {
    return {
        label: path.slice(path.lastIndexOf("/") + 1),
        tooltip: path,
        dataId: "breadcrumb-pane-file",
        options: [],
    };
}

//
// The repo's name, which is the name of its folder: the last part of its path, whichever slash
// the platform uses. A path with no folder name in it, such as "/", is its own name, so the step
// is never empty.
//
export function repoName(repoPath: string): string {
    const folderNames = repoPath.split(/[\\/]/).filter(folderName => folderName.length > 0);
    const lastFolderName = folderNames[folderNames.length - 1];
    if (lastFolderName) {
        return lastFolderName;
    }
    return repoPath;
}

//
// Works out the text a step shows: its label, or a label longer than the step can show cut short
// with an ellipsis, so the shortened text is no longer than the longest label shown in full. The
// branch pane's step always shows the branch's name in full, so it is cut short only when the
// trail has too little room for it.
//
export function clipStepLabel(step: ITrailStep): string {
    if (step.dataId === BRANCH_STEP_DATA_ID) {
        return step.label;
    }
    if (step.label.length > STEP_LABEL_LENGTH_MAX) {
        return `${step.label.slice(0, STEP_LABEL_LENGTH_MAX - 1)}…`;
    }
    return step.label;
}

//
// The options whose names contain the search text, ignoring case, in their order. Empty search
// text matches every option.
//
export function searchMatches(options: ITrailOption[], searchText: string): ITrailOption[] {
    const wanted = searchText.toLowerCase();
    return options.filter(option => option.label.toLowerCase().includes(wanted));
}
