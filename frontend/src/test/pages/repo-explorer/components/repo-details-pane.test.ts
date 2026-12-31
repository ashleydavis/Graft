//
// Tests the repo details pane: renders it for a repo and checks that it shows the repo's name and
// path in a card headed "Repo" that never shrinks, shows the Commits and Changes links as selected
// and open as it is told, marks the pane active with a border in the style guide's active pane
// colour and that clicking each link reports its name. It checks the Branches link: its icon, the
// number of branches after its text, no number until the branches are read, the link selected and
// open and a click reporting it.
// It checks the maximise button reports a click, the card fills the repo explorer while maximised
// and the pane is hidden, still drawn, while another pane is maximised.
// It checks the collapse button and the strip drawn while the pane is collapsed, and that the close
// button reports a click.
// It checks the Tags heading lists a row for each tag, the same kind of row as the links, that
// clicking a tag reports its link, that a repo with no tags shows the heading alone and that tags
// that could not be read show why.
// In test mode it checks the pane records its performance marks, on a fake of window.performance.
//

import { fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { BRANCHES_LINK, CHANGES_LINK, COMMITS_LINK, tagLink } from "../../../../lib/repo-explorer";
import { maximisedPaneClasses } from "../../../../pages/repo-explorer/components/pane-width";
import { activePaneClasses } from "../../../../pages/repo-explorer/components/active-pane-style";
import { openRowClasses } from "../../../../pages/repo-explorer/components/commit-list";
import { RepoDetailsPane } from "../../../../pages/repo-explorer/components/repo-details-pane";
import { installFakePerformance, leaveTestMode } from "../../../fake-performance";

//

// Renders the pane for the repo at /repos/graft with the link selected and open as given, active or
// not, with the callback, with two branches and the tags v1.0 and v2.0.
//
function renderPane(options: { link: string | undefined; isActive: boolean; onSelectLink: jest.Mock }): HTMLElement {
    return renderPaneWithBranchCount({
        ...options,
        branchCount: 2,
        tagNames: ["v1.0", "v2.0"],
        tagsError: undefined,
    });
}

//
// Renders the pane as renderPane does, with the tags and the tags error as given.
//
function renderPaneWithTags(options: { link: string | undefined; isActive: boolean; onSelectLink: jest.Mock; tagNames: string[] | undefined; tagsError: string | undefined }): HTMLElement {
    return renderPaneWithBranchCount({
        ...options,
        branchCount: 2,
    });
}

//
// Renders the pane as renderPane does, with the number of branches given.
//
function renderPaneWithBranchCount(options: { link: string | undefined; isActive: boolean; onSelectLink: jest.Mock; branchCount: number | undefined; tagNames: string[] | undefined; tagsError: string | undefined }): HTMLElement {
    const { container } = render(createElement(RepoDetailsPane, {
        repoPath: "/repos/graft",
        branchCount: options.branchCount,
        selectedLink: options.link,
        openLink: options.link,
        isActive: options.isActive,
        isMaximised: false,
        onToggleMaximise: jest.fn(),
        isCollapsed: false,
        onToggleCollapse: jest.fn(),
        isHidden: false,
        tagNames: options.tagNames,
        tagsError: options.tagsError,
        onSelectLink: options.onSelectLink,
        width: undefined,
        onClose: jest.fn(),
    }));
    return container;
}

//
// Finds the element with the data-id in the container, failing the test when it is not there.
//
function elementIn(container: HTMLElement, dataId: string): HTMLElement {
    const element = container.querySelector<HTMLElement>(`[data-id="${dataId}"]`);
    expect(element).not.toBeNull();

    //
    // The cast is safe because the expect above fails the test on null, and a type guard cannot
    // narrow it because Jest's expect does not narrow the type.
    //
    return element as HTMLElement;
}

describe("RepoDetailsPane", () => {
    test("shows the repo's full path in a tooltip on its path", async () => {
        const container = renderPane({
            link: undefined,
            isActive: false,
            onSelectLink: jest.fn(),
        });
        fireEvent.mouseOver(elementIn(container, "repo-details-path").firstElementChild ?? elementIn(container, "repo-details-path"));
        const tip = await screen.findByText("/repos/graft", {
            selector: "[data-id=\"repo-details-path-tip\"]",
        });
        expect(tip.textContent).toBe("/repos/graft");
    });

    test("shows the repo's name and path in a card headed Repo that never shrinks", () => {
        const container = renderPane({
            link: undefined,
            isActive: false,
            onSelectLink: jest.fn(),
        });
        const pane = elementIn(container, "repo-details-pane");
        expect(pane.className).toContain("flex-none");
        expect(pane.className).toContain("rounded-[var(--radius-lg)]");
        expect(pane.getAttribute("aria-label")).toBe("Repo details");
        expect(elementIn(container, "repo-details-heading").textContent).toBe("Repograft");
        expect(elementIn(container, "repo-details-name").textContent).toBe("graft");
        expect(elementIn(container, "repo-details-path").textContent).toBe("/repos/graft");
    });

    test("shows the Commits link with its icon, neither selected nor open, while no link is", () => {
        const container = renderPane({
            link: undefined,
            isActive: false,
            onSelectLink: jest.fn(),
        });
        const link = elementIn(container, "repo-details-commits");
        expect(link.textContent).toBe("Commits");
        expect(link.querySelector("svg[data-icon=\"code-commit\"]")).not.toBeNull();
        expect(link.className).not.toContain("Mui-selected");
        expect(link.className).not.toContain(openRowClasses);
        expect(link.getAttribute("aria-current")).toBeNull();
    });

    test("shows the Commits link as selected and open while its pane is open", () => {
        const container = renderPane({
            link: COMMITS_LINK,
            isActive: false,
            onSelectLink: jest.fn(),
        });
        const link = elementIn(container, "repo-details-commits");
        expect(link.className).toContain("Mui-selected");
        expect(link.className).toContain(openRowClasses);
        expect(link.getAttribute("aria-current")).toBe("true");
    });

    test("draws its border in the style guide's active pane colour only while it is active", () => {
        const active = renderPane({
            link: undefined,
            isActive: true,
            onSelectLink: jest.fn(),
        });
        expect(elementIn(active, "repo-details-pane").className).toContain(activePaneClasses);
        const inactive = renderPane({
            link: undefined,
            isActive: false,
            onSelectLink: jest.fn(),
        });
        expect(elementIn(inactive, "repo-details-pane").className).not.toContain(activePaneClasses);
    });

    test("reports the Commits link when the user clicks it", () => {
        const onSelectLink = jest.fn();
        renderPane({
            link: undefined,
            isActive: false,
            onSelectLink,
        });
        fireEvent.click(screen.getByText("Commits"));
        expect(onSelectLink).toHaveBeenCalledWith(COMMITS_LINK);
    });

    test("shows the Changes link with its icon below the Commits link, neither selected nor open, while no link is", () => {
        const container = renderPane({
            link: undefined,
            isActive: false,
            onSelectLink: jest.fn(),
        });
        const link = elementIn(container, "repo-details-changes");
        expect(link.textContent).toBe("Changes");
        expect(link.querySelector("svg[data-icon=\"pen-to-square\"]")).not.toBeNull();
        expect(link.className).not.toContain("Mui-selected");
        expect(link.getAttribute("aria-current")).toBeNull();
        const rows = Array.from(elementIn(container, "repo-details-links").children).map(row => row.getAttribute("data-id"));
        expect(rows).toEqual(["repo-details-commits", "repo-details-changes", "repo-details-branches"]);
    });

    test("shows the Changes link alone as selected and open while the changes pane is open", () => {
        const container = renderPane({
            link: CHANGES_LINK,
            isActive: false,
            onSelectLink: jest.fn(),
        });
        const link = elementIn(container, "repo-details-changes");
        expect(link.className).toContain("Mui-selected");
        expect(link.className).toContain(openRowClasses);
        expect(link.getAttribute("aria-current")).toBe("true");
        expect(elementIn(container, "repo-details-commits").className).not.toContain("Mui-selected");
    });

    test("reports the Changes link when the user clicks it", () => {
        const onSelectLink = jest.fn();
        renderPane({
            link: undefined,
            isActive: false,
            onSelectLink,
        });
        fireEvent.click(screen.getByText("Changes"));
        expect(onSelectLink).toHaveBeenCalledWith(CHANGES_LINK);
    });
});

describe("RepoDetailsPane maximise button", () => {
    //
    // Renders the pane maximised or hidden as given, with the maximise callback.
    //
    function renderSized(options: { isMaximised: boolean; isHidden: boolean; onToggleMaximise: jest.Mock }): HTMLElement {
        const { container } = render(createElement(RepoDetailsPane, {
            repoPath: "/repos/graft",
            branchCount: undefined,
            selectedLink: undefined,
            openLink: undefined,
            isActive: true,
            isMaximised: options.isMaximised,
            onToggleMaximise: options.onToggleMaximise,
            isHidden: options.isHidden,
            isCollapsed: false,
            onToggleCollapse: jest.fn(),
            tagNames: undefined,
            tagsError: undefined,
            onSelectLink: jest.fn(),
            width: undefined,
            onClose: jest.fn(),
        }));
        return container;
    }

    test("reports a click and fills the repo explorer while the pane is maximised", () => {
        const onToggleMaximise = jest.fn();
        const container = renderSized({
            isMaximised: true,
            isHidden: false,
            onToggleMaximise,
        });
        const pane = elementIn(container, "repo-details-pane");
        expect(pane.className).toContain(maximisedPaneClasses);
        expect(pane.className.split(" ")).not.toContain("hidden");
        const button = screen.getByLabelText("Restore the pane");
        expect(button.getAttribute("data-id")).toBe("repo-details-maximise");
        fireEvent.click(button);
        expect(onToggleMaximise).toHaveBeenCalledTimes(1);
    });

    test("is hidden, still drawn, while another pane is maximised", () => {
        const container = renderSized({
            isMaximised: false,
            isHidden: true,
            onToggleMaximise: jest.fn(),
        });
        const pane = elementIn(container, "repo-details-pane");
        expect(pane.className.split(" ")).toContain("hidden");
        expect(pane.className.split(" ")).not.toContain("flex");
        expect(screen.getByLabelText("Maximise the pane", {
            selector: "button",
        })).not.toBeNull();
    });
});

describe("RepoDetailsPane collapse", () => {
    test("reports a click on its collapse button in its header", () => {
        const onToggleCollapse = jest.fn();
        const { container } = render(createElement(RepoDetailsPane, {
            repoPath: "/repos/graft",
            branchCount: undefined,
            selectedLink: undefined,
            openLink: undefined,
            isActive: false,
            isMaximised: false,
            onToggleMaximise: jest.fn(),
            isHidden: false,
            isCollapsed: false,
            onToggleCollapse,
            tagNames: undefined,
            tagsError: undefined,
            onSelectLink: jest.fn(),
            width: undefined,
            onClose: jest.fn(),
        }));
        fireEvent.click(elementIn(container, "repo-details-pane-collapse"));
        expect(onToggleCollapse).toHaveBeenCalledTimes(1);
    });

    test("draws the strip with Repo and the repo's name down it in its place while it is collapsed, and reports a click on its restore button", () => {
        const onToggleCollapse = jest.fn();
        const { container } = render(createElement(RepoDetailsPane, {
            repoPath: "/repos/graft",
            branchCount: undefined,
            selectedLink: undefined,
            openLink: undefined,
            isActive: true,
            isMaximised: false,
            onToggleMaximise: jest.fn(),
            isHidden: false,
            isCollapsed: true,
            onToggleCollapse,
            tagNames: undefined,
            tagsError: undefined,
            onSelectLink: jest.fn(),
            width: undefined,
            onClose: jest.fn(),
        }));
        expect(container.querySelector("[data-id=\"repo-details-pane\"]")).toBeNull();
        expect(elementIn(container, "repo-details-pane-strip").getAttribute("aria-label")).toBe("Repo details");
        expect(elementIn(container, "repo-details-pane-strip").className).toContain(activePaneClasses);
        expect(elementIn(container, "repo-details-pane-strip-title").textContent).toBe("Repo graft");
        fireEvent.click(elementIn(container, "repo-details-pane-restore"));
        expect(onToggleCollapse).toHaveBeenCalledTimes(1);
    });

    test("shows the Branches link with its icon and the number of branches after its text, neither selected nor open, while no link is", () => {
        const container = renderPane({
            link: undefined,
            isActive: false,
            onSelectLink: jest.fn(),
        });
        const link = elementIn(container, "repo-details-branches");
        expect(link.textContent).toBe("Branches2");
        expect(elementIn(container, "repo-details-branches-count").textContent).toBe("2");
        expect(link.querySelector("svg[data-icon=\"code-branch\"]")).not.toBeNull();
        expect(link.className).not.toContain("Mui-selected");
        expect(link.getAttribute("aria-current")).toBeNull();
    });

    test("shows the Branches link alone as selected and open while the Branches pane is open", () => {
        const container = renderPane({
            link: BRANCHES_LINK,
            isActive: false,
            onSelectLink: jest.fn(),
        });
        const link = elementIn(container, "repo-details-branches");
        expect(link.className).toContain("Mui-selected");
        expect(link.className).toContain(openRowClasses);
        expect(link.getAttribute("aria-current")).toBe("true");
        expect(elementIn(container, "repo-details-commits").className).not.toContain("Mui-selected");
    });

    test("reports the Branches link when the user clicks it", () => {
        const onSelectLink = jest.fn();
        renderPane({
            link: undefined,
            isActive: false,
            onSelectLink,
        });
        fireEvent.click(screen.getByText("Branches"));
        expect(onSelectLink).toHaveBeenCalledWith(BRANCHES_LINK);
    });

    test("shows a 0 after the Branches link for a repo with no branches and no number until the branches are read", () => {
        const none = renderPaneWithBranchCount({
            link: undefined,
            isActive: false,
            onSelectLink: jest.fn(),
            branchCount: 0,
            tagNames: [],
            tagsError: undefined,
        });
        expect(elementIn(none, "repo-details-branches-count").textContent).toBe("0");
        const unread = renderPaneWithBranchCount({
            link: undefined,
            isActive: false,
            onSelectLink: jest.fn(),
            branchCount: undefined,
            tagNames: [],
            tagsError: undefined,
        });
        expect(elementIn(unread, "repo-details-branches").textContent).toBe("Branches");
        expect(unread.querySelector("[data-id=\"repo-details-branches-count\"]")).toBeNull();
    });

    test("lists each tag under the Tags heading as a row with the tag icon and its name, as the links are drawn", () => {
        const container = renderPane({
            link: undefined,
            isActive: false,
            onSelectLink: jest.fn(),
        });
        expect(elementIn(container, "repo-details-tags-heading").textContent).toBe("Tags");
        const rows = Array.from(elementIn(container, "repo-details-tags").children);
        expect(rows.map(row => row.getAttribute("data-id"))).toEqual(["repo-details-tag-v1.0", "repo-details-tag-v2.0"]);
        const row = elementIn(container, "repo-details-tag-v1.0");
        expect(row.textContent).toBe("v1.0");
        expect(row.querySelector("svg[data-icon=\"tag\"]")).not.toBeNull();
        expect(row.className).toContain("MuiListItemButton-root");
        expect(row.className).toBe(elementIn(container, "repo-details-commits").className);
        expect(container.querySelector("[data-id=\"repo-details-tags-error\"]")).toBeNull();
    });

    test("shows a tag's row alone as selected and open while its tag pane is open", () => {
        const container = renderPane({
            link: tagLink("v2.0"),
            isActive: false,
            onSelectLink: jest.fn(),
        });
        const row = elementIn(container, "repo-details-tag-v2.0");
        expect(row.className).toContain("Mui-selected");
        expect(row.className).toContain(openRowClasses);
        expect(row.getAttribute("aria-current")).toBe("true");
        expect(elementIn(container, "repo-details-tag-v1.0").className).not.toContain("Mui-selected");
        expect(elementIn(container, "repo-details-commits").className).not.toContain("Mui-selected");
    });

    test("reports the tag's link when the user clicks a tag", () => {
        const onSelectLink = jest.fn();
        renderPane({
            link: undefined,
            isActive: false,
            onSelectLink,
        });
        fireEvent.click(screen.getByText("v2.0"));
        expect(onSelectLink).toHaveBeenCalledWith(tagLink("v2.0"));
    });

    test("shows the Tags heading with no rows and no error for a repo with no tags and before the tags are read", () => {
        for (const tagNames of [[], undefined]) {
            const container = renderPaneWithTags({
                link: undefined,
                isActive: false,
                onSelectLink: jest.fn(),
                tagNames,
                tagsError: undefined,
            });
            expect(elementIn(container, "repo-details-tags-heading").textContent).toBe("Tags");
            expect(elementIn(container, "repo-details-tags").children.length).toBe(0);
            expect(container.querySelector("[data-id=\"repo-details-tags-error\"]")).toBeNull();
        }
    });

    test("shows why the tags could not be read under the Tags heading", () => {
        const container = renderPaneWithTags({
            link: undefined,
            isActive: false,
            onSelectLink: jest.fn(),
            tagNames: undefined,
            tagsError: "Running git for-each-ref failed.",
        });
        expect(elementIn(container, "repo-details-tags-error").textContent).toBe("Running git for-each-ref failed.");
    });
});

describe("RepoDetailsPane performance marks", () => {
    afterEach(() => {
        leaveTestMode();
    });

    test("records repo-details:shown once it is on the page, and repo-details:commits-clicked when the Commits link is clicked, in test mode", () => {
        const fake = installFakePerformance(true);
        const onSelectLink = jest.fn();
        const container = renderPane({
            link: undefined,
            isActive: false,
            onSelectLink,
        });
        expect(fake.marks.map(mark => mark.name)).toEqual([
            "repo-details:shown",
        ]);
        fireEvent.click(elementIn(container, "repo-details-commits"));
        expect(fake.marks.map(mark => mark.name)).toEqual([
            "repo-details:shown",
            "repo-details:commits-clicked",
        ]);
        expect(onSelectLink).toHaveBeenCalledWith(COMMITS_LINK);
    });
});

describe("RepoDetailsPane close button", () => {
    test("reports a click, which closes the repo", () => {
        const onClose = jest.fn();
        render(createElement(RepoDetailsPane, {
            repoPath: "/repos/graft",
            branchCount: undefined,
            selectedLink: undefined,
            openLink: undefined,
            isActive: true,
            isMaximised: false,
            onToggleMaximise: jest.fn(),
            isHidden: false,
            isCollapsed: false,
            onToggleCollapse: jest.fn(),
            tagNames: undefined,
            tagsError: undefined,
            onSelectLink: jest.fn(),
            width: undefined,
            onClose,
        }));
        const button = screen.getByLabelText("Close repo");
        expect(button.getAttribute("data-id")).toBe("repo-details-close");
        fireEvent.click(button);
        expect(onClose).toHaveBeenCalledTimes(1);
    });
});
