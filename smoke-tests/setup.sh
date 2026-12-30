#!/usr/bin/env bash

#
# Builds Graft once for the platform and puts it in the run directory, which every smoke test starts
# it from. smk runs it before the tests. See setup.md.
#

set -euo pipefail

source "$SMK_SUITE_DIR/lib/smoker-environment.sh"
source "$ZIGGY_SMOKE_DIR/lib/$ZIGGY_SMOKE_PLATFORM.sh"

echo "Building Graft for $ZIGGY_SMOKE_PLATFORM..."
if ! ziggy_platform_prepare "$ZIGGY_SMOKE_RUN_DIR"; then
    echo "FAILED: could not build Graft for $ZIGGY_SMOKE_PLATFORM. See the build's output above." >&2
    exit 1
fi
