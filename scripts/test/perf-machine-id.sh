#!/usr/bin/env bash

#
# Prints the id this machine's performance test results and budgets are kept under. It is a hash
# of the machine's systemd machine id, so the committed results name the machine the same way on
# every run while holding no host name or other personal detail. See perf-machine-id.md.
#

set -eu
set -o pipefail

#
# The file systemd keeps the machine's random id in, read on every Linux machine the performance
# tests run on.
#
MACHINE_ID_FILE="/etc/machine-id"

#
# Hex characters of the hash kept: 12 tells machines apart while keeping the report's heading short.
#
MACHINE_ID_LENGTH=12

if [ "$#" -ne 0 ]; then
    echo "Usage: perf-machine-id.sh" >&2
    echo "Prints the id this machine's performance test results are kept under." >&2
    exit 2
fi

if [ ! -s "$MACHINE_ID_FILE" ]; then
    echo "$MACHINE_ID_FILE is missing or empty, so this machine has no id to key its performance results on." >&2
    exit 1
fi

#
# The hash of the machine id, with a prefix naming this use, as systemd asks of programs that need
# an id derived from it, so the printed id cannot be matched to the machine id itself.
#
machine_hash="$(printf 'graft-perf-tests:%s' "$(cat "$MACHINE_ID_FILE")" | sha256sum | cut -d ' ' -f 1)"
if [ "${#machine_hash}" -ne 64 ]; then
    echo "Assertion failed in perf-machine-id.sh: the hash of the machine id is ${#machine_hash} characters instead of 64." >&2
    exit 3
fi
printf '%s\n' "${machine_hash:0:$MACHINE_ID_LENGTH}"
