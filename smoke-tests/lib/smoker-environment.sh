#!/usr/bin/env bash

#
# Sets the ZIGGY_ variables the smoke test libraries read from the SMK_ variables smk gives each
# script. The performance tests use the same libraries without smk and set the ZIGGY_ variables
# themselves, so the libraries read only the ZIGGY_ names. See smoker-environment.md.
#

#
# The smoke tests' directory and the project directory above it, in the shell's own path form.
#
export ZIGGY_SMOKE_DIR ZIGGY_SMOKE_APP_DIR
ZIGGY_SMOKE_DIR="$(cd "$SMK_SUITE_DIR" && pwd)"
ZIGGY_SMOKE_APP_DIR="$(cd "$ZIGGY_SMOKE_DIR/.." && pwd)"

#
# The platform the tests run on, which names the platform library to use.
#
export ZIGGY_SMOKE_PLATFORM
case "$(uname -s)" in
    Linux)
        ZIGGY_SMOKE_PLATFORM="linux"
        ;;
    Darwin)
        ZIGGY_SMOKE_PLATFORM="macos"
        ;;
    MINGW*|MSYS*|CYGWIN*)
        ZIGGY_SMOKE_PLATFORM="windows"
        ;;
    *)
        echo "FAILED: the smoke tests run on Linux, macOS and Windows, and this is $(uname -s)." >&2
        exit 2
        ;;
esac

#
# Prints a path smk gave in the form the tests compare and write into files. On Windows smk writes
# `\` between the parts of a path, which JSON and the shell read as an escape, so there it is
# printed with `/`. smk's path can also hold a short name, such as `RUNNER~1` for `runneradmin`,
# where Graft shows the full one, so there each short name is replaced with the full name.
# Usage: smoker_path <path>
#
smoker_path() {
    if [ "$ZIGGY_SMOKE_PLATFORM" = "windows" ]; then
        cygpath --mixed --long-name "$1"
    else
        printf '%s\n' "$1"
    fi
}

#
# The directory setup.sh puts the built app in, and the directory that belongs to one copy of one
# test, which setup.sh has none of.
#
export ZIGGY_SMOKE_RUN_DIR
ZIGGY_SMOKE_RUN_DIR="$(smoker_path "$SMK_RUN_DIR")"
if [ -n "${SMK_TEST_DIR:-}" ]; then
    export ZIGGY_TEST_DIR
    ZIGGY_TEST_DIR="$(smoker_path "$SMK_TEST_DIR")"
fi

#
# Every test runs in the light theme unless ZIGGY_THEME is set, so none depends on the system's
# theme and the Linux app never waits on the session bus to read it.
#
export ZIGGY_THEME="${ZIGGY_THEME:-light}"
