#!/usr/bin/env bun

// Moves and clicks the X11 pointer with XTest, for make-readme-gif.sh.
//
// Usage:
//   xtest.ts move <from_x> <from_y> <to_x> <to_y> <milliseconds>
//   xtest.ts click

import { dlopen, FFIType } from "bun:ffi";

const x11 = dlopen("libX11.so.6", {
    XOpenDisplay: { args: [FFIType.ptr], returns: FFIType.ptr },
    XFlush: { args: [FFIType.ptr], returns: FFIType.void },
    XCloseDisplay: { args: [FFIType.ptr], returns: FFIType.void },
});
const xtst = dlopen("libXtst.so.6", {
    XTestFakeMotionEvent: { args: [FFIType.ptr, FFIType.i32, FFIType.i32, FFIType.i32, FFIType.u64], returns: FFIType.i32 },
    XTestFakeButtonEvent: { args: [FFIType.ptr, FFIType.u32, FFIType.i32, FFIType.u64], returns: FFIType.i32 },
});

const displayName = (process.env.DISPLAY ?? ":0") + "\0";
const display = x11.symbols.XOpenDisplay(Buffer.from(displayName));
if (!display) {
    console.error("xtest.ts: could not open the X display " + displayName.slice(0, -1));
    process.exit(1);
}

const mode = process.argv[2];
if (mode === "move") {
    const [startX, startY, endX, endY, milliseconds] = process.argv.slice(3, 8).map(value => Number.parseInt(value, 10));
    const steps = Math.max(1, Math.floor(milliseconds / 20));
    for (let step = 1; step <= steps; step++) {
        const t = step / steps;
        const eased = t * t * (3 - 2 * t);
        const x = Math.round(startX + (endX - startX) * eased);
        const y = Math.round(startY + (endY - startY) * eased);
        xtst.symbols.XTestFakeMotionEvent(display, -1, x, y, 0);
        x11.symbols.XFlush(display);
        await Bun.sleep(milliseconds / steps);
    }
} else if (mode === "click") {
    xtst.symbols.XTestFakeButtonEvent(display, 1, 1, 0);
    x11.symbols.XFlush(display);
    await Bun.sleep(80);
    xtst.symbols.XTestFakeButtonEvent(display, 1, 0, 0);
    x11.symbols.XFlush(display);
} else {
    console.error("xtest.ts: unknown mode " + mode);
    process.exit(1);
}

x11.symbols.XCloseDisplay(display);
