# Repo details pane

## Overview

Opening a repo shows the repo explorer page with the repo details pane to the right of the directory browser pane (see [directory-browser](../directory-browser/detail.md)). The pane shows which repo is open and leads to the panes about the repo. Its Commits link opens the commit pane to its right, and the commit details pane and the file pane open to the right of that (see [columns](../columns/detail.md)). Its Changes link opens the changes pane to its right in place of the commit pane (see [changes](../changes/detail.md)). Its Branches link opens the Branches pane to its right, which lists the repo's local branches (see [branches](../branches/detail.md)). Each of its tags opens the tag pane to its right in place of the other panes.

## Behaviour

- A repo opened with File, Open repo or the welcome page's Open repo button opens the repo details pane, to the right of the directory browser pane, active and with no item selected. A repo opened from the directory browser pane, or in a new window from its "Open in new window", opens with the Commits link selected and the commit pane open and active to its right. Opening another repo, or the same repo again, shows its repo details pane afresh.
- The pane's title bar has a close button, labelled "Close repo", which closes the repo, so the repo explorer page shows the directory browser pane alone and makes it active.
- The pane is a rounded card headed "Repo" with the repo's name beside it in muted text, laid out as the other panes of the repo explorer are, with the Graft style guide's tokens in the light and dark themes. It never shrinks.
- It shows two labelled facts, as the commit details pane lays out a commit's facts: "Name" with the repo's folder name and "Path" with the repo's full path in the code font. Hovering the path shows its full text in a tooltip.
- Below the facts it shows the Commits link, a row with the commit icon and "Commits", then the Changes link, a row with the pen-to-square icon and "Changes", which opens the changes pane (see [changes](../changes/detail.md)), then the Branches link, a row with the branch icon and "Branches", which opens the Branches pane (see [branches](../branches/detail.md)). Each row is a MaterialUI `ListItemButton`, as the rows of the other panes are: it shows the hover and selected colours, and a bar on its left edge while its pane is open.
- Clicking the Commits link selects it, opens the commit pane to the right of the repo details pane and leaves the repo details pane active. The commit pane opens afresh, with no commit selected or open, and reads the commits.
- The keys move through the repo details pane as through the other panes (see [keys](../keys/detail.md)): Down selects the Commits link, Down again the Changes link, Down again the Branches link and Down again each tag in turn. Each link or tag they select opens its pane to the right at once while the repo details pane stays active. Enter opens the selected link's or tag's pane and makes it active and Escape in the commit pane, the changes pane, the Branches pane or the tag pane closes it and makes the repo details pane active. Escape in the repo details pane with no pane open to its right closes the repo, as its close button does. It makes the directory browser pane active. Left makes the directory browser pane active.
- The Branches link shows the number of the repo's local branches at the end of its row, in the small filled chip the style guide's sidebar shows a count in, once the branches are read. A repo with no commits has no branches, so it shows 0. Its `data-id` is `repo-details-branches` and the number's is `repo-details-branches-count`.
- Clicking the Branches link selects it, opens the Branches pane to the right of the repo details pane in place of any other pane there and makes the Branches pane active, so Up and Down move through the branches at once. The link keeps the selected colour and the bar on its left edge while the Branches pane is open, whichever branch is open from it.
- Below the links, under a "Tags" heading, it lists the repo's tags, sorted by name, as the style guide's sidebar lays out its Tags group: one row for each tag, with the tag icon and the tag's name. Each row is the same kind of row as the links, a MaterialUI `ListItemButton` with the hover and selected colours, and has a `data-id` of `repo-details-tag-<name>`. A repo with no tags shows the heading with no rows. Tags that could not be read show why under the heading.
- Graft reads the tags once, when the repo explorer page opens, with `git for-each-ref --sort=refname '--format=%(refname:strip=2)' refs/tags` in a backend task.
- Clicking a tag, or selecting it with Up and Down, opens the tag pane to the right of the repo details pane, in place of any other pane there. The tag pane is a rounded card headed "Tag" with the tag's name beside it in muted text and a close button. It shows "Name" with the tag's name and "Commit" with the short hash and title of the commit the tag points at. For an annotated tag it also shows the tag's message (its title, then the rest of it) above the facts and "Tagged" with the tagger's name, email and the date the tag was made.
- The tag pane reads the tag's details in a backend task. The task first lists the tags as the repo details pane does and reads only a tag in that list, with `git for-each-ref refs/tags/<name>` and a format that picks out the fields. The breadcrumb trail ends with the tag's name while the tag pane is open.
- The repo details pane shows what Graft already holds about the repo. The right sidebar's Git commands panel lists the two `git for-each-ref` commands that read the tags and the branches as soon as the page opens, and the commands each pane runs as it opens, the `git log` commands once the commit pane or the branch pane reads the commits. The branches command is listed under the repo details pane, because the page reads the branches as it opens for the number on the Branches link.

## Acceptance criteria

- [x] The repo explorer is named the repo explorer in code, specs, testing manuals, user guide and UI text.
- [x] Opening a repo shows the repo explorer with a repo details pane as its first pane after the directory browser pane.
- [x] A repo opened from the directory browser pane opens with the Commits link selected and the commit pane open and active. The pane's close button and Escape with no pane to its right close the repo and make the directory browser pane active.
- [x] The repo details pane shows the repo's details (at least its name and path) and a Commits link.
- [x] Clicking Commits opens the commit pane to the right of the repo details pane, and the existing commit details and file panes open to its right as before.
- [x] The keyboard moves between the panes, the repo details pane among them, with the same keys as between the other panes.
- [x] The repo details pane follows the Graft style guide.
- [x] The repo details pane shows one "Branches" row, a link of the same kind as Commits and Changes with a branch icon, with the number of the repo's local branches in place of a list of them.
- [x] Clicking the Branches link, or selecting it with Up and Down, opens the Branches pane to the right of the repo details pane. A click makes the Branches pane active.
- [x] The branches are read in the Zig backend, in a task, by a new wrapper over the Git interface function. The Git commands panel lists the command.
- [x] A repo with no branches (no commits yet) shows 0 on the Branches row.
- [x] The repo details pane lists the repo's tags under a "Tags" heading, one row each with a tag icon and the tag's name, as the style guide's sidebar page lays out its Tags group.
- [x] Each tag row is the same kind of row as the links (a MaterialUI `ListItemButton` with the hover and selected colours) and has a `data-id` naming the tag.
- [x] Clicking a tag, or selecting it with Up and Down and pressing Enter, opens a tag pane to the right of the repo details pane, in place of any other pane there, titled with the tag's name.
- [x] The tag pane shows the tag's name and the commit it points to (short hash and title). For an annotated tag it also shows the tagger, the date and the message.
- [x] The tags and a tag's details are read in the Zig backend, in a task, by new wrappers over the Git interface function. The Git commands panel lists the commands.
- [x] A repo with no tags shows the heading with no rows and no error.
- [x] The repo's path shows its full text in a tooltip.

## Open questions

None.
