#!/usr/bin/env bash

# Rebuilds docs/images/repo-explorer.gif from the current Graft build. See make-readme-gif.md.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
APP="$APP_DIR/native/linux/zig-out/bin/graft"
GIF="$APP_DIR/docs/images/repo-explorer.gif"
DEFAULT_COMMIT="e205278a71508400f58ab958965776cc6c8414c3"
DEFAULT_FILE="frontend/src/pages/repo-explorer/index.tsx"
COMMIT="$DEFAULT_COMMIT"
FILE="$DEFAULT_FILE"

while [ "$#" -gt 0 ]; do
    case "$1" in
        --commit)
            COMMIT="$2"
            shift 2
            ;;
        --file)
            FILE="$2"
            shift 2
            ;;
        *)
            echo "Unknown argument $1. See make-readme-gif.md." >&2
            exit 2
            ;;
    esac
done

fail() {
    echo "$1" >&2
    exit 1
}

for tool in bun zig ffmpeg jq wmctrl xwininfo xprop xdpyinfo pgrep; do
    command -v "$tool" >/dev/null 2>&1 || fail "make-readme-gif.sh needs $tool on PATH."
done

screen="$(xdpyinfo | awk '/dimensions:/ { print $2; exit }')"
screen_w="${screen%x*}"
screen_h="${screen#*x}"
[ "$screen_w" -ge 2880 ] || fail "The screen is ${screen_w}x${screen_h}. The four columns need a screen at least 2880 wide."
[ "$screen_h" -ge 1400 ] || fail "The screen is ${screen_w}x${screen_h}. The window needs a screen at least 1400 high."
[ -z "$(wmctrl -l | awk '$4 == "Graft" { print }')" ] || fail "Close the other Graft window first."

FULL_COMMIT="$(git -C "$APP_DIR" rev-parse --verify "$COMMIT^{commit}")" || fail "The commit $COMMIT is not in this repository."
git -C "$APP_DIR" show --name-only --format= "$FULL_COMMIT" | grep -Fxq "$FILE" || fail "The commit $FULL_COMMIT did not change $FILE."

bash "$SCRIPT_DIR/build-linux.sh"

RUN="$(date +%Y%m%d-%H%M%S)"
WORK="$APP_DIR/tmp/readme-gif-$RUN"
CONFIG="$WORK/config"
STATE="$WORK/state"
DATA="$WORK/data"
mkdir -p "$CONFIG" "$STATE" "$DATA" "$APP_DIR/docs/images"

LINK="$APP_DIR/tmp/Graft"
CREATED_LINK=0
if [ -L "$LINK" ]; then
    [ "$(readlink "$LINK")" = ".." ] || fail "tmp/Graft exists and does not point to the app directory."
elif [ -e "$LINK" ]; then
    fail "tmp/Graft exists and is not the repository alias."
else
    ln -s .. "$LINK"
    CREATED_LINK=1
fi

SERVER_PID=""
SERVER_STDIN=""
APP_PID=""
FFMPEG_PID=""
cleanup() {
    exec 3>&- || true
    exec 9>&- || true
    if [ -n "$FFMPEG_PID" ]; then kill -INT "$FFMPEG_PID" 2>/dev/null || true; fi
    if [ -n "$APP_PID" ]; then kill -9 "$APP_PID" 2>/dev/null || true; fi
    if [ -n "$SERVER_PID" ]; then
        for child in $(pgrep -P "$SERVER_PID" 2>/dev/null || true); do
            kill -9 "$child" 2>/dev/null || true
        done
        kill -9 "$SERVER_PID" 2>/dev/null || true
    fi
    rm -f "$WORK/recording.mp4" "$WORK/palette.png" 2>/dev/null || true
    if [ "$CREATED_LINK" = 1 ]; then
        rm -f "$LINK" 2>/dev/null || true
    fi
}
trap cleanup EXIT

SERVER_STDIN="$WORK/server.stdin"
mkfifo "$SERVER_STDIN"
env -C "$APP_DIR" bun run ziggy-remote-control-server --app-port 0 --script-port 0 <"$SERVER_STDIN" >"$WORK/server.log" 2>&1 &
SERVER_PID=$!
exec 9>"$SERVER_STDIN"

line=""
for _ in $(seq 1 300); do
    line="$(grep -m1 'is listening' "$WORK/server.log" || true)"
    if [ -n "$line" ]; then
        break
    fi
    sleep 0.1
done
if [ -z "$line" ]; then
    cat "$WORK/server.log" >&2
    fail "The remote control server did not listen."
fi
APP_PORT="$(printf '%s' "$line" | sed -n 's/.*app on 127\.0\.0\.1:\([0-9]*\).*/\1/p')"
SCRIPT_PORT="$(printf '%s' "$line" | sed -n 's/.*script on 127\.0\.0\.1:\([0-9]*\).*/\1/p')"

env -C "$APP_DIR" XDG_DATA_HOME="$DATA" GRAFT_CONFIG_DIR="$CONFIG" GRAFT_STATE_DIR="$STATE" \
    "$APP" --remote-control "127.0.0.1:$APP_PORT" --theme dark -geometry=2880x1400+0+0 \
    >"$WORK/app.log" 2>&1 &
APP_PID=$!

exec 3<>"/dev/tcp/127.0.0.1/$SCRIPT_PORT" || fail "Could not connect to the remote control server."

control() {
    printf '%s\n' "$1" >&3 || return 1
    local answer
    read -r -t 90 -u 3 answer || return 1
    printf '%s' "$answer"
}

reply_ok() {
    printf '%s' "$1" | jq -e '.ok == true' >/dev/null
}

wait_exists() {
    local id="$1"
    local answer
    local i
    for i in $(seq 1 120); do
        answer="$(control "$(jq -nc --arg d "$id" '{command:"exists",dataId:$d}')")" || return 1
        if reply_ok "$answer"; then
            return 0
        fi
        sleep 0.25
    done
    echo "The page never showed $id." >&2
    return 1
}

expect() {
    local label="$1"
    local reply="$2"
    if reply_ok "$reply"; then
        return 0
    fi
    echo "$label failed: $reply" >&2
    return 1
}

expect ready "$(control '{"command":"ready"}')" || fail "The frontend did not answer."
wait_exists welcome-page || fail "The welcome page did not show."

WINDOW=""
for _ in $(seq 1 120); do
    WINDOW="$(wmctrl -l | awk '$4 == "Graft" { print $1; exit }')"
    if [ -n "$WINDOW" ]; then
        break
    fi
    sleep 0.25
done
[ -n "$WINDOW" ] || fail "The Graft window did not open."
wmctrl -i -r "$WINDOW" -e 0,0,0,2880,1400
sleep 1
wmctrl -i -a "$WINDOW"
sleep 1

xwininfo -id "$WINDOW" >"$WORK/xwininfo.txt"
xprop -id "$WINDOW" _NET_FRAME_EXTENTS >"$WORK/frame-extents.txt"
awk '/Absolute upper-left X:/ { x = $NF } /Absolute upper-left Y:/ { y = $NF } /^  Width:/ { w = $NF } /^  Height:/ { h = $NF } END { print x, y, w, h }' "$WORK/xwininfo.txt" >"$WORK/window-geometry.txt"
read -r client_x client_y client_w client_h <"$WORK/window-geometry.txt"
extents="$(sed -n 's/.*= //p' "$WORK/frame-extents.txt")"
frame_left="$(printf '%s' "$extents" | cut -d, -f1 | tr -d ' ')"; frame_left="${frame_left:-0}"
frame_right="$(printf '%s' "$extents" | cut -d, -f2 | tr -d ' ')"; frame_right="${frame_right:-0}"
frame_top="$(printf '%s' "$extents" | cut -d, -f3 | tr -d ' ')"; frame_top="${frame_top:-0}"
frame_bottom="$(printf '%s' "$extents" | cut -d, -f4 | tr -d ' ')"; frame_bottom="${frame_bottom:-0}"
frame_x=$((client_x - frame_left))
frame_y=$((client_y - frame_top))
frame_w=$((client_w + frame_left + frame_right))
frame_h=$((client_h + frame_top + frame_bottom))
capture_w=$((frame_w - frame_w % 2))
capture_h=$((frame_h - frame_h % 2))

read_geometry() {
    xwininfo -id "$WINDOW" >"$WORK/xwininfo.txt"
    xprop -id "$WINDOW" _NET_FRAME_EXTENTS >"$WORK/frame-extents.txt"
    awk '/Absolute upper-left X:/ { x = $NF } /Absolute upper-left Y:/ { y = $NF } /^  Width:/ { w = $NF } /^  Height:/ { h = $NF } END { print x, y, w, h }' "$WORK/xwininfo.txt" >"$WORK/window-geometry.txt"
    read -r client_x client_y client_w client_h <"$WORK/window-geometry.txt"
    extents="$(sed -n 's/.*= //p' "$WORK/frame-extents.txt")"
    frame_left="$(printf '%s' "$extents" | cut -d, -f1 | tr -d ' ')"; frame_left="${frame_left:-0}"
    frame_right="$(printf '%s' "$extents" | cut -d, -f2 | tr -d ' ')"; frame_right="${frame_right:-0}"
    frame_top="$(printf '%s' "$extents" | cut -d, -f3 | tr -d ' ')"; frame_top="${frame_top:-0}"
    frame_bottom="$(printf '%s' "$extents" | cut -d, -f4 | tr -d ' ')"; frame_bottom="${frame_bottom:-0}"
    frame_x=$((client_x - frame_left))
    frame_y=$((client_y - frame_top))
    frame_w=$((client_w + frame_left + frame_right))
    frame_h=$((client_h + frame_top + frame_bottom))
    capture_w=$((frame_w - frame_w % 2))
    capture_h=$((frame_h - frame_h % 2))
}

read_geometry
viewport="$(control '{"command":"viewport"}' | jq -r '.value')" || fail "The app did not answer the viewport."
view_w="${viewport%x*}"
view_h="${viewport#*x}"
if [ "$view_w" -lt 2880 ]; then
    target_w=$(( (2880 * client_w + view_w - 1) / view_w ))
    target_w=$(( target_w + target_w % 2 ))
    [ "$target_w" -le "$screen_w" ] || fail "The app is at a zoom that needs a ${target_w} wide window. The screen is ${screen_w} wide."
    wmctrl -i -r "$WINDOW" -e 0,0,0,"$target_w",1400
    sleep 1
    wmctrl -i -a "$WINDOW"
    sleep 1
    read_geometry
    viewport="$(control '{"command":"viewport"}' | jq -r '.value')" || fail "The app did not answer the viewport."
    view_w="${viewport%x*}"
    view_h="${viewport#*x}"
    [ "$view_w" -ge 2880 ] || fail "The app is still ${view_w} wide after widening its window to ${target_w}."
fi
web_x="$client_x"
web_y=$((client_y + client_h - view_h))

idle_x=$((frame_x + frame_w - 40))
idle_y=$((frame_y + frame_h - 40))
last_x=$idle_x
last_y=$idle_y
bun "$SCRIPT_DIR/lib/xtest.ts" move "$last_x" "$last_y" "$last_x" "$last_y" 1 || fail "xtest.ts could not move the pointer."

move() {
    local start_x="$1"
    local start_y="$2"
    local end_x="$3"
    local end_y="$4"
    local milliseconds="$5"
    bun "$SCRIPT_DIR/lib/xtest.ts" move "$start_x" "$start_y" "$end_x" "$end_y" "$milliseconds"
}

click_id() {
    local id="$1"
    local reply bounds left right top bottom cx cy
    reply="$(control "$(jq -nc --arg d "$id" '{command:"bounds",dataId:$d}')")" || return 1
    if ! reply_ok "$reply"; then
        echo "bounds $id failed: $reply" >&2
        return 1
    fi
    bounds="$(printf '%s' "$reply" | jq -r '.value | fromjson | "\(.left) \(.right) \(.top) \(.bottom)"')"
    read -r left right top bottom <<<"$bounds"
    cx=$((web_x + (left + right) / 2))
    cy=$((web_y + (top + bottom) / 2))
    move "$last_x" "$last_y" "$cx" "$cy" 450 || return 1
    last_x=$cx
    last_y=$cy
    bun "$SCRIPT_DIR/lib/xtest.ts" click || return 1
}

move_to_fraction() {
    local id="$1"
    local fraction_x="$2"
    local fraction_y="$3"
    local milliseconds="$4"
    local reply bounds left right top bottom x y
    reply="$(control "$(jq -nc --arg d "$id" '{command:"bounds",dataId:$d}')")" || return 1
    if ! reply_ok "$reply"; then
        echo "bounds $id failed: $reply" >&2
        return 1
    fi
    bounds="$(printf '%s' "$reply" | jq -r '.value | fromjson | "\(.left) \(.right) \(.top) \(.bottom)"')"
    read -r left right top bottom <<<"$bounds"
    x=$((web_x + left + (right - left) * fraction_x / 100))
    y=$((web_y + top + (bottom - top) * fraction_y / 100))
    move "$last_x" "$last_y" "$x" "$y" "$milliseconds" || return 1
    last_x=$x
    last_y=$y
}

ffmpeg -loglevel error -f x11grab -framerate 30 -video_size "${capture_w}x${capture_h}" \
    -i "${DISPLAY}+${frame_x},${frame_y}" -c:v libx264 -preset veryfast -crf 18 -pix_fmt yuv420p \
    -movflags +faststart -y "$WORK/recording.mp4" >"$WORK/ffmpeg.log" 2>&1 &
FFMPEG_PID=$!
sleep 1
if ! kill -0 "$FFMPEG_PID" 2>/dev/null; then
    cat "$WORK/ffmpeg.log" >&2
    fail "ffmpeg stopped before the recording began."
fi

echo "Recording the repo explorer..." >&2
expect pick-answer "$(control "$(jq -nc --arg p "tmp/Graft" '{command:"pick-answer",paths:[$p]}')")" || fail "The folder picker was not answered."
click_id welcome-open-repo-button || fail "The Open repo button was not clicked."
wait_exists repo-explorer-page || fail "The repo explorer did not show."
wait_exists repo-details-pane || fail "The repo details pane did not show."
wait_exists repo-details-commits || fail "The Commits link did not show."

click_id repo-details-commits || fail "The Commits link was not clicked."
wait_exists commit-pane || fail "The commit pane did not show."
wait_exists "commit-$FULL_COMMIT" || fail "The commit row did not show."

click_id "commit-$FULL_COMMIT" || fail "The commit row was not clicked."
wait_exists commit-details-pane || fail "The commit details pane did not show."
move_to_fraction commit-details-pane 10 2 350 || fail "The pointer did not move into the commit details pane."
wait_exists changed-files || fail "The changed files did not show."
wait_exists "changed-file-$FILE" || fail "The changed file row did not show."

click_id "changed-file-$FILE" || fail "The changed file row was not clicked."
wait_exists file-pane || fail "The file pane did not show."
move_to_fraction file-pane 50 30 350 || fail "The pointer did not move into the file pane."
wait_exists file-diff || fail "The file diff did not show."
sleep 2.5
move_to_fraction file-pane 50 30 350 || true
sleep 0.3

kill -INT "$FFMPEG_PID" 2>/dev/null || true
wait "$FFMPEG_PID" 2>/dev/null || true
FFMPEG_PID=""
[ -s "$WORK/recording.mp4" ] || fail "The recording is empty."

printf '%s\n' '{"command":"quit"}' >&3 || true
exec 3>&-

echo "Writing $GIF..." >&2
ffmpeg -loglevel error -y -i "$WORK/recording.mp4" \
    -vf "fps=12,scale=1920:-2:flags=lanczos,palettegen=stats_mode=diff:max_colors=128" \
    "$WORK/palette.png"
ffmpeg -loglevel error -y -i "$WORK/recording.mp4" -i "$WORK/palette.png" \
    -lavfi "fps=12,scale=1920:-2:flags=lanczos[x];[x][1:v]paletteuse=dither=none:diff_mode=rectangle" \
    "$GIF"
rm -f "$WORK/recording.mp4" "$WORK/palette.png"

echo "Wrote $GIF" >&2
