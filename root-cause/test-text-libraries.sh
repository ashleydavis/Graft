#!/usr/bin/env bash
#
# Runs one breadcrumb smoke test locally with chosen versions of the text libraries loaded in place
# of the system's, so a run differs only in them.
# Usage: ZIGGY_SMOKE_BUILD=<build> root-cause/test-text-libraries.sh <scenario> <deb file name>...
# With no deb file names the test runs with the system's own libraries.
#
set -euo pipefail
if [ "$#" -lt 1 ]; then
    echo "Usage: ZIGGY_SMOKE_BUILD=<build> root-cause/test-text-libraries.sh <scenario> <deb file name>..."
    exit 2
fi
scenario="$1"
shift
library_path=""
for deb in "$@"; do
    directory="tmp/libraries/${deb%.deb}"
    if [ ! -d "$directory" ]; then
        case "$deb" in
            libfreetype6_*) source_package="f/freetype" ;;
            libharfbuzz0b_*) source_package="h/harfbuzz" ;;
            *) echo "No source package is known for $deb." >&2; exit 2 ;;
        esac
        mkdir -p "$directory"
        curl -fsS -o "tmp/libraries/$deb" "http://azure.archive.ubuntu.com/ubuntu/pool/main/$source_package/$deb"
        dpkg-deb -x "tmp/libraries/$deb" "$directory"
    fi
    library_path="$library_path$PWD/$directory/usr/lib/x86_64-linux-gnu:"
done
export LD_LIBRARY_PATH="${library_path%:}"
echo "LD_LIBRARY_PATH=$LD_LIBRARY_PATH"
ldd /usr/lib/x86_64-linux-gnu/libwebkit2gtk-4.1.so.0 | grep -E "libfreetype|libharfbuzz\.so"
bash smoke-tests/run.sh linux "$scenario"
