//
// The keyboard shortcuts overlay's declaration to Ziggy: the Keyboard Shortcuts action, which
// actions.zig puts in Graft's action list.
//

const ziggy = @import("ziggy");

//
// Keyboard Shortcuts shows the keyboard shortcuts overlay, or closes it when it is open. The top
// bar's keyboard shortcuts button runs it. Its key is Ctrl+/, which Ziggy's shortcut syntax
// refuses, so the overlay matches Ctrl+/ itself.
//
pub const actions: []const ziggy.action.Action = &.{
    .{
        .name = "toggle-shortcuts-overlay",
        .label = "Keyboard Shortcuts",
    },
};
