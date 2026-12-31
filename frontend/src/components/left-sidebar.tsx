//
// The left sidebar: the menu of Graft's pages down the left of the window, which minimises to a
// strip of icons and expands again.
//

import { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { faCircleInfo, faCircleQuestion, faCodeCommit, faHouse } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Link } from "@tanstack/react-router";
import { JSX } from "react";
import { LabelTooltip } from "./tooltip";

//
// Whether the left sidebar is minimised, which the layout owns and the top bar's button changes.
//
export interface ILeftSidebarProps {
    // Whether the sidebar shows only its icons.
    isMinimised: boolean;
}

//
// What one link of the sidebar shows and where it goes.
//
export interface ISidebarLinkProps {
    // The path of the page the link opens.
    to: string;

    // The link's icon, which is all a minimised sidebar shows of it.
    icon: IconDefinition;

    // The page's name, shown next to the icon while the sidebar is expanded and as its tooltip.
    label: string;

    // The data-id of the link. Its label's data-id adds "-label" to it.
    dataId: string;

    // Whether the sidebar is minimised, which hides the label.
    isMinimised: boolean;
}

//
// Links to one page with its icon and, while the sidebar is expanded, its name, drawn as a row of
// the style guide's sidebar: the muted icon in a fixed column, the name in the text colour, the
// hover colour under the pointer and no border, because a row is picked, not pressed. The link to
// the page being shown is the current row: the selected colour with a bar down its left edge in
// the selection colour. Only an exact match counts, because every path starts with the welcome
// page's "/". The tooltip names the page, which a minimised sidebar shows only as its icon.
// Minimised, the icon sits in the middle of a square the size of the style guide's icon button, so
// the link is as easy to click as one. The square sits at the link's left edge, so the icon stays in
// place while the sidebar slides narrower beside it.
//
export function SidebarLink({ to, icon, label, dataId, isMinimised }: ISidebarLinkProps): JSX.Element {
    let linkPaddingClass = "px-[var(--space-3)] py-[var(--space-1)]";
    let iconSizeClass = "w-[var(--space-6)]";
    if (isMinimised) {
        linkPaddingClass = "";
        iconSizeClass = "size-[calc(var(--icon-lg)_+_var(--space-3))] justify-center";
    }
    return (
        <LabelTooltip label={label} placement="right">
            <Link
                to={to}
                data-id={dataId}
                aria-label={label}
                activeOptions={{
                    exact: true,
                }}
                activeProps={{
                    className: "bg-[var(--color-selected)] shadow-[inset_2px_0_0_var(--color-select-item)] hover:bg-[var(--color-selected)]",
                }}
                className={`flex items-center rounded-[var(--radius-sm)] text-[length:var(--text-md)] leading-[var(--leading-normal)] text-[var(--color-text)] transition-colors duration-[var(--duration-fast)] ease-[var(--ease-standard)] hover:bg-[var(--color-hover)] focus-visible:outline-solid focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-[calc(var(--focus-ring-width)*-1)] ${linkPaddingClass}`}
            >
                <span className={`flex shrink-0 items-center text-[length:var(--icon-md)] text-[var(--color-text-muted)] ${iconSizeClass}`}>
                    <FontAwesomeIcon icon={icon} fixedWidth={true} />
                </span>
                {!isMinimised && <span data-id={`${dataId}-label`} className="truncate">{label}</span>}
            </Link>
        </LabelTooltip>
    );
}

//
// Shows the links to Graft's pages: Welcome at the top, so the page Graft opens on is one click
// away from every page, then Repo explorer with the pages about the repo. Help and About sit at the
// bottom, apart from them, because they are about the app itself. The Repo explorer link shows
// whether or not a repo is open, because the repo explorer's directory browser pane opens repos.
// Expanded, each link shows its icon and name. Minimised, the sidebar narrows to a strip of icons,
// which leaves more of the window to the page while every link stays one click away. The strip is as
// wide as the links' square icons, the sidebar's padding on each side of them and its right border.
//
export function LeftSidebar({ isMinimised }: ILeftSidebarProps): JSX.Element {
    let widthClass = "w-[260px]";
    if (isMinimised) {
        widthClass = "w-[calc(var(--icon-lg)_+_var(--space-3)_+_var(--space-2)_*_2_+_1px)]";
    }
    return (
        <aside
            data-id="left-sidebar"
            className={`flex shrink-0 flex-col justify-between overflow-hidden border-r border-[var(--color-border)] bg-[var(--color-panel)] p-[var(--space-2)] transition-[width] duration-[var(--duration-normal)] ease-[var(--ease-standard)] ${widthClass}`}
        >
            <nav className="flex flex-col">
                <SidebarLink to="/" icon={faHouse} label="Welcome" dataId="left-sidebar-welcome-link" isMinimised={isMinimised} />
                <SidebarLink to="/repo-explorer" icon={faCodeCommit} label="Repo explorer" dataId="left-sidebar-repo-explorer-link" isMinimised={isMinimised} />
            </nav>
            <nav className="flex flex-col">
                <SidebarLink to="/help" icon={faCircleQuestion} label="Help" dataId="left-sidebar-help-link" isMinimised={isMinimised} />
                <SidebarLink to="/about" icon={faCircleInfo} label="About" dataId="left-sidebar-about-link" isMinimised={isMinimised} />
            </nav>
        </aside>
    );
}
