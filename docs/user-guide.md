# Graft user guide

Graft is a desktop Git client with a simple, intuitive UI. It follows the conventions of other Git clients and of GitHub's pages for commits and branches, so it is familiar from the first use.

## Installing Graft

Graft runs on Linux, Windows and macOS (Intel and Apple silicon). Each platform's package is attached to the GitHub release for that platform, under **Releases** on the repository's page:

- Linux: a `.deb` package and a zip. Graft needs GTK 3 and WebKitGTK 4.1, which the `.deb` installs with it.
- Windows: a zip and an `.msi` installer, which installs Graft for the current user with a Start menu shortcut. It needs no administrator rights.
- macOS: a `.dmg` and a zip, one of each for Intel and for Apple silicon. The app is not notarized.

Graft runs the `git` command, so Git must be installed and on `PATH`.

## Running Graft

Start Graft from your desktop's app menu, the Start menu or the Applications folder.

Several Graft windows can be open at once, for example one on each virtual desktop. Each window is a separate instance of Graft.

## Using Graft

Each feature of Graft has its own section here.

### Layout

Graft shows a splash screen with its icon while it starts.

Every page shows in the main content area in the middle of the window.

A top bar runs across the top, with Graft's name and the breadcrumb trail, which names the open repo and the page you are on. On the repo explorer it also names each open pane, up to the rightmost, such as the commit and the file you opened. The welcome page is Graft's start page, the same whichever repo is open, so its trail names only the page. On the Help and About pages, click the page's name in the trail to switch between them. When the window is too narrow for the whole trail, it keeps its first and last steps and shows a "…" button in place of the steps between: click it to see those steps in a list, which closes when you press Escape or click outside it. A step with too little room is cut short with an ellipsis: hover over it to see its full text. Widen the window to bring the steps back.

The left sidebar has a link to each page. Each page's section below gives where its link is. The menu button at the left of the top bar minimises the left sidebar to a strip of icons and expands it again.

The button at the far right of the top bar slides the right sidebar in and out. The right sidebar shows the two Git commands the active pane ran most recently, the most recent first, under the `cd` that moves a terminal into the repo. On the repo explorer page the active pane is the one with the border, which the keys act on, and the sidebar changes as you move to another pane with the arrow keys, Enter, Escape or a click. On every other page the sidebar shows the page's commands. They are the commands that read what you opened last in that pane. Under each command is how long it took, and under the `cd` is the total time of every command the pane ran. Click the copy button beside one to copy it, then paste it into a terminal to run it yourself.

The button next to it, which shows the current theme's icon, opens the theme menu, where you pick Graft's colours: **Light**, **Dark** or **System**, which follows your system's light or dark theme. Graft starts on **System** and remembers your choice the next time it opens. The setting is `theme` in Graft's config file, `~/.config/graft/config.toml` on Linux and macOS and `%APPDATA%\Graft\config.toml` on Windows.

Under the Git commands the right sidebar shows **Help** for what you are working in. On the repo explorer it follows the active pane, the one the keys act on: it names the pane, describes what it shows and lists the keys that work in it, drawn as keys, and what a click does there. It changes as soon as another pane becomes active. On every other page it names the page and describes what it is for, as the Help page does.

Graft remembers whether the left sidebar is minimised and whether the right sidebar is open, and starts with them as you left them.

### Opening a repo

Graft starts with no repo open, on its welcome page, which shows Graft's mark, its name, a line describing Graft and an **Open repo** button. Click **Welcome** at the top of the left sidebar to go back to it from any page. Click **Open repo**, choose **File**, then **Open repo**, or press Ctrl+O (Command+O on macOS). Pick the repo's folder in the folder picker. The repo explorer page opens on that repo, with its name and path in the repo details pane. Opening another repo the same way shows it in place of the one before. The repo stays open while you move between pages, until Graft closes.

### Opening a new window

Choose **File**, then **New window**, or press Ctrl+N (Command+N on macOS), to open another window of Graft. It opens on the welcome page with no repo open, so you can open a different repo in it. Each window runs on its own. Closing one leaves the others open.

### Keyboard shortcuts overlay

Press `?` or Ctrl+/ to show the keyboard shortcuts overlay over the page. It lists every keyboard shortcut of Graft's, with its keys as your platform shows them, in one column under the heading "General". On the repo explorer page it first lists the keys that work in the active pane, the one with the coloured border, under the pane's name, with what each key does there. Type in the search box at its top to show only the shortcuts whose name or keys match, in every group. The search box has the focus, so `?` typed there types the character. Press Escape, click outside the overlay or click the close button (the X at the right of its title) to close it. While you type in any other text box, such as the search box of the breadcrumb trail's drop-down, `?` types the character instead of showing the overlay. Ctrl+/ works everywhere, text boxes included, and leaves the text in a text box as it was: press it to show the overlay and again to close it. Holding the keys down shows or closes the overlay once. Let go of Ctrl before you press Ctrl+/ again. It is Ctrl on macOS too. The top bar always shows "Ctrl+/: Show hotkeys" to remind you, and the keyboard button just after it shows the overlay too.

### Command palette

Press Ctrl+Shift+P (Command+Shift+P on macOS) to show the command palette near the top of the window, from any page and from a text box too. It lists every command of Graft's, with its keys when it has a shortcut. The commands for what you are working on come first, under the name of the pane you last clicked in on the repo explorer page or of the page you are on, and every other command follows under "Other commands". Type in its search box to show only the commands whose name holds the text. Up and Down move the highlight, and Enter runs the highlighted command. A click runs the command you click. Running a command closes the palette. Press Escape to close it without running a command.

### Zoom

Press Ctrl+Plus or Ctrl+= to make everything in the window bigger, Ctrl+Minus to make it smaller and Ctrl+0 to put it back to its normal size (Command in place of Ctrl on macOS). The **View** menu's **Zoom In**, **Zoom Out** and **Actual Size** items do the same. Graft remembers the zoom and starts at it the next time it opens.

### About page

Click **About** at the bottom of the left sidebar to open the About page, which shows Graft's name, its icon, its version and what Graft is. Under "Find out more" it links to Graft, Playbook and Ziggy on GitHub and to the Graft video series on YouTube, which open in your web browser. It names Graft's licence, the MIT licence.

### Help page

Click **Help** at the bottom of the left sidebar to open the Help page. Under "Pages" it lists what each of Graft's pages is for: the welcome page, the repo explorer, Help and About. Under "Moving between pages" it explains the left sidebar, the breadcrumb trail, the **File** menu's **Open repo** and **New window** items and the `?` key, which lists Graft's keyboard shortcuts.

### Repo explorer page

Click **Repo explorer** at the top of the left sidebar to open the repo explorer page. The link shows only while a repo is open, and opening a repo opens the page. The page shows the repo in columns. The first column is the repo details pane, with the repo's name and path, a **Commits** link, a **Changes** link, the repo's branches and the repo's tags. Click **Commits** to open the commit pane to its right, which lists the commits of every branch of the open repo, newest first, one row each: the commit's title, the branches, tags and HEAD that point at it, its author, the day it was written and the first seven characters of its hash. A header row above the list names the columns Message, Author, Date and Hash and stays in view as you scroll. The branches and tags sit in a narrow column after the title, so the title always shows. When a commit has more than fit, the column shows the ones that fit and a "…" button: click it to see them all in a drop-down, which closes when you press Escape or click outside it. Dates follow your system's locale and time zone. The list covers every local branch, every remote-tracking branch and HEAD, so a commit that only another branch has shows with that branch's badge, and each commit shows once. The list leaves stashes out. Graft reads the commits a page at a time: scroll down the list, or move down it with the Down or Page Down key, and Graft reads the next page before you reach the end, until the list ends at the first commit of every branch's history, with "That is every commit." under it. A repo with no commits yet shows "There are no commits.". While Graft reads a page grey placeholder rows show where the commits will appear, and when git cannot read one an error row shows why. The breadcrumb trail in the top bar names the page.

Under its links the repo details pane lists the repo's local branches under **Branches**, with how many there are beside the heading. Each row shows the branch icon and the branch's name, and the branch you have checked out has a **HEAD** badge. A repo with no commits yet has no branches, so the list is empty. Click a branch to open a pane headed with the branch's name to the right, in place of the commit pane. It lists only the commits on that branch, newest first, in the same rows as the commit pane, and clicking one of them opens its details and files as in the commit pane.

Under the **Tags** heading the repo details pane lists the repo's tags, sorted by name, each with a tag icon. Click a tag to open the pane headed **Tag** to its right, in place of the other panes. It shows the tag's name and the short hash and title of the commit it points at. For an annotated tag it also shows the tag's message and who made the tag and when. A repo with no tags shows the heading with no tags under it.

Click **Changes** in the repo details pane to open the pane headed **Changes** to its right, in place of the commit pane. It lists the files you changed in two lists: **Unstaged** above **Staged**, with how many files changed and how many are staged in its header. Click a file to see its diff in a column to the right, headed by the file's name: the staged changes for a file in the Staged list and the changes not yet staged for a file in the Unstaged list. Click the double chevron at the left of a file to stage the whole file, or the double chevron on a staged file to unstage it. The lists show what git holds after each. A file with staged and unstaged changes is in both lists. To commit, write a one-line summary in the **Summary** box at the bottom of the pane and, if you want, a longer description in the **Description** box below it, then click the **Commit** button, which counts the staged files. Git writes the summary as the first line of the commit message and the description as its body, after a blank line. The button is disabled until you have written a summary and staged a file. When the commit is made both boxes empty. Git runs with your own git config and hooks, as in your terminal. When git refuses the commit, for example when a hook fails, the pane shows git's error text and keeps your summary and description, so you can fix the problem and commit again. With the changes pane active, the Git commands panel lists the two git commands it ran most recently, and with the file's pane active, the diff commands it ran.

Click a commit to open a column to its right with a **Commit details** row at the top and the files the commit changed under it. Click **Commit details** to open a column to the right headed **Commit details**, with the commit's full message, who wrote and made it and when, its hash and its parents. Each changed file shows its change type (A added, D deleted, M modified, T type changed), its path and the lines the commit added and deleted, or "binary" for a binary file. Click one of those files to open another column to the right, in place of the **Commit details** column, with the file's diff in that commit, as git writes it, headed by the file's name. Hover the name to see the file's full path. The commit or file you clicked or moved to last in each column is selected, and the open commit's title is bold. Each new column, the commit list included, has a close button (an X) and closing a column closes the columns to its right with it. Closing the commit list leaves the repo details pane active with **Commits** still selected. When a new column opens beyond the right edge of the window, the page scrolls sideways to show it. When the columns are wider than the window, scroll the page sideways.

Hover a commit's title, author, date or short hash, a changed file or a parent's short hash to see a tooltip with more about it: the title and description, the author's name and email, the long date and the ISO 8601 date, the full hash or the file's change type, line counts and path. Each value has a copy button. To keep the tooltip open while you copy, pin it: click the pin button at the end of its first line or press P while it is open. A pinned tooltip stays open after the pointer leaves. Close it with its close button, P or Escape. While a tooltip is open or pinned, P and Escape act on it, so the columns stay as they were.

Beside every file path Graft shows, in a file's diff column and in the rows of the changed files and the Changes pane, is a small button with a copy icon and a chevron. On a row it shows while you hover, select or move to the row. Click it to open the file path menu: **Copy full file path**, **Copy relative file path** (the path from the repo's root), **Copy file name**, the file manager item and **Open in editor**. The file manager item is **Reveal in Finder** on macOS, **Show in Explorer** on Windows and **Open in file manager** on Linux. It shows the file in your file manager, selected on macOS and Windows and in its folder on Linux. After a copy the button shows a green tick for a moment. Clicking the button leaves the row's selection as it was. Press Escape or Tab, or click outside the menu, to close it. When the file cannot be opened, for example because it was deleted, the menu shows why.

**Open in editor** opens the file with your operating system's default app for its type. To open it in an editor of your choice, set `editor` in Graft's config file to the command that starts it, such as `editor = "code"` or `editor = "code --reuse-window"`. Graft runs the command with the file's full path added at the end. A change to the setting takes effect the next time you choose **Open in editor**.

Each column with a column to its right has a resize handle in the gap between them. Drag it to make the column to its left narrower or wider, or click it and press Left or Right to move it a step. Double-click it to put the column back to its usual width. Each column stays between a least and a greatest width. Graft remembers each column's width and opens it at that width the next time.

The columns can also be used from the keyboard, as in the column view of macOS Finder. The active column has a border in the theme's primary colour. The repo details pane is active when the page opens, and clicking anywhere in a column makes it active. Up and Down move the selection in the active column, and in the repo details pane they move through the links and then the branches. Page Up and Page Down move it a page at a time, by the rows that fit in the column's list, and Home and End move it to the first and last item. In the repo details column Page Down and Page Up move to the last or first link. In the commit list End selects the last commit read so far, and Graft reads the next page. In the commit's details column, while no file's diff is open, Up and Down show the commit above or below. While a file's diff or the **Commit details** column is open, Up and Down in the commit's column show the newly selected file's diff, or the **Commit details** column for the **Commit details** row above the first file, at once. Left and Right move to the column to the left or right, Enter opens the selected link, branch, tag, commit, file or **Commit details** row in a new column to the right, which becomes active. Escape closes the rightmost column. M maximises the active column and C folds it into a strip. Ctrl+C (Cmd+C on macOS) copies the selected item of the active column: a commit's full hash, or a file's path from the root of the repo in a commit's details or the changes column. With no item selected the clipboard keeps what it held. Wherever Up and Down show the newly selected commit, file or **Commit details** row at once, Page Up, Page Down, Home and End do too. These keys are left to a text box that has the focus, where Ctrl+C copies the text you selected, and Ctrl+C also copies any text you selected on the page with the mouse. Press Ctrl+1 (Cmd+1 on macOS) on any page to return to the repo explorer page.

Every column has a maximise button, with arrows pointing out, in its header. Click it, or press M while the column is active, to make the column fill the page with the other columns hidden. The column stays active and its keys work as before. Click the button again, now with arrows pointing in, or press M again, to put every column back as it was. Closing the maximised column, with its X button or Escape, also puts the other columns back. M held with Shift, Ctrl, Alt or Cmd leaves the columns as they are, and M typed in a text box, such as the Summary box, types the letter.

Every column except a maximised one has a button with a chevron pointing left in its header. Click it, or press C while the column is active, to fold the column into a narrow strip with its title written down it, so the other columns have more room. Click the chevron at the top of the strip, or press C while the strip is active, to bring the column back. A folded column keeps its place: Left and Right still move through it, and Up, Down and Enter still act on it.
