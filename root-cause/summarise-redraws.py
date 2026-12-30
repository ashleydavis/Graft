#
# Prints, for each staged file in a changes experiment log, how long the lists took and how long each redraw of the page took.
# Usage: summarise-redraws.py <log>
#
import re, sys
for line in open(sys.argv[1], errors="replace"):
    if "36;1m" in line:
        continue
    found = re.search(r"(### .*|RESULT .*|model name.*|changes pane lists (?:shown|updated).*)", line)
    if found:
        print(found.group(1).strip())
    if "MARKS run" not in line:
        continue
    run = re.search(r"MARKS run (\d)", line).group(1)
    marks = [(int(ms), name) for ms, name in re.findall(r"(-?\d+)ms ([^;]+);", line)]
    starts = [mark for mark in marks if mark[0] >= 0 and "render-start" in mark[1]]
    ends = [mark for mark in marks if mark[0] >= 0 and "render-committed" in mark[1]]
    updated = [mark[0] for mark in marks if mark[1] == "changes-pane:lists-updated"]
    redraws = []
    for start, end in zip(starts, ends):
        what = "new lists" if "+changes+" in start[1] or "(changes+" in start[1] else "same lists"
        redraws.append(f"{start[0]}-{end[0]} {what}")
    print(f"  stage {run}: updated after {updated} ms, {len(ends)} redraws: " + "; ".join(redraws))
