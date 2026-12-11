//
// Graft's declaration to Ziggy: the messages its frontend sends and the tasks it queues, each with
// the Zig function that handles it, its menu, its actions and its built frontend. Each feature
// declares its own messages and tasks in its file under backend/src/features/, and this file lists
// the features. Ziggy's build serves the app declared here.
//

const ziggy = @import("ziggy");
const repo_explorer = @import("features/repo-explorer.zig");
const changes = @import("features/changes.zig");
const directory_browser = @import("features/directory-browser.zig");
const open_repo = @import("features/open-repo.zig");
const open_file = @import("features/open-file.zig");
const toolbar = @import("features/toolbar.zig");
const zoom = @import("features/zoom.zig");
const actions = @import("lib/actions.zig");
const menu = @import("lib/menu.zig");
const merge_fields = @import("lib/merge-fields.zig");
const test_mode_query = @import("lib/test-mode-query.zig");
const ui = @import("ui-files");

//
// Graft, registered with Ziggy's core: each message name with its handler and each task type with
// its task, gathered from the features that declare them, one feature per line. Every task runs
// the real Git interface function, the real program starter or the real directory reader. The
// directory browser keeps the repo a window's command line names when the backend is created and
// frees it when the backend is destroyed.
//
pub const app = registered: {
    // App checks the features, actions and menu at compile time, which takes more than Zig's
    // default 1000 backwards branches.
    @setEvalBranchQuota(10_000);
    break :registered ziggy.core.App(.{
        .messages = merge_fields.merge_fields(.{
            open_repo.messages,
            zoom.messages,
            directory_browser.messages,
        }),
        .tasks = merge_fields.merge_fields(.{
            repo_explorer.tasks,
            changes.tasks,
            toolbar.tasks,
            open_repo.tasks,
            open_file.tasks,
            directory_browser.tasks,
        }),
        .menu = menu.menu,
        .actions = actions.actions,
        // The window's colour before the page draws: the style guide's --color-bg in each theme (--gray-50 in light and
        // --gray-950 in dark, in frontend/src/graft.css). main.css and index.html draw the page in the same colours.
        .backgrounds = .{
            .light = 0xFAFAFA,
            .dark = 0x09090B,
        },
        .ui_files = &ui.files,
        .ui_query = test_mode_query.test_mode_query,
        .on_create = directory_browser.on_create,
        .on_destroy = directory_browser.on_destroy,
    });
};
