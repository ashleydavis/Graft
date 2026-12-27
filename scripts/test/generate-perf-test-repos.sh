#!/usr/bin/env bash

#
# Generates the small, medium and large performance test repos with the same commits and hashes on
# every run, so performance tests measure Graft on the same repos on every machine and every run.
# Every input that decides a repo's content is in this file, so its hash changes whenever the repos
# would. See generate-perf-test-repos.md.
#

set -eu
set -o pipefail

#
# Byte counts and string lengths below must count bytes, so every text this script writes is ASCII
# and the locale is fixed.
#
export LC_ALL=C

#
# Under the project's tmp/, two levels above this script, so each worktree generates its own repos
# and two worktrees can run the script at once.
#
DEFAULT_OUTPUT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)/tmp/perf-test-repos"

#
# The file that marks a repo as one this script made, so the script deletes only its own repos.
#
MARKER_NAME="graft-perf-test-repo"

#
# The seed of the random number generator. Fixed, so every run makes the same choices.
#
RANDOM_SEED=20260101

#
# The modulus of the random number generator, 2^31, as in the C library's classic rand(), so the
# state times the multiplier fits in shell arithmetic's 64-bit integers.
#
RANDOM_MODULUS=2147483648

#
# The date of the first commit (2026-01-01T00:00:00Z, in seconds since the epoch) and the time
# between commits. Ten minutes apart keeps the large repo's history within a few years.
#
FIRST_COMMIT_DATE_SECONDS=1767225600
COMMIT_INTERVAL_SECONDS=600

#
# The authors commits are spread across, picked at random, so author filters and avatars have
# more than one person to show. The committer is one other person, so a commit's author and
# committer differ as they do after a rebase or a cherry-pick.
#
AUTHOR_NAMES=("Ada Author" "Bo Builder" "Cai Coder" "Dee Developer")
AUTHOR_EMAILS=("ada@example.com" "bo@example.com" "cai@example.com" "dee@example.com")
COMMITTER_NAME="Cy Committer"
COMMITTER_EMAIL="cy@example.com"

#
# How the plain text files are spread across directories: this many files per directory and this
# many directories per group, so a directory holds a few dozen entries like a typical project.
#
FILES_PER_DIRECTORY=50
DIRECTORIES_PER_GROUP=20

#
# The large repo's extras, each counted among its files and commits.
#
# The depth of its deepest directory, with one file at every level. Deeper than real projects go,
# while the longest path stays short enough for the default path length limit on Windows.
#
DEEP_DIRECTORY_DEPTH=40

#
# The number of subdirectories in its one wide directory, each holding one file: thousands of
# entries in one tree, so the directory browser and the directory listing benchmark both have a
# directory of thousands of directories to read.
#
WIDE_DIRECTORY_ENTRY_COUNT=5000

#
# The number of big binary files and the size of each: big enough that reading or diffing one is
# slow, small enough that the generated repo stays cacheable.
#
BINARY_FILE_COUNT=4
BINARY_FILE_SIZE_BYTES=8388608

#
# A binary file is written in chunks, each a header with the chunk's index followed by random
# bytes. The chunk size is larger than zlib's 32 KiB window, so the file keeps its full size when
# Git compresses it. The header is "b<file index in 4 digits>-chunk<chunk index in 5 digits>".
#
BINARY_CHUNK_SIZE_BYTES=65536
BINARY_CHUNK_HEADER_SIZE_BYTES=16

#
# The number of lines in the big diff file and the number of commits that rewrite every line of
# it, so each of those commits has a diff of twice this many lines.
#
BIG_DIFF_LINE_COUNT=20000
BIG_DIFF_COMMIT_COUNT=5

#
# The path of the big diff file in the large repo, in a directory of its own so the big diffs are
# easy to find in the tree.
#
BIG_DIFF_FILE_PATH="big-diff/generated.txt"

#
# Prints how to run the script, for a run with no arguments, an unknown size or too many arguments.
#
print_usage() {
    echo "Usage: generate-perf-test-repos.sh <small|medium|large|all> [directory]"
    echo "Generates the performance test repos for the size given, or for every size with all."
    echo "Each repo is generated into <directory>/<size>. The directory defaults to $DEFAULT_OUTPUT_DIR."
}

if [ "$#" -eq 0 ]; then
    print_usage
    exit 2
fi

if [ "$#" -gt 2 ]; then
    print_usage >&2
    exit 2
fi

#
# The sizes to generate, from the first argument.
#
case "$1" in
    small | medium | large)
        SIZES=("$1")
        ;;
    all)
        SIZES=(small medium large)
        ;;
    *)
        echo "Unknown size \"$1\". Give small, medium, large or all." >&2
        print_usage >&2
        exit 2
        ;;
esac

#
# The directory each size's repo is generated into, from the second argument.
#
if [ "$#" -eq 2 ]; then
    OUTPUT_DIR="$2"
else
    OUTPUT_DIR="$DEFAULT_OUTPUT_DIR"
fi

#
# Every repo is checked before any is touched, so a refused path leaves every repo as it was.
#
for SIZE in "${SIZES[@]}"; do
    if [ -e "$OUTPUT_DIR/$SIZE" ]; then
        if [ ! -f "$OUTPUT_DIR/$SIZE/.git/$MARKER_NAME" ]; then
            echo "$OUTPUT_DIR/$SIZE already exists and was not made by this script, so it is left alone. Give a directory where $SIZE does not exist." >&2
            exit 1
        fi
    fi
done

#
# The user's own git config and hooks would change the commits, so git runs with an empty global
# config and the system config switched off. Each repo is made from an empty template.
#
export GIT_CONFIG_GLOBAL=/dev/null
export GIT_CONFIG_NOSYSTEM=1

#
# Fails the run with the message, for a broken invariant: a bug in this script.
# Usage: fail_assertion <message>
#
fail_assertion() {
    echo "Assertion failed in generate-perf-test-repos.sh: $1" >&2
    exit 3
}

#
# Advances the random number generator state held in RANDOM_STATE, a local of write_repo_stream. A
# linear congruential generator in shell arithmetic, so it gives the same numbers in every version
# of bash on every platform.
#
advance_random_state() {
    if [ "$RANDOM_STATE" -lt 0 ]; then
        fail_assertion "the random state $RANDOM_STATE is below 0 before it advances"
    fi
    RANDOM_STATE=$(( (RANDOM_STATE * 1103515245 + 12345) % RANDOM_MODULUS ))
    if [ "$RANDOM_STATE" -ge "$RANDOM_MODULUS" ]; then
        fail_assertion "the random state $RANDOM_STATE is at or above the modulus after it advances"
    fi
}

#
# Writes the path of the plain text file with the index into FILE_PATH, a local of
# write_repo_stream, spreading the files across group and directory folders.
# Usage: set_plain_file_path <index>
#
set_plain_file_path() {
    if [ "$1" -lt 0 ]; then
        fail_assertion "plain file index $1 is below 0"
    fi
    if [ "$FILES_PER_DIRECTORY" -lt 1 ]; then
        fail_assertion "FILES_PER_DIRECTORY is below 1"
    fi
    local DIRECTORY_INDEX=$(( $1 / FILES_PER_DIRECTORY ))
    FILE_PATH="src/group-$(( DIRECTORY_INDEX / DIRECTORIES_PER_GROUP ))/dir-$(( DIRECTORY_INDEX % DIRECTORIES_PER_GROUP ))/file-$1.txt"
}

#
# Writes the path of the file added at the add index into FILE_PATH. In the large repo the deep
# directory's files come first, so the first file added is always a text file a later commit can
# change. The big diff file and the binary files follow, then the wide directory's entries, then
# the plain text files.
# Usage: set_added_file_path <add index> <size>
#
set_added_file_path() {
    if [ "$1" -lt 0 ]; then
        fail_assertion "add index $1 is below 0"
    fi
    case "$2" in
        small | medium | large)
            ;;
        *)
            fail_assertion "unknown size $2 for add index $1"
            ;;
    esac
    local INDEX="$1"
    if [ "$2" = large ]; then
        if [ "$INDEX" -lt "$DEEP_DIRECTORY_DEPTH" ]; then
            local LEVEL=0
            FILE_PATH="deep"
            while [ "$LEVEL" -le "$INDEX" ]; do
                LEVEL=$(( LEVEL + 1 ))
                FILE_PATH="$FILE_PATH/d$LEVEL"
            done
            FILE_PATH="$FILE_PATH/file-$LEVEL.txt"
            return
        fi
        INDEX=$(( INDEX - DEEP_DIRECTORY_DEPTH ))
        if [ "$INDEX" -eq 0 ]; then
            FILE_PATH="$BIG_DIFF_FILE_PATH"
            return
        fi
        INDEX=$(( INDEX - 1 ))
        if [ "$INDEX" -lt "$BINARY_FILE_COUNT" ]; then
            FILE_PATH="assets/binary-$INDEX.bin"
            return
        fi
        INDEX=$(( INDEX - BINARY_FILE_COUNT ))
        if [ "$INDEX" -lt "$WIDE_DIRECTORY_ENTRY_COUNT" ]; then
            FILE_PATH="wide/entry-$INDEX/file.txt"
            return
        fi
        INDEX=$(( INDEX - WIDE_DIRECTORY_ENTRY_COUNT ))
    fi
    set_plain_file_path "$INDEX"
}

#
# Writes the file's data to the fast-import stream as a short text: a few lines naming the file
# and a random number, so every change to it differs.
# Usage: write_text_data <path> <version>
#
write_text_data() {
    if [ -z "$1" ]; then
        fail_assertion "a text file has an empty path"
    fi
    if [ "$2" -lt 0 ]; then
        fail_assertion "text file $1 has version $2, below 0"
    fi
    advance_random_state
    local CONTENT
    printf -v CONTENT 'File %s\nVersion %s\nValue %s\n' "$1" "$2" "$RANDOM_STATE"
    printf 'data %s\n%s\n' "${#CONTENT}" "$CONTENT"
}

#
# Writes the big diff file's data to the fast-import stream: BIG_DIFF_LINE_COUNT lines, each
# holding the version, so every line changes from one version to the next.
# Usage: write_big_diff_data <version>
#
write_big_diff_data() {
    if [ "$1" -lt 0 ]; then
        fail_assertion "big diff version $1 is below 0"
    fi
    if [ "$1" -gt "$BIG_DIFF_COMMIT_COUNT" ]; then
        fail_assertion "big diff version $1 is above BIG_DIFF_COMMIT_COUNT"
    fi
    local CONTENT=""
    local LINE
    local LINE_INDEX=0
    while [ "$LINE_INDEX" -lt "$BIG_DIFF_LINE_COUNT" ]; do
        advance_random_state
        printf -v LINE 'Line %s of version %s: %s\n' "$LINE_INDEX" "$1" "$RANDOM_STATE"
        CONTENT+="$LINE"
        LINE_INDEX=$(( LINE_INDEX + 1 ))
    done
    printf 'data %s\n%s\n' "${#CONTENT}" "$CONTENT"
}

#
# Writes a binary file's data to the fast-import stream: BINARY_FILE_SIZE_BYTES bytes, made of
# chunks of one block of random bytes, each after a header with its chunk index. The block is held
# as octal escapes that printf's %b turns into bytes, so zero bytes reach the stream: a shell
# variable keeps its text only up to the first zero byte.
# Usage: write_binary_data <file index>
#
write_binary_data() {
    if [ $(( BINARY_FILE_SIZE_BYTES % BINARY_CHUNK_SIZE_BYTES )) -ne 0 ]; then
        fail_assertion "BINARY_FILE_SIZE_BYTES is not a whole number of chunks"
    fi
    if [ "${#1}" -gt 4 ]; then
        fail_assertion "binary file index $1 does not fit its chunk header"
    fi
    local BLOCK_ESCAPES=""
    local ESCAPE
    local BYTE_INDEX=0
    local BLOCK_SIZE_BYTES=$(( BINARY_CHUNK_SIZE_BYTES - BINARY_CHUNK_HEADER_SIZE_BYTES ))
    while [ "$BYTE_INDEX" -lt "$BLOCK_SIZE_BYTES" ]; do
        advance_random_state
        printf -v ESCAPE '\\0%03o' "$(( (RANDOM_STATE >> 16) & 255 ))"
        BLOCK_ESCAPES+="$ESCAPE"
        BYTE_INDEX=$(( BYTE_INDEX + 1 ))
    done
    printf 'data %s\n' "$BINARY_FILE_SIZE_BYTES"
    local CHUNK_INDEX=0
    local CHUNK_COUNT=$(( BINARY_FILE_SIZE_BYTES / BINARY_CHUNK_SIZE_BYTES ))
    if [ "${#CHUNK_COUNT}" -gt 5 ]; then
        fail_assertion "chunk count $CHUNK_COUNT does not fit its chunk header"
    fi
    while [ "$CHUNK_INDEX" -lt "$CHUNK_COUNT" ]; do
        printf 'b%04d-chunk%05d' "$1" "$CHUNK_INDEX"
        printf "%b" "$BLOCK_ESCAPES"
        CHUNK_INDEX=$(( CHUNK_INDEX + 1 ))
    done
    printf '\n'
}

#
# Writes the header of one commit on main to the fast-import stream: a random author, the fixed
# committer, the commit's date and its message.
# Usage: write_commit_header <commit index> <message>
#
write_commit_header() {
    if [ "$1" -lt 0 ]; then
        fail_assertion "commit index $1 is below 0"
    fi
    if [ -z "$2" ]; then
        fail_assertion "commit $1 has an empty message"
    fi
    if [ "${#AUTHOR_NAMES[@]}" -ne "${#AUTHOR_EMAILS[@]}" ]; then
        fail_assertion "AUTHOR_NAMES and AUTHOR_EMAILS differ in length"
    fi
    advance_random_state
    local AUTHOR_INDEX=$(( (RANDOM_STATE >> 16) % ${#AUTHOR_NAMES[@]} ))
    local DATE_SECONDS=$(( FIRST_COMMIT_DATE_SECONDS + $1 * COMMIT_INTERVAL_SECONDS ))
    printf 'commit refs/heads/main\n'
    printf 'author %s <%s> %s +0000\n' "${AUTHOR_NAMES[$AUTHOR_INDEX]}" "${AUTHOR_EMAILS[$AUTHOR_INDEX]}" "$DATE_SECONDS"
    printf 'committer %s <%s> %s +0000\n' "$COMMITTER_NAME" "$COMMITTER_EMAIL" "$DATE_SECONDS"
    printf 'data %s\n%s\n' "${#2}" "$2"
}

#
# Writes the fast-import stream of the whole repo of the size to standard output. The adds are
# spread evenly through the history, starting with the first commit, so the repo has exactly the
# size's file count at its last commit. The commits between them change a random short text file,
# or in the large repo rewrite the big diff file at evenly spaced points.
# Usage: write_repo_stream <size> <commit count> <file count>
#
write_repo_stream() {
    local SIZE="$1"
    local COMMIT_COUNT="$2"
    local FILE_COUNT="$3"
    if [ "$FILE_COUNT" -gt "$COMMIT_COUNT" ]; then
        fail_assertion "the $SIZE repo has more files than commits"
    fi

    #
    # The add indexes from LONG_FILE_START up to LONG_FILE_END are the big diff file and the
    # binary files, which the commits that change a short text file leave alone.
    #
    local LONG_FILE_START=0
    local LONG_FILE_END=0
    local BIG_DIFF_REWRITE_COUNT=0
    if [ "$SIZE" = large ]; then
        LONG_FILE_START="$DEEP_DIRECTORY_DEPTH"
        LONG_FILE_END=$(( DEEP_DIRECTORY_DEPTH + 1 + BINARY_FILE_COUNT ))
        BIG_DIFF_REWRITE_COUNT="$BIG_DIFF_COMMIT_COUNT"
    fi
    local BIG_DIFF_SPACING=$(( (COMMIT_COUNT - FILE_COUNT) / (BIG_DIFF_REWRITE_COUNT + 1) ))

    #
    # The functions this one calls update these through bash's dynamic scope: returning them by
    # command substitution would start a subshell per call, which loses the random state and is
    # too slow for the large repo.
    #
    local RANDOM_STATE="$RANDOM_SEED"
    local FILE_PATH=""
    local ADD_COUNT=0
    local CHANGE_COUNT=0
    local BIG_DIFF_VERSION=0
    local COMMIT_INDEX=0
    while [ "$COMMIT_INDEX" -lt "$COMMIT_COUNT" ]; do
        if [ $(( ADD_COUNT * COMMIT_COUNT )) -le $(( COMMIT_INDEX * FILE_COUNT )) ]; then
            set_added_file_path "$ADD_COUNT" "$SIZE"
            write_commit_header "$COMMIT_INDEX" "Add $FILE_PATH"
            printf 'M 100644 inline %s\n' "$FILE_PATH"
            if [ "$ADD_COUNT" -lt "$LONG_FILE_START" ]; then
                write_text_data "$FILE_PATH" 0
            else
                if [ "$ADD_COUNT" -lt "$LONG_FILE_END" ]; then
                    if [ "$ADD_COUNT" -eq "$LONG_FILE_START" ]; then
                        write_big_diff_data 0
                    else
                        write_binary_data $(( ADD_COUNT - LONG_FILE_START - 1 ))
                    fi
                else
                    write_text_data "$FILE_PATH" 0
                fi
            fi
            ADD_COUNT=$(( ADD_COUNT + 1 ))
        else
            if [ "$ADD_COUNT" -lt 1 ]; then
                fail_assertion "the $SIZE repo changes a file before it adds one"
            fi
            CHANGE_COUNT=$(( CHANGE_COUNT + 1 ))
            local IS_BIG_DIFF_REWRITE=0
            if [ $(( CHANGE_COUNT % BIG_DIFF_SPACING )) -eq 0 ]; then
                if [ $(( CHANGE_COUNT / BIG_DIFF_SPACING )) -le "$BIG_DIFF_REWRITE_COUNT" ]; then
                    IS_BIG_DIFF_REWRITE=1
                fi
            fi
            if [ "$IS_BIG_DIFF_REWRITE" -eq 1 ]; then
                if [ "$ADD_COUNT" -le "$LONG_FILE_START" ]; then
                    fail_assertion "the big diff file is rewritten before it is added"
                fi
                BIG_DIFF_VERSION=$(( BIG_DIFF_VERSION + 1 ))
                write_commit_header "$COMMIT_INDEX" "Rewrite $BIG_DIFF_FILE_PATH"
                printf 'M 100644 inline %s\n' "$BIG_DIFF_FILE_PATH"
                write_big_diff_data "$BIG_DIFF_VERSION"
            else
                local SHORT_FILE_COUNT="$ADD_COUNT"
                if [ "$ADD_COUNT" -gt "$LONG_FILE_START" ]; then
                    if [ "$ADD_COUNT" -lt "$LONG_FILE_END" ]; then
                        SHORT_FILE_COUNT="$LONG_FILE_START"
                    else
                        SHORT_FILE_COUNT=$(( ADD_COUNT - (LONG_FILE_END - LONG_FILE_START) ))
                    fi
                fi
                advance_random_state
                local CHANGED_INDEX=$(( RANDOM_STATE % SHORT_FILE_COUNT ))
                if [ "$CHANGED_INDEX" -ge "$LONG_FILE_START" ]; then
                    CHANGED_INDEX=$(( CHANGED_INDEX + LONG_FILE_END - LONG_FILE_START ))
                fi
                set_added_file_path "$CHANGED_INDEX" "$SIZE"
                write_commit_header "$COMMIT_INDEX" "Change $FILE_PATH"
                printf 'M 100644 inline %s\n' "$FILE_PATH"
                write_text_data "$FILE_PATH" "$CHANGE_COUNT"
            fi
        fi
        COMMIT_INDEX=$(( COMMIT_INDEX + 1 ))
    done

    if [ "$ADD_COUNT" -ne "$FILE_COUNT" ]; then
        fail_assertion "the $SIZE repo added $ADD_COUNT files instead of $FILE_COUNT"
    fi
    if [ "$BIG_DIFF_VERSION" -ne "$BIG_DIFF_REWRITE_COUNT" ]; then
        fail_assertion "the $SIZE repo has $BIG_DIFF_VERSION big diff commits instead of $BIG_DIFF_REWRITE_COUNT"
    fi
    printf 'done\n'
}

#
# Generates the repo of the size into the path, replacing the repo this script made there before,
# and checks out its last commit so the working tree is ready for Graft to open.
# Usage: generate_repo <size> <path>
#
generate_repo() {
    local COMMIT_COUNT
    local FILE_COUNT
    case "$1" in
        small)
            COMMIT_COUNT=10
            FILE_COUNT=10
            ;;
        medium)
            COMMIT_COUNT=10000
            FILE_COUNT=5000
            ;;
        large)
            COMMIT_COUNT=100000
            FILE_COUNT=50000
            ;;
        *)
            fail_assertion "unknown size $1"
            ;;
    esac

    if [ -e "$2" ]; then
        if [ ! -f "$2/.git/$MARKER_NAME" ]; then
            fail_assertion "$2 was not made by this script"
        fi
        rm -rf "$2"
    fi
    mkdir -p "$2"
    git init --quiet --initial-branch=main --template= "$2"
    touch "$2/.git/$MARKER_NAME"

    echo "Generating the $1 repo at $2: $COMMIT_COUNT commits and $FILE_COUNT files."
    write_repo_stream "$1" "$COMMIT_COUNT" "$FILE_COUNT" | git -C "$2" fast-import --quiet --done --date-format=raw
    git -C "$2" reset --quiet --hard main

    local COMMITS_MADE
    COMMITS_MADE="$(git -C "$2" rev-list --count HEAD)"
    if [ "$COMMITS_MADE" -ne "$COMMIT_COUNT" ]; then
        fail_assertion "the $1 repo has $COMMITS_MADE commits instead of $COMMIT_COUNT"
    fi
    echo "Generated the $1 repo at $2: main is at $(git -C "$2" rev-parse HEAD)."
}

for SIZE in "${SIZES[@]}"; do
    generate_repo "$SIZE" "$OUTPUT_DIR/$SIZE"
done
